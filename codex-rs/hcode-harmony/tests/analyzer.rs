use std::io;
use std::path::PathBuf;

use codex_hcode_harmony::ArkTsSourceFile;
use codex_hcode_harmony::HarmonyModuleInfo;
use codex_hcode_harmony::ModuleAnalysis;
use codex_hcode_harmony::ProjectAnalyzer;
use codex_hcode_harmony::ProjectInfo;
use codex_hcode_harmony::ProjectRecommendation;
use codex_hcode_harmony::ProjectReport;
use codex_hcode_harmony::ProjectRisk;
use codex_hcode_harmony::ProjectType;
use codex_utils_cargo_bin::find_resource;
use pretty_assertions::assert_eq;

#[test]
fn analyzes_harmony_project_structure() -> io::Result<()> {
    let root = fixture_path("analyzer_rich")?;
    let entry = root.join("entry");
    let ets_root = entry.join("src/main/ets");
    let resources_root = entry.join("src/main/resources");
    let page = ets_root.join("pages/Index.ets");
    let component = ets_root.join("components/UserCard.ets");
    let api = ets_root.join("api/UserApi.ets");
    let state = ets_root.join("state/AppState.ets");
    let route = resources_root.join("base/profile/main_pages.json");

    let report = ProjectAnalyzer::new(&root).analyze()?;

    assert_eq!(
        report,
        ProjectReport {
            project: ProjectInfo {
                is_harmony_project: true,
                project_root: root.clone(),
                project_type: ProjectType::HarmonyApp,
                modules: vec![HarmonyModuleInfo {
                    name: "entry".to_owned(),
                    path: entry.clone(),
                    module_type: ProjectType::HarmonyApp,
                    module_json: Some(entry.join("src/main/module.json5")),
                    arkts_root: Some(ets_root.clone()),
                }],
                entry_module: Some("entry".to_owned()),
                arkts_roots: vec![ets_root],
                build_files: vec![root.join("build-profile.json5"), root.join("hvigorfile.ts")],
                manifest_files: vec![entry.join("src/main/module.json5")],
                package_files: vec![
                    root.join("oh-package.json5"),
                    root.join("AppScope/app.json5"),
                ],
                detected_features: vec![
                    codex_hcode_harmony::DetectedFeature::OhPackage,
                    codex_hcode_harmony::DetectedFeature::BuildProfile,
                    codex_hcode_harmony::DetectedFeature::HvigorFile,
                    codex_hcode_harmony::DetectedFeature::AppScopeManifest,
                    codex_hcode_harmony::DetectedFeature::EntryModule,
                    codex_hcode_harmony::DetectedFeature::ModuleManifest,
                    codex_hcode_harmony::DetectedFeature::ArkTsRoot,
                ],
                warnings: vec![],
            },
            module_reports: vec![ModuleAnalysis {
                module_name: "entry".to_owned(),
                module_path: entry,
                pages: vec![source("entry", page)],
                components: vec![source("entry", component)],
                api_files: vec![source("entry", api)],
                state_files: vec![source("entry", state)],
                route_files: vec![route],
                resource_dirs: vec![resources_root],
            }],
            build_config_files: vec![
                root.join("build-profile.json5"),
                root.join("hvigorfile.ts"),
                root.join("entry/src/main/module.json5"),
                root.join("oh-package.json5"),
                root.join("AppScope/app.json5"),
            ],
            risks: vec![],
            recommendations: vec![ProjectRecommendation::PrepareAppGalleryChecklist],
        }
    );

    Ok(())
}

#[test]
fn reports_risks_for_sparse_harmony_project() -> io::Result<()> {
    let root = fixture_path("suspicious_missing_key")?;
    let report = ProjectAnalyzer::new(&root).analyze()?;

    assert_eq!(
        report.risks,
        vec![
            ProjectRisk::MissingBuildConfiguration,
            ProjectRisk::MissingModuleManifest,
            ProjectRisk::MissingPageStructure,
            ProjectRisk::MissingResourceDirectory,
            ProjectRisk::MissingApiLayer,
            ProjectRisk::MissingStateManagement,
        ]
    );
    assert_eq!(
        report.recommendations,
        vec![
            ProjectRecommendation::AddBuildConfiguration,
            ProjectRecommendation::AddModuleManifest,
            ProjectRecommendation::AddPageStructure,
            ProjectRecommendation::AddResourceDirectory,
            ProjectRecommendation::AddApiLayer,
            ProjectRecommendation::AddStateManagement,
            ProjectRecommendation::PrepareAppGalleryChecklist,
        ]
    );

    Ok(())
}

#[test]
fn reports_non_harmony_project_risk() -> io::Result<()> {
    let root = fixture_path("non_harmony")?;
    let report = ProjectAnalyzer::new(&root).analyze()?;

    assert_eq!(report.project.project_type, ProjectType::Unknown);
    assert_eq!(report.module_reports, vec![]);
    assert_eq!(report.risks, vec![ProjectRisk::NotHarmonyProject]);
    assert_eq!(
        report.recommendations,
        vec![ProjectRecommendation::OpenHarmonyProjectBeforeAnalysis]
    );

    Ok(())
}

