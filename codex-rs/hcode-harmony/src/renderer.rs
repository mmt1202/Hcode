use std::path::Path;

use crate::ArkTsSourceFile;
use crate::ModuleAnalysis;
use crate::ProjectRecommendation;
use crate::ProjectReport;
use crate::ProjectRisk;
use crate::ProjectType;

impl ProjectReport {
    pub fn to_chinese_summary(&self) -> String {
        let mut lines = Vec::new();

        lines.push("# HCode Harmony 项目分析报告".to_owned());
        lines.push(String::new());
        self.render_overview(&mut lines);
        lines.push(String::new());
        self.render_modules(&mut lines);
        lines.push(String::new());
        self.render_build_config(&mut lines);
        lines.push(String::new());
        render_risks(&mut lines, &self.risks);
        lines.push(String::new());
        render_recommendations(&mut lines, &self.recommendations);

        let mut output = lines.join("\n");
        output.push('\n');
        output
    }

    fn render_overview(&self, lines: &mut Vec<String>) {
        lines.push("## 项目概览".to_owned());
        lines.push(format!(
            "- Harmony 项目: {}",
            yes_no(self.project.is_harmony_project)
        ));
        lines.push(format!(
            "- 项目类型: {}",
            project_type_label(self.project.project_type)
        ));
        lines.push(format!(
            "- 项目根目录: {}",
            render_path(&self.project.project_root, &self.project.project_root)
        ));
        lines.push(format!("- 模块数量: {}", self.project.modules.len()));
        lines.push(format!(
            "- 入口模块: {}",
            self.project.entry_module.as_deref().unwrap_or("未发现")
        ));
    }

    fn render_modules(&self, lines: &mut Vec<String>) {
        lines.push("## 模块结构".to_owned());
        if self.project.modules.is_empty() {
            lines.push("- 未发现 Harmony 模块".to_owned());
            return;
        }

        for module in &self.project.modules {
            let report = self
                .module_reports
                .iter()
                .find(|candidate| candidate.module_name == module.name);

            lines.push(format!(
                "- {} ({})",
                module.name,
                project_type_label(module.module_type)
            ));
            lines.push(format!(
                "  - 模块路径: {}",
                render_path(&self.project.project_root, &module.path)
            ));
            lines.push(format!(
                "  - ArkTS 根目录: {}",
                module
                    .arkts_root
                    .as_deref()
                    .map(|path| render_path(&self.project.project_root, path))
                    .unwrap_or_else(|| "未发现".to_owned())
            ));

            match report {
                Some(report) => render_module_analysis(lines, &self.project.project_root, report),
                None => {
                    lines.push("  - 页面: 未发现".to_owned());
                    lines.push("  - 组件: 未发现".to_owned());
                    lines.push("  - 接口层: 未发现".to_owned());
                    lines.push("  - 状态管理: 未发现".to_owned());
                    lines.push("  - 路由配置: 未发现".to_owned());
                    lines.push("  - 资源目录: 未发现".to_owned());
                }
            }
        }
    }

    fn render_build_config(&self, lines: &mut Vec<String>) {
        lines.push("## 构建配置".to_owned());
        if self.build_config_files.is_empty() {
            lines.push("- 未发现".to_owned());
            return;
        }

        for path in &self.build_config_files {
            lines.push(format!(
                "- {}",
                render_path(&self.project.project_root, path)
            ));
        }
    }
}

fn render_module_analysis(lines: &mut Vec<String>, project_root: &Path, report: &ModuleAnalysis) {
    lines.push(format!(
        "  - 页面: {}",
        render_sources(project_root, &report.pages)
    ));
    lines.push(format!(
        "  - 组件: {}",
        render_sources(project_root, &report.components)
    ));
    lines.push(format!(
        "  - 接口层: {}",
        render_sources(project_root, &report.api_files)
    ));
    lines.push(format!(
        "  - 状态管理: {}",
        render_sources(project_root, &report.state_files)
    ));
    lines.push(format!(
        "  - 路由配置: {}",
        render_paths(project_root, &report.route_files)
    ));
    lines.push(format!(
        "  - 资源目录: {}",
        render_paths(project_root, &report.resource_dirs)
    ));
}

