//! HarmonyOS and OpenHarmony project detection for HCode.

mod analyzer;
mod diagnostics;
mod release_preflight;
mod renderer;

use std::io;
use std::path::Path;
use std::path::PathBuf;

pub use analyzer::ArkTsSourceFile;
pub use analyzer::ModuleAnalysis;
pub use analyzer::ProjectAnalyzer;
pub use analyzer::ProjectRecommendation;
pub use analyzer::ProjectReport;
pub use analyzer::ProjectRisk;
pub use diagnostics::HarmonyAdvancedAnalyzer;
pub use diagnostics::HarmonyDiagnostic;
pub use diagnostics::HarmonyDiagnosticDomain;
pub use diagnostics::HarmonyDiagnosticLocation;
pub use diagnostics::HarmonyDiagnosticSeverity;
pub use diagnostics::HarmonyRepairSuggestion;
pub use release_preflight::AppGalleryCheck;
pub use release_preflight::AppGalleryCheckStatus;
pub use release_preflight::AppGalleryPreflight;
pub use release_preflight::AppGalleryPreflightReport;
pub use release_preflight::DeviceWorkflowAction;
pub use release_preflight::DeviceWorkflowPlan;
pub use release_preflight::DeviceWorkflowPlanner;

#[cfg(test)]
#[path = "release_preflight_tests.rs"]
mod release_preflight_tests;

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct ProjectInfo {
    pub is_harmony_project: bool,
    pub project_root: PathBuf,
    pub project_type: ProjectType,
    pub modules: Vec<HarmonyModuleInfo>,
    pub entry_module: Option<String>,
    pub arkts_roots: Vec<PathBuf>,
    pub build_files: Vec<PathBuf>,
    pub manifest_files: Vec<PathBuf>,
    pub package_files: Vec<PathBuf>,
    pub detected_features: Vec<DetectedFeature>,
    pub warnings: Vec<DetectionWarning>,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct HarmonyModuleInfo {
    pub name: String,
    pub path: PathBuf,
    pub module_type: ProjectType,
    pub module_json: Option<PathBuf>,
    pub arkts_root: Option<PathBuf>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum ProjectType {
    Unknown,
    HarmonyApp,
    OpenHarmonyApp,
    HarLibrary,
    HspModule,
    MixedHarmonyWorkspace,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum DetectedFeature {
    OhPackage,
    BuildProfile,
    HvigorFile,
    ModuleManifest,
    AppScopeManifest,
    ArkTsRoot,
    EntryModule,
    HarModule,
    HspModule,
    MultiModule,
    OpenHarmonyLayout,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum DetectionWarning {
    MissingProjectBuildFile,
    MissingModuleManifest,
}

#[derive(Debug, Clone)]
pub struct ProjectDetector {
    root: PathBuf,
}

impl ProjectDetector {
    pub fn new(root: impl AsRef<Path>) -> Self {
        Self {
            root: normalize_root(root.as_ref()),
        }
    }

    pub fn detect(&self) -> io::Result<ProjectInfo> {
        let project_root = self.root.clone();
        let mut build_files = Vec::new();
        let mut package_files = Vec::new();
        let mut detected_features = Vec::new();

        let oh_package = project_root.join("oh-package.json5");
        if oh_package.is_file() {
            package_files.push(oh_package);
            push_feature(&mut detected_features, DetectedFeature::OhPackage);
        }

        let build_profile = project_root.join("build-profile.json5");
        if build_profile.is_file() {
            build_files.push(build_profile);
            push_feature(&mut detected_features, DetectedFeature::BuildProfile);
        }

        let hvigor_file = project_root.join("hvigorfile.ts");
        if hvigor_file.is_file() {
            build_files.push(hvigor_file);
            push_feature(&mut detected_features, DetectedFeature::HvigorFile);
        }

        let app_scope_manifest = project_root.join("AppScope").join("app.json5");
        if app_scope_manifest.is_file() {
            package_files.push(app_scope_manifest);
            push_feature(&mut detected_features, DetectedFeature::AppScopeManifest);
        }

        let openharmony_layout =
            project_root.join("applications").is_dir() && project_root.join("foundation").is_dir();
        if openharmony_layout {
            push_feature(&mut detected_features, DetectedFeature::OpenHarmonyLayout);
        }

        let mut modules = detect_modules(&project_root)?;
        modules.sort_by(|left, right| left.name.cmp(&right.name).then(left.path.cmp(&right.path)));

        let mut entry_module = None;
        let mut arkts_roots = Vec::new();
        let mut manifest_files = Vec::new();

        for module in &modules {
            if module.name == "entry" {
                entry_module = Some(module.name.clone());
                push_feature(&mut detected_features, DetectedFeature::EntryModule);
            }

            if let Some(module_json) = &module.module_json {
                manifest_files.push(module_json.clone());
                push_feature(&mut detected_features, DetectedFeature::ModuleManifest);
            }

            if let Some(arkts_root) = &module.arkts_root {
                arkts_roots.push(arkts_root.clone());
                push_feature(&mut detected_features, DetectedFeature::ArkTsRoot);
            }

            match module.module_type {
                ProjectType::HarLibrary => {
                    push_feature(&mut detected_features, DetectedFeature::HarModule);
                }
                ProjectType::HspModule => {
                    push_feature(&mut detected_features, DetectedFeature::HspModule);
                }
                ProjectType::Unknown
                | ProjectType::HarmonyApp
                | ProjectType::OpenHarmonyApp
                | ProjectType::MixedHarmonyWorkspace => {}
            }
        }

        if modules.len() > 1 {
            push_feature(&mut detected_features, DetectedFeature::MultiModule);
        }

        let is_harmony_project = !detected_features.is_empty();
        let project_type = classify_project(is_harmony_project, openharmony_layout, &modules);
        let warnings = detect_warnings(
            is_harmony_project,
            project_type,
            &build_files,
            &manifest_files,
            &arkts_roots,
        );

        Ok(ProjectInfo {
            is_harmony_project,
            project_root,
            project_type,
            modules,
            entry_module,
            arkts_roots,
            build_files,
            manifest_files,
            package_files,
            detected_features,
            warnings,
        })
    }
}

fn detect_modules(project_root: &Path) -> io::Result<Vec<HarmonyModuleInfo>> {
    let mut modules = Vec::new();
    if let Some(module) = detect_module(project_root)? {
        modules.push(module);
    }

    if !project_root.is_dir() {
        return Ok(modules);
    }

    let mut child_dirs = Vec::new();
    for entry in std::fs::read_dir(project_root)? {
        let entry = entry?;
        if entry.file_type()?.is_dir() {
            child_dirs.push(entry.path());
        }
    }
    child_dirs.sort();

    for child_dir in child_dirs {
        if let Some(module) = detect_module(&child_dir)? {
            modules.push(module);
        }
    }

    Ok(modules)
}

fn detect_module(path: &Path) -> io::Result<Option<HarmonyModuleInfo>> {
    let module_json = existing_file(path.join("src").join("main").join("module.json5"));
    let arkts_root = existing_dir(path.join("src").join("main").join("ets"));

    if module_json.is_none() && arkts_root.is_none() {
        return Ok(None);
    }

    let module_type = match &module_json {
        Some(module_json) => classify_module(module_json)?,
        None => ProjectType::HarmonyApp,
    };

    Ok(Some(HarmonyModuleInfo {
        name: path_name(path),
        path: path.to_path_buf(),
        module_type,
        module_json,
        arkts_root,
    }))
}

fn classify_module(module_json: &Path) -> io::Result<ProjectType> {
    let content = std::fs::read_to_string(module_json)?;
    let compact = content
        .chars()
        .filter(|character| !character.is_whitespace())
        .collect::<String>()
        .to_ascii_lowercase();

    if compact.contains("\"type\":\"har\"") {
        Ok(ProjectType::HarLibrary)
    } else if compact.contains("\"type\":\"shared\"") || compact.contains("\"type\":\"hsp\"") {
        Ok(ProjectType::HspModule)
    } else {
        Ok(ProjectType::HarmonyApp)
    }
}

fn classify_project(
    is_harmony_project: bool,
    openharmony_layout: bool,
    modules: &[HarmonyModuleInfo],
) -> ProjectType {
    if !is_harmony_project {
        ProjectType::Unknown
    } else if openharmony_layout {
        ProjectType::OpenHarmonyApp
    } else if modules.len() > 1 {
        ProjectType::MixedHarmonyWorkspace
    } else if let Some(module) = modules.first() {
        module.module_type
    } else {
        ProjectType::HarmonyApp
    }
}

fn detect_warnings(
    is_harmony_project: bool,
    project_type: ProjectType,
    build_files: &[PathBuf],
    manifest_files: &[PathBuf],
    arkts_roots: &[PathBuf],
) -> Vec<DetectionWarning> {
    if !is_harmony_project || project_type == ProjectType::OpenHarmonyApp {
        return Vec::new();
    }

    let mut warnings = Vec::new();
    if build_files.is_empty() {
        warnings.push(DetectionWarning::MissingProjectBuildFile);
    }

    if manifest_files.is_empty() && !arkts_roots.is_empty() {
        warnings.push(DetectionWarning::MissingModuleManifest);
    }

    warnings
}

fn existing_file(path: PathBuf) -> Option<PathBuf> {
    if path.is_file() { Some(path) } else { None }
}

fn existing_dir(path: PathBuf) -> Option<PathBuf> {
    if path.is_dir() { Some(path) } else { None }
}

fn path_name(path: &Path) -> String {
    path.file_name()
        .and_then(|name| name.to_str())
        .map(str::to_owned)
        .unwrap_or_else(|| ".".to_owned())
}

fn push_feature(features: &mut Vec<DetectedFeature>, feature: DetectedFeature) {
    if !features.contains(&feature) {
        features.push(feature);
    }
}

fn normalize_root(root: &Path) -> PathBuf {
    let raw = root.as_os_str().to_string_lossy();
    if std::path::MAIN_SEPARATOR != '\\' && raw.contains('\\') {
        PathBuf::from(raw.replace('\\', std::path::MAIN_SEPARATOR_STR))
    } else {
        root.to_path_buf()
    }
}