#[test]
fn renders_chinese_summary_for_rich_harmony_project() -> io::Result<()> {
    let root = fixture_path("analyzer_rich")?;
    let report = ProjectAnalyzer::new(&root).analyze()?;

    assert_eq!(
        report.to_chinese_summary(),
        concat!(
            "# HCode Harmony 项目分析报告\n",
            "\n",
            "## 项目概览\n",
            "- Harmony 项目: 是\n",
            "- 项目类型: HarmonyOS 应用\n",
            "- 项目根目录: .\n",
            "- 模块数量: 1\n",
            "- 入口模块: entry\n",
            "\n",
            "## 模块结构\n",
            "- entry (HarmonyOS 应用)\n",
            "  - 模块路径: entry\n",
            "  - ArkTS 根目录: entry/src/main/ets\n",
            "  - 页面: entry/src/main/ets/pages/Index.ets\n",
            "  - 组件: entry/src/main/ets/components/UserCard.ets\n",
            "  - 接口层: entry/src/main/ets/api/UserApi.ets\n",
            "  - 状态管理: entry/src/main/ets/state/AppState.ets\n",
            "  - 路由配置: entry/src/main/resources/base/profile/main_pages.json\n",
            "  - 资源目录: entry/src/main/resources\n",
            "\n",
            "## 构建配置\n",
            "- build-profile.json5\n",
            "- hvigorfile.ts\n",
            "- entry/src/main/module.json5\n",
            "- oh-package.json5\n",
            "- AppScope/app.json5\n",
            "\n",
            "## 潜在风险\n",
            "- 未发现 P1 级结构风险\n",
            "\n",
            "## 后续建议\n",
            "- 准备 AppGallery 上架检查清单\n",
        )
    );

    Ok(())
}

#[test]
fn renders_chinese_summary_for_sparse_harmony_project() -> io::Result<()> {
    let root = fixture_path("suspicious_missing_key")?;
    let report = ProjectAnalyzer::new(&root).analyze()?;

    assert_eq!(
        report.to_chinese_summary(),
        concat!(
            "# HCode Harmony 项目分析报告\n",
            "\n",
            "## 项目概览\n",
            "- Harmony 项目: 是\n",
            "- 项目类型: HarmonyOS 应用\n",
            "- 项目根目录: .\n",
            "- 模块数量: 1\n",
            "- 入口模块: entry\n",
            "\n",
            "## 模块结构\n",
            "- entry (HarmonyOS 应用)\n",
            "  - 模块路径: entry\n",
            "  - ArkTS 根目录: entry/src/main/ets\n",
            "  - 页面: 未发现\n",
            "  - 组件: 未发现\n",
            "  - 接口层: 未发现\n",
            "  - 状态管理: 未发现\n",
            "  - 路由配置: 未发现\n",
            "  - 资源目录: 未发现\n",
            "\n",
            "## 构建配置\n",
            "- 未发现\n",
            "\n",
            "## 潜在风险\n",
            "- 缺少项目级构建配置\n",
            "- 缺少 module.json5 模块清单\n",
            "- 未发现页面结构\n",
            "- 未发现资源目录\n",
            "- 未发现接口层\n",
            "- 未发现状态管理结构\n",
            "\n",
            "## 后续建议\n",
            "- 补充 build-profile.json5 或 hvigorfile.ts\n",
            "- 补充 entry/src/main/module.json5\n",
            "- 建立 pages 目录和首个 ArkUI 页面\n",
            "- 建立 src/main/resources 资源目录\n",
            "- 建立 api/service/network 等接口层目录\n",
            "- 建立 state/store/viewmodel 等状态管理目录\n",
            "- 准备 AppGallery 上架检查清单\n",
        )
    );

    Ok(())
}

#[test]
fn renders_chinese_summary_for_non_harmony_project() -> io::Result<()> {
    let root = fixture_path("non_harmony")?;
    let report = ProjectAnalyzer::new(&root).analyze()?;

    assert_eq!(
        report.to_chinese_summary(),
        concat!(
            "# HCode Harmony 项目分析报告\n",
            "\n",
            "## 项目概览\n",
            "- Harmony 项目: 否\n",
            "- 项目类型: 未知项目\n",
            "- 项目根目录: .\n",
            "- 模块数量: 0\n",
            "- 入口模块: 未发现\n",
            "\n",
            "## 模块结构\n",
            "- 未发现 Harmony 模块\n",
            "\n",
            "## 构建配置\n",
            "- 未发现\n",
            "\n",
            "## 潜在风险\n",
            "- 当前目录不是 HarmonyOS/OpenHarmony 项目\n",
            "\n",
            "## 后续建议\n",
            "- 先打开 HarmonyOS/OpenHarmony 工程根目录再分析\n",
        )
    );

    Ok(())
}

fn source(module_name: &str, path: PathBuf) -> ArkTsSourceFile {
    ArkTsSourceFile {
        module_name: module_name.to_owned(),
        path,
    }
}

fn fixture_path(name: &str) -> io::Result<PathBuf> {
    find_resource!("tests/fixtures").map(|path| path.join(name))
}
