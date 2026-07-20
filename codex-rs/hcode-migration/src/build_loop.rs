use std::path::PathBuf;

use crate::MigrationBuildStage;
use crate::MigrationPatchCandidate;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum MigrationBuildSeverity {
    Warning,
    Error,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum MigrationBuildIssueKind {
    Dependency,
    ArkTs,
    Resource,
    Manifest,
    Signing,
    Unknown,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct MigrationBuildDiagnostic {
    pub kind: MigrationBuildIssueKind,
    pub severity: MigrationBuildSeverity,
    pub code: Option<String>,
    pub message: String,
    pub source_path: Option<PathBuf>,
    pub line: Option<u32>,
    pub patch_guidance: Vec<String>,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct MigrationBuildFeedback {
    pub stage: MigrationBuildStage,
    pub exit_code: Option<i32>,
    pub succeeded: bool,
    pub diagnostics: Vec<MigrationBuildDiagnostic>,
    pub summary: String,
}

/// Converts approved ohpm/Hvigor output into reviewable repair guidance.
///
/// This analyzer is intentionally pure: it neither runs commands nor changes
/// generated files. Callers must turn any suggested repair into a Patch
/// candidate and route it through the normal approval flow.
pub struct MigrationBuildFeedbackAnalyzer;

impl MigrationBuildFeedbackAnalyzer {
    pub fn analyze(
        stage: MigrationBuildStage,
        exit_code: Option<i32>,
        stdout: &str,
        stderr: &str,
    ) -> MigrationBuildFeedback {
        let combined = [stdout, stderr]
            .into_iter()
            .filter(|value| !value.trim().is_empty())
            .collect::<Vec<_>>()
            .join("\n");
        let diagnostics = combined
            .lines()
            .filter_map(parse_diagnostic)
            .take(200)
            .collect::<Vec<_>>();
        let succeeded = exit_code == Some(0)
            && !diagnostics
                .iter()
                .any(|diagnostic| diagnostic.severity == MigrationBuildSeverity::Error);
        let summary = if succeeded {
            "Approved migration build completed successfully.".to_owned()
        } else if diagnostics.is_empty() {
            "Migration build did not succeed; inspect the retained command output before proposing a repair Patch."
                .to_owned()
        } else {
            format!(
                "Migration build produced {} reviewable diagnostic(s); no repair was applied.",
                diagnostics.len()
            )
        };

        MigrationBuildFeedback {
            stage,
            exit_code,
            succeeded,
            diagnostics,
            summary,
        }
    }

    /// Selects canonical generated files that differ from the current target and
    /// are referenced by external build diagnostics. Returned values remain
    /// Patch candidates; this function never writes the target project.
    pub fn repair_patch_candidates(
        target_project: &std::path::Path,
        generated: &[MigrationPatchCandidate],
        feedback: &MigrationBuildFeedback,
    ) -> std::io::Result<Vec<MigrationPatchCandidate>> {
        let mut candidates = Vec::new();
        for diagnostic in &feedback.diagnostics {
            let Some(source_path) = diagnostic.source_path.as_deref() else {
                continue;
            };
            let relative_path = source_path
                .strip_prefix(target_project)
                .unwrap_or(source_path);
            let Some(candidate) = generated.iter().find(|candidate| {
                candidate.target_path == relative_path
                    || source_path.ends_with(&candidate.target_path)
            }) else {
                continue;
            };
            let current_path = target_project.join(&candidate.target_path);
            let differs = match candidate.encoding {
                crate::MigrationContentEncoding::Utf8 => std::fs::read_to_string(&current_path)
                    .map_or(true, |current| current != candidate.content),
                crate::MigrationContentEncoding::Base64 => true,
            };
            if differs
                && !candidates.iter().any(|existing: &MigrationPatchCandidate| {
                    existing.target_path == candidate.target_path
                })
            {
                let mut candidate = candidate.clone();
                if !candidate.requirement_ids.iter().any(|id| id == "MIG-018") {
                    candidate.requirement_ids.push("MIG-018".to_owned());
                }
                candidates.push(candidate);
            }
        }
        Ok(candidates)
    }
}

#[cfg(test)]
#[path = "build_loop_tests.rs"]
mod tests;

fn parse_diagnostic(line: &str) -> Option<MigrationBuildDiagnostic> {
    let trimmed = line.trim();
    if trimmed.is_empty() {
        return None;
    }
    let lower = trimmed.to_ascii_lowercase();
    let severity = if lower.contains("error") || lower.contains("failed") {
        MigrationBuildSeverity::Error
    } else if lower.contains("warning") || lower.contains("warn:") {
        MigrationBuildSeverity::Warning
    } else {
        return None;
    };
    let kind = if lower.contains("ohpm")
        || lower.contains("dependency")
        || lower.contains("package") && lower.contains("not found")
    {
        MigrationBuildIssueKind::Dependency
    } else if lower.contains("module.json5") || lower.contains("requestpermissions") {
        MigrationBuildIssueKind::Manifest
    } else if lower.contains("resource") || lower.contains("$r(") {
        MigrationBuildIssueKind::Resource
    } else if lower.contains("signing") || lower.contains("certificate") {
        MigrationBuildIssueKind::Signing
    } else if lower.contains("arkts")
        || lower.contains(".ets:")
        || lower.contains("type")
        || lower.contains("compile")
    {
        MigrationBuildIssueKind::ArkTs
    } else {
        MigrationBuildIssueKind::Unknown
    };
    let (source_path, line_number) = extract_location(trimmed);
    let code = extract_error_code(trimmed);

    Some(MigrationBuildDiagnostic {
        kind,
        severity,
        code,
        message: trimmed.chars().take(2_000).collect(),
        source_path,
        line: line_number,
        patch_guidance: patch_guidance(kind),
    })
}

fn extract_location(line: &str) -> (Option<PathBuf>, Option<u32>) {
    for extension in [".ets:", ".ts:", ".json5:", ".json:"] {
        let Some(extension_index) = line.find(extension) else {
            continue;
        };
        let path_end = extension_index + extension.len() - 1;
        let path_start = line[..path_end]
            .rfind([' ', '(', '['])
            .map_or(0, |index| index + 1);
        let path = line[path_start..path_end].trim_matches(['\"', '\'', '(', '[']);
        let line_number = line[path_end + 1..]
            .split(|character: char| !character.is_ascii_digit())
            .find(|part| !part.is_empty())
            .and_then(|part| part.parse().ok());
        return ((!path.is_empty()).then(|| PathBuf::from(path)), line_number);
    }
    (None, None)
}

fn extract_error_code(line: &str) -> Option<String> {
    line.split(|character: char| character.is_whitespace() || matches!(character, ':' | '[' | ']'))
        .find(|token| {
            let upper = token.to_ascii_uppercase();
            (upper.starts_with('E') || upper.starts_with("ARKTS"))
                && upper.chars().any(|character| character.is_ascii_digit())
                && upper.len() <= 32
        })
        .map(str::to_owned)
}

fn patch_guidance(kind: MigrationBuildIssueKind) -> Vec<String> {
    let guidance = match kind {
        MigrationBuildIssueKind::Dependency => {
            "Review oh-package.json5 and propose the smallest dependency Patch."
        }
        MigrationBuildIssueKind::ArkTs => {
            "Read the reported ArkTS source and propose a typed, file-scoped Patch."
        }
        MigrationBuildIssueKind::Resource => {
            "Verify the resource qualifier and $r reference before proposing a resource Patch."
        }
        MigrationBuildIssueKind::Manifest => {
            "Validate module.json5 fields and permissions before proposing a manifest Patch."
        }
        MigrationBuildIssueKind::Signing => {
            "Do not generate credentials; report the signing configuration as a manual action."
        }
        MigrationBuildIssueKind::Unknown => {
            "Retain the full diagnostic and inspect the referenced target file before proposing a Patch."
        }
    };
    vec![guidance.to_owned()]
}