fn render_risks(lines: &mut Vec<String>, risks: &[ProjectRisk]) {
    lines.push("## 潜在风险".to_owned());
    if risks.is_empty() {
        lines.push("- 未发现 P1 级结构风险".to_owned());
        return;
    }

    for risk in risks {
        lines.push(format!("- {}", risk_label(*risk)));
    }
}

fn render_recommendations(lines: &mut Vec<String>, recommendations: &[ProjectRecommendation]) {
    lines.push("## 后续建议".to_owned());
    if recommendations.is_empty() {
        lines.push("- 暂无".to_owned());
        return;
    }

    for recommendation in recommendations {
        lines.push(format!("- {}", recommendation_label(*recommendation)));
    }
}

fn render_sources(project_root: &Path, sources: &[ArkTsSourceFile]) -> String {
    if sources.is_empty() {
        return "未发现".to_owned();
    }

    sources
        .iter()
        .map(|source| render_path(project_root, &source.path))
        .collect::<Vec<_>>()
        .join("、")
}

fn render_paths(project_root: &Path, paths: &[std::path::PathBuf]) -> String {
    if paths.is_empty() {
        return "未发现".to_owned();
    }

    paths
        .iter()
        .map(|path| render_path(project_root, path))
        .collect::<Vec<_>>()
        .join("、")
}

fn render_path(project_root: &Path, path: &Path) -> String {
    let display_path = path.strip_prefix(project_root).unwrap_or(path);
    let rendered = display_path.display().to_string().replace('\\', "/");
    if rendered.is_empty() {
        ".".to_owned()
    } else {
        rendered
    }
}

fn yes_no(value: bool) -> &'static str {
    if value { "是" } else { "否" }
}

fn project_type_label(project_type: ProjectType) -> &'static str {
    match project_type {
        ProjectType::Unknown => "未知项目",
        ProjectType::HarmonyApp => "HarmonyOS 应用",
        ProjectType::OpenHarmonyApp => "OpenHarmony 应用",
        ProjectType::HarLibrary => "HAR Library",
        ProjectType::HspModule => "HSP Module",
        ProjectType::MixedHarmonyWorkspace => "多模块 Harmony 工作区",
    }
}

fn risk_label(risk: ProjectRisk) -> &'static str {
    match risk {
        ProjectRisk::NotHarmonyProject => "当前目录不是 HarmonyOS/OpenHarmony 项目",
        ProjectRisk::MissingBuildConfiguration => "缺少项目级构建配置",
        ProjectRisk::MissingModuleManifest => "缺少 module.json5 模块清单",
        ProjectRisk::MissingPageStructure => "未发现页面结构",
        ProjectRisk::MissingResourceDirectory => "未发现资源目录",
        ProjectRisk::MissingApiLayer => "未发现接口层",
        ProjectRisk::MissingStateManagement => "未发现状态管理结构",
    }
}

fn recommendation_label(recommendation: ProjectRecommendation) -> &'static str {
    match recommendation {
        ProjectRecommendation::OpenHarmonyProjectBeforeAnalysis => {
            "先打开 HarmonyOS/OpenHarmony 工程根目录再分析"
        }
        ProjectRecommendation::AddBuildConfiguration => "补充 build-profile.json5 或 hvigorfile.ts",
        ProjectRecommendation::AddModuleManifest => "补充 entry/src/main/module.json5",
        ProjectRecommendation::AddPageStructure => "建立 pages 目录和首个 ArkUI 页面",
        ProjectRecommendation::AddResourceDirectory => "建立 src/main/resources 资源目录",
        ProjectRecommendation::AddApiLayer => "建立 api/service/network 等接口层目录",
        ProjectRecommendation::AddStateManagement => "建立 state/store/viewmodel 等状态管理目录",
        ProjectRecommendation::PrepareAppGalleryChecklist => "准备 AppGallery 上架检查清单",
    }
}
