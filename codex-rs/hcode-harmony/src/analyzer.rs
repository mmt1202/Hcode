use std::io;
use std::path::Path;
use std::path::PathBuf;

use crate::ProjectDetector;
use crate::ProjectInfo;

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct ProjectReport {
    pub project: ProjectInfo,
    pub module_reports: Vec<ModuleAnalysis>,
    pub build_config_files: Vec<PathBuf>,
    pub risks: Vec<ProjectRisk>,
    pub recommendations: Vec<ProjectRecommendation>,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct ModuleAnalysis {
    pub module_name: String,
    pub module_path: PathBuf,
    pub pages: Vec<ArkTsSourceFile>,
    pub components: Vec<ArkTsSourceFile>,
    pub api_files: Vec<ArkTsSourceFile>,
    pub state_files: Vec<ArkTsSourceFile>,
    pub route_files: Vec<PathBuf>,
    pub resource_dirs: Vec<PathBuf>,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct ArkTsSourceFile {
    pub module_name: String,
    pub path: PathBuf,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum ProjectRisk {
    NotHarmonyProject,
    MissingBuildConfiguration,
    MissingModuleManifest,
    MissingPageStructure,
    MissingResourceDirectory,
    MissingApiLayer,
    MissingStateManagement,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum ProjectRecommendation {
    OpenHarmonyProjectBeforeAnalysis,
    AddBuildConfiguration,
    AddModuleManifest,
    AddPageStructure,
    AddResourceDirectory,
    AddApiLayer,
    AddStateManagement,
    PrepareAppGalleryChecklist,
}

#[derive(Debug, Clone)]
pub struct ProjectAnalyzer {
    root: PathBuf,
}

impl ProjectAnalyzer {
    pub fn new(root: impl AsRef<Path>) -> Self {
        Self {
            root: root.as_ref().to_path_buf(),
        }
    }

    pub fn analyze(&self) -> io::Result<ProjectReport> {
        let project = ProjectDetector::new(&self.root).detect()?;
        if !project.is_harmony_project {
            return Ok(ProjectReport {
                project,
                module_reports: Vec::new(),
                build_config_files: Vec::new(),
                risks: vec![ProjectRisk::NotHarmonyProject],
                recommendations: vec![ProjectRecommendation::OpenHarmonyProjectBeforeAnalysis],
            });
        }

        let mut module_reports = Vec::new();
        for module in &project.modules {
            let mut pages = Vec::new();
            let mut components = Vec::new();
            let mut api_files = Vec::new();
            let mut state_files = Vec::new();

            if let Some(arkts_root) = &module.arkts_root {
                for source in collect_arkts_files(arkts_root)? {
                    let source_file = ArkTsSourceFile {
                        module_name: module.name.clone(),
                        path: source.clone(),
                    };
                    if has_component(&source, "pages") {
                        pages.push(source_file.clone());
                    }
                    if has_component(&source, "components") {
                        components.push(source_file.clone());
                    }
                    if is_api_source(&source) {
                        api_files.push(source_file.clone());
                    }
                    if is_state_source(&source) {
                        state_files.push(source_file);
                    }
                }
            }

            let resources_root = module.path.join("src").join("main").join("resources");
            let resource_dirs = if resources_root.is_dir() {
                vec![resources_root.clone()]
            } else {
                Vec::new()
            };

            module_reports.push(ModuleAnalysis {
                module_name: module.name.clone(),
                module_path: module.path.clone(),
                pages,
                components,
                api_files,
                state_files,
                route_files: collect_route_files(&resources_root)?,
                resource_dirs,
            });
        }

        let risks = analyze_risks(&project, &module_reports);
        let recommendations = recommendations_for_risks(&risks);
        let build_config_files = build_config_files(&project);

        Ok(ProjectReport {
            project,
            module_reports,
            build_config_files,
            risks,
            recommendations,
        })
    }
}

fn analyze_risks(project: &ProjectInfo, module_reports: &[ModuleAnalysis]) -> Vec<ProjectRisk> {
    let mut risks = Vec::new();
    if project.build_files.is_empty() {
        risks.push(ProjectRisk::MissingBuildConfiguration);
    }
    if project.manifest_files.is_empty() {
        risks.push(ProjectRisk::MissingModuleManifest);
    }
    if module_reports.iter().all(|module| module.pages.is_empty()) {
        risks.push(ProjectRisk::MissingPageStructure);
    }
    if module_reports
        .iter()
        .all(|module| module.resource_dirs.is_empty())
    {
        risks.push(ProjectRisk::MissingResourceDirectory);
    }
    if module_reports
        .iter()
        .all(|module| module.api_files.is_empty())
    {
        risks.push(ProjectRisk::MissingApiLayer);
    }
    if module_reports
        .iter()
        .all(|module| module.state_files.is_empty())
    {
        risks.push(ProjectRisk::MissingStateManagement);
    }
    risks
}

fn recommendations_for_risks(risks: &[ProjectRisk]) -> Vec<ProjectRecommendation> {
    let mut recommendations = Vec::new();
    for risk in risks {
        match risk {
            ProjectRisk::NotHarmonyProject => {
                recommendations.push(ProjectRecommendation::OpenHarmonyProjectBeforeAnalysis);
            }
            ProjectRisk::MissingBuildConfiguration => {
                recommendations.push(ProjectRecommendation::AddBuildConfiguration);
            }
            ProjectRisk::MissingModuleManifest => {
                recommendations.push(ProjectRecommendation::AddModuleManifest);
            }
            ProjectRisk::MissingPageStructure => {
                recommendations.push(ProjectRecommendation::AddPageStructure);
            }
            ProjectRisk::MissingResourceDirectory => {
                recommendations.push(ProjectRecommendation::AddResourceDirectory);
            }
            ProjectRisk::MissingApiLayer => {
                recommendations.push(ProjectRecommendation::AddApiLayer);
            }
            ProjectRisk::MissingStateManagement => {
                recommendations.push(ProjectRecommendation::AddStateManagement);
            }
        }
    }
    if !risks.contains(&ProjectRisk::NotHarmonyProject) {
        recommendations.push(ProjectRecommendation::PrepareAppGalleryChecklist);
    }
    recommendations
}

fn build_config_files(project: &ProjectInfo) -> Vec<PathBuf> {
    project
        .build_files
        .iter()
        .chain(project.manifest_files.iter())
        .chain(project.package_files.iter())
        .cloned()
        .collect()
}

fn collect_arkts_files(root: &Path) -> io::Result<Vec<PathBuf>> {
    collect_files(root, |path| {
        path.extension()
            .and_then(|extension| extension.to_str())
            .is_some_and(|extension| extension.eq_ignore_ascii_case("ets"))
    })
}

fn collect_route_files(root: &Path) -> io::Result<Vec<PathBuf>> {
    collect_files(root, |path| {
        path.file_name()
            .and_then(|file_name| file_name.to_str())
            .is_some_and(|file_name| file_name.eq_ignore_ascii_case("main_pages.json"))
    })
}

fn collect_files(root: &Path, include: impl Fn(&Path) -> bool) -> io::Result<Vec<PathBuf>> {
    if !root.is_dir() {
        return Ok(Vec::new());
    }

    let mut files = Vec::new();
    let mut dirs = vec![root.to_path_buf()];
    while let Some(dir) = dirs.pop() {
        let mut entries = Vec::new();
        for entry in std::fs::read_dir(&dir)? {
            entries.push(entry?);
        }
        entries.sort_by_key(std::fs::DirEntry::path);
        for entry in entries {
            let path = entry.path();
            if entry.file_type()?.is_dir() {
                dirs.push(path);
            } else if include(&path) {
                files.push(path);
            }
        }
    }
    files.sort();
    Ok(files)
}

fn is_api_source(path: &Path) -> bool {
    has_any_component(
        path,
        &["api", "apis", "service", "services", "network", "http"],
    )
}

fn is_state_source(path: &Path) -> bool {
    has_any_component(
        path,
        &[
            "state",
            "states",
            "store",
            "stores",
            "viewmodel",
            "viewmodels",
        ],
    )
}

fn has_any_component(path: &Path, candidates: &[&str]) -> bool {
    candidates
        .iter()
        .any(|candidate| has_component(path, candidate))
}

fn has_component(path: &Path, expected: &str) -> bool {
    path.components().any(|component| {
        component
            .as_os_str()
            .to_str()
            .is_some_and(|name| name.eq_ignore_ascii_case(expected))
    })
}
