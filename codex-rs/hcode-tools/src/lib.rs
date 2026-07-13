//! HarmonyOS toolchain modeling for HCode.

use std::path::Path;
use std::path::PathBuf;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum HarmonyToolKind {
    Hvigor,
    Ohpm,
    Hdc,
    Hilog,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum DetectionStatus {
    Available,
    Missing,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct DetectedTool {
    pub command: String,
    pub resolved_path: PathBuf,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct ToolDetectionReport {
    pub tool: HarmonyToolKind,
    pub status: DetectionStatus,
    pub detected: Option<DetectedTool>,
    pub candidate_commands: Vec<String>,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct ToolDetectionSummary {
    pub workspace_root: PathBuf,
    pub reports: Vec<ToolDetectionReport>,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum HarmonyToolAction {
    HvigorBuild {
        task: String,
    },
    OhpmInstall,
    HdcListTargets,
    HdcInstall {
        package_path: String,
    },
    HdcLaunch {
        bundle_name: String,
        ability_name: String,
    },
    HilogRead {
        lines: Option<u32>,
    },
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum ToolExecutionPolicy {
    RequiresCodexExecPolicyApproval,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct ToolCommandRequest {
    pub tool: HarmonyToolKind,
    pub action: HarmonyToolAction,
    pub program: PathBuf,
    pub working_dir: PathBuf,
    pub args: Vec<String>,
    pub execution_policy: ToolExecutionPolicy,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum ToolCommandStatus {
    Succeeded,
    Failed,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct ToolCommandResult {
    pub tool: HarmonyToolKind,
    pub status: ToolCommandStatus,
    pub exit_code: Option<i32>,
    pub stdout: String,
    pub stderr: String,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum ToolDiagnosticSeverity {
    Error,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum ToolDiagnosticKind {
    ArkTsCompileError,
    HvigorConfigError,
    OhpmDependencyError,
    HdcDeviceError,
    HdcInstallError,
    HilogErrorLog,
    CommandFailure,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct ToolDiagnostic {
    pub tool: HarmonyToolKind,
    pub kind: ToolDiagnosticKind,
    pub severity: ToolDiagnosticSeverity,
    pub location: Option<String>,
    pub message: String,
    pub raw: String,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum ToolExecutionOutcome {
    Completed(ToolCommandResult),
    BlockedByPolicy {
        request: ToolCommandRequest,
        reason: String,
    },
}

/// Bridges HCode tool requests to the outer Codex execution path.
///
/// Implementations are expected to honor Codex approval and execpolicy decisions
/// instead of launching processes directly from `hcode-tools`.
pub trait ToolExecutionAdapter {
    fn execute(&self, request: &ToolCommandRequest) -> ToolExecutionOutcome;
}

impl HarmonyToolAction {
    pub fn to_command_request(
        &self,
        detected_tool: &DetectedTool,
        working_dir: impl AsRef<Path>,
    ) -> ToolCommandRequest {
        ToolCommandRequest {
            tool: self.tool_kind(),
            action: self.clone(),
            program: detected_tool.resolved_path.clone(),
            working_dir: working_dir.as_ref().to_path_buf(),
            args: self.args(),
            execution_policy: ToolExecutionPolicy::RequiresCodexExecPolicyApproval,
        }
    }

    fn tool_kind(&self) -> HarmonyToolKind {
        match self {
            HarmonyToolAction::HvigorBuild { .. } => HarmonyToolKind::Hvigor,
            HarmonyToolAction::OhpmInstall => HarmonyToolKind::Ohpm,
            HarmonyToolAction::HdcListTargets
            | HarmonyToolAction::HdcInstall { .. }
            | HarmonyToolAction::HdcLaunch { .. } => HarmonyToolKind::Hdc,
            HarmonyToolAction::HilogRead { .. } => HarmonyToolKind::Hilog,
        }
    }

    fn args(&self) -> Vec<String> {
        match self {
            HarmonyToolAction::HvigorBuild { task } => vec![task.clone()],
            HarmonyToolAction::OhpmInstall => vec!["install".to_owned()],
            HarmonyToolAction::HdcListTargets => vec!["list".to_owned(), "targets".to_owned()],
            HarmonyToolAction::HdcInstall { package_path } => {
                vec!["install".to_owned(), package_path.clone()]
            }
            HarmonyToolAction::HdcLaunch {
                bundle_name,
                ability_name,
            } => vec![
                "shell".to_owned(),
                "aa".to_owned(),
                "start".to_owned(),
                "-b".to_owned(),
                bundle_name.clone(),
                "-a".to_owned(),
                ability_name.clone(),
            ],
            HarmonyToolAction::HilogRead { lines } => match lines {
                Some(lines) => vec!["-n".to_owned(), lines.to_string()],
                None => Vec::new(),
            },
        }
    }
}

impl ToolCommandResult {
    pub fn from_exit(
        request: ToolCommandRequest,
        exit_code: i32,
        stdout: impl Into<String>,
        stderr: impl Into<String>,
    ) -> Self {
        let status = if exit_code == 0 {
            ToolCommandStatus::Succeeded
        } else {
            ToolCommandStatus::Failed
        };

        Self {
            tool: request.tool,
            status,
            exit_code: Some(exit_code),
            stdout: stdout.into(),
            stderr: stderr.into(),
        }
    }

    pub fn to_diagnostics(&self) -> Vec<ToolDiagnostic> {
        parse_diagnostics(self)
    }

    pub fn to_chinese_summary(&self) -> String {
        let diagnostics = self.to_diagnostics();
        let mut lines = Vec::new();
        lines.push("# HCode Harmony 命令诊断摘要".to_owned());
        lines.push(String::new());
        lines.push(format!("- 工具: {}", tool_command_label(self.tool)));
        lines.push(format!("- 状态: {}", command_status_label(self.status)));
        lines.push(format!(
            "- 退出码: {}",
            self.exit_code
                .map(|code| code.to_string())
                .unwrap_or_else(|| "unknown".to_owned())
        ));
        lines.push(format!("- 诊断数: {}", diagnostics.len()));
        lines.push(String::new());
        lines.push("## Diagnostics".to_owned());

        for diagnostic in diagnostics {
            let location = diagnostic.location.as_deref().unwrap_or("unknown");
            lines.push(format!(
                "- {} / {} @ {}",
                diagnostic_severity_label(diagnostic.severity),
                diagnostic_kind_label(diagnostic.kind),
                location
            ));
            lines.push(format!("  - {}", diagnostic.message));
        }

        let mut output = lines.join("\n");
        output.push('\n');
        output
    }
}

#[derive(Debug, Clone, Copy, Default)]
pub struct HarmonyToolRegistry;

impl HarmonyToolRegistry {
    pub fn catalog() -> Vec<HarmonyToolKind> {
        vec![
            HarmonyToolKind::Hvigor,
            HarmonyToolKind::Ohpm,
            HarmonyToolKind::Hdc,
            HarmonyToolKind::Hilog,
        ]
    }

    pub fn detect_from_paths(
        workspace_root: impl AsRef<Path>,
        available_paths: &[PathBuf],
    ) -> ToolDetectionSummary {
        let reports = Self::catalog()
            .into_iter()
            .map(|tool| detect_tool(tool, available_paths))
            .collect();

        ToolDetectionSummary {
            workspace_root: workspace_root.as_ref().to_path_buf(),
            reports,
        }
    }
}

impl ToolDetectionSummary {
    pub fn to_chinese_summary(&self) -> String {
        let mut lines = Vec::new();
        lines.push("# HCode Harmony 工具链检测报告".to_owned());
        lines.push(String::new());
        lines.push(format!("- 工作区: {}", render_path(&self.workspace_root)));
        lines.push(format!("- 工具总数: {}", self.reports.len()));
        lines.push(format!("- 已发现: {}", self.available_count()));
        lines.push(format!("- 缺失: {}", self.missing_count()));
        lines.push(String::new());
        lines.push("## 检测结果".to_owned());

        for report in &self.reports {
            lines.push(format!(
                "- {}: {}",
                tool_command_label(report.tool),
                status_label(report.status)
            ));
            lines.push(format!(
                "  - 命令: {}",
                report
                    .detected
                    .as_ref()
                    .map(|detected| detected.command.as_str())
                    .unwrap_or("未发现")
            ));
            lines.push(format!(
                "  - 路径: {}",
                report
                    .detected
                    .as_ref()
                    .map(|detected| render_path(&detected.resolved_path))
                    .unwrap_or_else(|| "未发现".to_owned())
            ));
            lines.push(format!(
                "  - 候选命令: {}",
                report.candidate_commands.join("、")
            ));
        }

        let mut output = lines.join("\n");
        output.push('\n');
        output
    }

    fn available_count(&self) -> usize {
        self.reports
            .iter()
            .filter(|report| report.status == DetectionStatus::Available)
            .count()
    }

    fn missing_count(&self) -> usize {
        self.reports
            .iter()
            .filter(|report| report.status == DetectionStatus::Missing)
            .count()
    }
}

fn detect_tool(tool: HarmonyToolKind, available_paths: &[PathBuf]) -> ToolDetectionReport {
    let candidate_commands = candidate_commands(tool)
        .iter()
        .map(|command| (*command).to_owned())
        .collect::<Vec<_>>();
    let detected = available_paths
        .iter()
        .find_map(|path| detect_path(path, &candidate_commands));
    let status = if detected.is_some() {
        DetectionStatus::Available
    } else {
        DetectionStatus::Missing
    };

    ToolDetectionReport {
        tool,
        status,
        detected,
        candidate_commands,
    }
}

fn detect_path(path: &Path, candidate_commands: &[String]) -> Option<DetectedTool> {
    let file_name = path.file_name()?.to_str()?;
    candidate_commands
        .iter()
        .find(|candidate| file_name.eq_ignore_ascii_case(candidate))
        .map(|candidate| DetectedTool {
            command: candidate.clone(),
            resolved_path: path.to_path_buf(),
        })
}

fn candidate_commands(tool: HarmonyToolKind) -> &'static [&'static str] {
    match tool {
        HarmonyToolKind::Hvigor => &["hvigorw.bat", "hvigor.cmd", "hvigor"],
        HarmonyToolKind::Ohpm => &["ohpm.cmd", "ohpm.exe", "ohpm"],
        HarmonyToolKind::Hdc => &["hdc.exe", "hdc"],
        HarmonyToolKind::Hilog => &["hilog.exe", "hilog"],
    }
}

fn tool_command_label(tool: HarmonyToolKind) -> &'static str {
    match tool {
        HarmonyToolKind::Hvigor => "hvigor",
        HarmonyToolKind::Ohpm => "ohpm",
        HarmonyToolKind::Hdc => "hdc",
        HarmonyToolKind::Hilog => "hilog",
    }
}

fn command_status_label(status: ToolCommandStatus) -> &'static str {
    match status {
        ToolCommandStatus::Succeeded => "succeeded",
        ToolCommandStatus::Failed => "failed",
    }
}

fn diagnostic_severity_label(severity: ToolDiagnosticSeverity) -> &'static str {
    match severity {
        ToolDiagnosticSeverity::Error => "error",
    }
}

fn diagnostic_kind_label(kind: ToolDiagnosticKind) -> &'static str {
    match kind {
        ToolDiagnosticKind::ArkTsCompileError => "arkTsCompileError",
        ToolDiagnosticKind::HvigorConfigError => "hvigorConfigError",
        ToolDiagnosticKind::OhpmDependencyError => "ohpmDependencyError",
        ToolDiagnosticKind::HdcDeviceError => "hdcDeviceError",
        ToolDiagnosticKind::HdcInstallError => "hdcInstallError",
        ToolDiagnosticKind::HilogErrorLog => "hilogErrorLog",
        ToolDiagnosticKind::CommandFailure => "commandFailure",
    }
}

fn status_label(status: DetectionStatus) -> &'static str {
    match status {
        DetectionStatus::Available => "已发现",
        DetectionStatus::Missing => "未发现",
    }
}

fn render_path(path: &Path) -> String {
    path.display().to_string().replace('\\', "/")
}

fn parse_diagnostics(result: &ToolCommandResult) -> Vec<ToolDiagnostic> {
    if let Some(location) = parse_arkts_error_location(&result.stderr) {
        let message = result
            .stderr
            .lines()
            .nth(1)
            .map(str::trim)
            .filter(|line| !line.is_empty())
            .unwrap_or("构建失败")
            .to_owned();

        vec![ToolDiagnostic {
            tool: result.tool,
            kind: ToolDiagnosticKind::ArkTsCompileError,
            severity: ToolDiagnosticSeverity::Error,
            location: Some(location),
            message,
            raw: result.stderr.clone(),
        }]
    } else if let Some(diagnostic) = parse_tool_specific_diagnostic(result) {
        vec![diagnostic]
    } else if result.tool == HarmonyToolKind::Hilog {
        parse_hilog_error_logs(result)
    } else if result.status == ToolCommandStatus::Failed {
        let raw = first_non_empty(&result.stderr, &result.stdout);
        let message = raw
            .lines()
            .next()
            .map(str::trim)
            .filter(|line| !line.is_empty())
            .unwrap_or("命令执行失败")
            .to_owned();

        vec![ToolDiagnostic {
            tool: result.tool,
            kind: ToolDiagnosticKind::CommandFailure,
            severity: ToolDiagnosticSeverity::Error,
            location: None,
            message,
            raw,
        }]
    } else {
        Vec::new()
    }
}

fn parse_tool_specific_diagnostic(result: &ToolCommandResult) -> Option<ToolDiagnostic> {
    match result.tool {
        HarmonyToolKind::Hvigor => parse_hvigor_diagnostic(result),
        HarmonyToolKind::Ohpm => parse_ohpm_diagnostic(result),
        HarmonyToolKind::Hdc => parse_hdc_diagnostic(result),
        HarmonyToolKind::Hilog => None,
    }
}

fn parse_hvigor_diagnostic(result: &ToolCommandResult) -> Option<ToolDiagnostic> {
    if result.status != ToolCommandStatus::Failed {
        return None;
    }

    let raw = first_non_empty(&result.stderr, &result.stdout);
    if raw.contains("hvigorfile.ts") || raw.contains("hvigor-ohos-plugin") {
        Some(ToolDiagnostic {
            tool: result.tool,
            kind: ToolDiagnosticKind::HvigorConfigError,
            severity: ToolDiagnosticSeverity::Error,
            location: Some("hvigorfile.ts".to_owned()),
            message: first_message_line(&raw),
            raw,
        })
    } else {
        None
    }
}

fn parse_ohpm_diagnostic(result: &ToolCommandResult) -> Option<ToolDiagnostic> {
    if result.status != ToolCommandStatus::Failed {
        return None;
    }

    let raw = first_non_empty(&result.stderr, &result.stdout);
    if raw.contains("Failed to resolve dependency") {
        Some(ToolDiagnostic {
            tool: result.tool,
            kind: ToolDiagnosticKind::OhpmDependencyError,
            severity: ToolDiagnosticSeverity::Error,
            location: Some("oh-package.json5".to_owned()),
            message: first_message_line(&raw),
            raw,
        })
    } else {
        None
    }
}

fn parse_hdc_diagnostic(result: &ToolCommandResult) -> Option<ToolDiagnostic> {
    if result.status != ToolCommandStatus::Failed {
        return None;
    }

    let raw = first_non_empty(&result.stderr, &result.stdout);
    if raw.contains("No any connected target") || raw.contains("no devices") {
        Some(ToolDiagnostic {
            tool: result.tool,
            kind: ToolDiagnosticKind::HdcDeviceError,
            severity: ToolDiagnosticSeverity::Error,
            location: None,
            message: first_message_line(&raw),
            raw,
        })
    } else if raw.contains("INSTALL_FAILED") {
        Some(ToolDiagnostic {
            tool: result.tool,
            kind: ToolDiagnosticKind::HdcInstallError,
            severity: ToolDiagnosticSeverity::Error,
            location: None,
            message: first_message_line(&raw),
            raw,
        })
    } else {
        None
    }
}

fn parse_hilog_error_logs(result: &ToolCommandResult) -> Vec<ToolDiagnostic> {
    result
        .stdout
        .lines()
        .map(str::trim)
        .filter(|line| is_hilog_error_line(line))
        .map(|line| ToolDiagnostic {
            tool: result.tool,
            kind: ToolDiagnosticKind::HilogErrorLog,
            severity: ToolDiagnosticSeverity::Error,
            location: None,
            message: hilog_message(line),
            raw: line.to_owned(),
        })
        .collect()
}

fn is_hilog_error_line(line: &str) -> bool {
    line.contains(" E ") || line.contains(" ERROR ")
}

fn hilog_message(line: &str) -> String {
    let mut fields = line.splitn(6, ' ');
    for _ in 0..5 {
        if fields.next().is_none() {
            return line.to_owned();
        }
    }
    fields.next().unwrap_or(line).trim().to_owned()
}

fn first_message_line(raw: &str) -> String {
    raw.lines()
        .next()
        .map(str::trim)
        .filter(|line| !line.is_empty())
        .map(strip_error_prefix)
        .unwrap_or("命令执行失败")
        .to_owned()
}

fn strip_error_prefix(line: &str) -> &str {
    line.strip_prefix("ERROR: ")
        .or_else(|| line.strip_prefix("Error: "))
        .unwrap_or(line)
}

fn first_non_empty(primary: &str, fallback: &str) -> String {
    if primary.trim().is_empty() {
        fallback.to_owned()
    } else {
        primary.to_owned()
    }
}

fn parse_arkts_error_location(stderr: &str) -> Option<String> {
    let first_line = stderr.lines().next()?.trim();
    let marker = "File: ";
    let start = first_line.find(marker)? + marker.len();
    Some(first_line[start..].to_owned())
}
