//! HCode Skill and Knowledge routing models.

use codex_hcode_harmony::ProjectRecommendation;
use codex_hcode_harmony::ProjectReport;
use codex_hcode_harmony::ProjectRisk;
use codex_hcode_migration::MigrationReport;
use codex_hcode_migration::MigrationRisk;
use codex_hcode_tools::ToolDiagnostic;
use codex_hcode_tools::ToolDiagnosticKind;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum HcodeSkill {
    ArkTsFix,
    ArkUiState,
    ArkUiPage,
    WebViewDebug,
    VideoPerformance,
    Migration,
    AppGalleryLaunch,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum HcodeKnowledge {
    ArkTsErrors,
    ArkUiState,
    ArkUiPage,
    HvigorToolchain,
    OhpmHdcHilogToolchain,
    WebViewDebug,
    VideoPerformance,
    MigrationRules,
    MigrationRisks,
    AppGalleryRelease,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct HcodeSkillRoute {
    pub skill: HcodeSkill,
    pub knowledge: Vec<HcodeKnowledge>,
    pub reason: String,
    pub next_actions: Vec<String>,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct HcodeSkillRoutingReport {
    pub routes: Vec<HcodeSkillRoute>,
}

#[derive(Debug, Clone, Copy, Default)]
pub struct HcodeSkillRouter;

impl HcodeSkillRouter {
    pub fn route_diagnostics(diagnostics: &[ToolDiagnostic]) -> HcodeSkillRoutingReport {
        let mut routes = Vec::new();
        for diagnostic in diagnostics {
            push_route(&mut routes, route_for_diagnostic(diagnostic));
        }
        HcodeSkillRoutingReport { routes }
    }

    pub fn route_project_report(report: &ProjectReport) -> HcodeSkillRoutingReport {
        let mut routes = Vec::new();
        for risk in &report.risks {
            if let Some(route) = route_for_project_risk(*risk) {
                push_route(&mut routes, route);
            }
        }
        for recommendation in &report.recommendations {
            if let Some(route) = route_for_project_recommendation(*recommendation) {
                push_route(&mut routes, route);
            }
        }
        HcodeSkillRoutingReport { routes }
    }

    pub fn route_migration_report(report: &MigrationReport) -> HcodeSkillRoutingReport {
        let mut routes = Vec::new();
        for risk in &report.risks {
            push_route(&mut routes, route_for_migration_risk(*risk));
        }
        HcodeSkillRoutingReport { routes }
    }
}

impl HcodeSkillRoutingReport {
    pub fn to_chinese_summary(&self) -> String {
        let mut lines = Vec::new();
        lines.push("# HCode Skill 路由建议".to_owned());
        lines.push(String::new());
        lines.push(format!("- 推荐数量: {}", self.routes.len()));

        if self.routes.is_empty() {
            lines.push("- 暂无匹配的 HCode Skill".to_owned());
        } else {
            lines.push(String::new());
            lines.push("## 推荐".to_owned());
            for route in &self.routes {
                lines.push(format!("- {}", skill_name(route.skill)));
                lines.push(format!("  - 原因: {}", route.reason));
                lines.push(format!(
                    "  - Knowledge: {}",
                    route
                        .knowledge
                        .iter()
                        .map(|knowledge| knowledge_path(*knowledge))
                        .collect::<Vec<_>>()
                        .join("、")
                ));
                lines.push(format!("  - 下一步: {}", route.next_actions.join("；")));
            }
        }

        let mut output = lines.join("\n");
        output.push('\n');
        output
    }
}

pub fn skill_name(skill: HcodeSkill) -> &'static str {
    match skill {
        HcodeSkill::ArkTsFix => "hcode-arkts-fix",
        HcodeSkill::ArkUiState => "hcode-arkui-state",
        HcodeSkill::ArkUiPage => "hcode-arkui-page",
        HcodeSkill::WebViewDebug => "hcode-webview-debug",
        HcodeSkill::VideoPerformance => "hcode-video-performance",
        HcodeSkill::Migration => "hcode-migration",
        HcodeSkill::AppGalleryLaunch => "hcode-appgallery-launch",
    }
}

pub fn knowledge_path(knowledge: HcodeKnowledge) -> &'static str {
    match knowledge {
        HcodeKnowledge::ArkTsErrors => "knowledge/hcode/arkts/errors.md",
        HcodeKnowledge::ArkUiState => "knowledge/hcode/arkui/state.md",
        HcodeKnowledge::ArkUiPage => "knowledge/hcode/arkui/page.md",
        HcodeKnowledge::HvigorToolchain => "knowledge/hcode/toolchain/hvigor.md",
        HcodeKnowledge::OhpmHdcHilogToolchain => "knowledge/hcode/toolchain/ohpm-hdc-hilog.md",
        HcodeKnowledge::WebViewDebug => "knowledge/hcode/debug/webview.md",
        HcodeKnowledge::VideoPerformance => "knowledge/hcode/performance/video.md",
        HcodeKnowledge::MigrationRules => "knowledge/hcode/migration/rules.md",
        HcodeKnowledge::MigrationRisks => "knowledge/hcode/migration/risks.md",
        HcodeKnowledge::AppGalleryRelease => "knowledge/hcode/release/appgallery.md",
    }
}

fn route_for_diagnostic(diagnostic: &ToolDiagnostic) -> HcodeSkillRoute {
    match diagnostic.kind {
        ToolDiagnosticKind::ArkTsCompileError
        | ToolDiagnosticKind::ArkTsUntypedObjectLiteral
        | ToolDiagnosticKind::ArkTsLifecycleError
        | ToolDiagnosticKind::ArkTsTypeInferenceError
        | ToolDiagnosticKind::ArkTsImportPathError => HcodeSkillRoute {
            skill: HcodeSkill::ArkTsFix,
            knowledge: vec![HcodeKnowledge::ArkTsErrors, HcodeKnowledge::ArkUiState],
            reason: "ArkTS 编译错误需要按严格类型和 ArkUI 规则定位".to_owned(),
            next_actions: vec![
                "读取诊断定位的源文件".to_owned(),
                "生成最小 ArkTS 修复 patch".to_owned(),
                "通过 approved hvigor 验证".to_owned(),
            ],
        },
        ToolDiagnosticKind::ArkUiDecoratorError | ToolDiagnosticKind::ArkUiStateLinkError => {
            HcodeSkillRoute {
                skill: HcodeSkill::ArkUiState,
                knowledge: vec![HcodeKnowledge::ArkUiState, HcodeKnowledge::ArkTsErrors],
                reason: "ArkUI 状态装饰器和数据所有权需要按组件层级修复".to_owned(),
                next_actions: vec![
                    "读取组件状态声明与父子传递关系".to_owned(),
                    "按 @State/@Prop/@Link/@ObjectLink 语义生成最小 patch".to_owned(),
                    "通过 approved hvigor 验证".to_owned(),
                ],
            }
        }
        ToolDiagnosticKind::WebViewInjectionError => HcodeSkillRoute {
            skill: HcodeSkill::WebViewDebug,
            knowledge: vec![HcodeKnowledge::WebViewDebug, HcodeKnowledge::ArkTsErrors],
            reason: "WebView 注入错误需要核对 controller、加载阶段与 JavaScript proxy".to_owned(),
            next_actions: vec![
                "读取 WebView controller 和页面加载回调".to_owned(),
                "检查 JavaScript 注入与 proxy 注册时机".to_owned(),
                "通过构建和 hilog 验证".to_owned(),
            ],
        },
        ToolDiagnosticKind::HvigorConfigError => HcodeSkillRoute {
            skill: HcodeSkill::ArkTsFix,
            knowledge: vec![HcodeKnowledge::HvigorToolchain],
            reason: "hvigor 配置错误需要先检查工程脚手架和构建配置".to_owned(),
            next_actions: vec![
                "读取 hvigorfile.ts 和 build-profile.json5".to_owned(),
                "对齐 DevEco 生成的构建配置".to_owned(),
            ],
        },
        ToolDiagnosticKind::OhpmDependencyError
        | ToolDiagnosticKind::HdcDeviceError
        | ToolDiagnosticKind::HdcInstallError => HcodeSkillRoute {
            skill: HcodeSkill::ArkTsFix,
            knowledge: vec![HcodeKnowledge::OhpmHdcHilogToolchain],
            reason: "工具链错误需要区分依赖、设备、安装环境和源码问题".to_owned(),
            next_actions: vec![
                "读取工具输出和命令上下文".to_owned(),
                "先判断是否为环境问题".to_owned(),
            ],
        },
        ToolDiagnosticKind::HilogErrorLog => route_for_hilog_message(&diagnostic.message),
        ToolDiagnosticKind::CommandFailure => HcodeSkillRoute {
            skill: HcodeSkill::ArkTsFix,
            knowledge: vec![
                HcodeKnowledge::HvigorToolchain,
                HcodeKnowledge::OhpmHdcHilogToolchain,
            ],
            reason: "通用命令失败需要先补充工具上下文再细分".to_owned(),
            next_actions: vec![
                "读取完整 stdout/stderr".to_owned(),
                "补充结构化诊断规则".to_owned(),
            ],
        },
    }
}

fn route_for_hilog_message(message: &str) -> HcodeSkillRoute {
    let lower = message.to_ascii_lowercase();
    if lower.contains("webview") || lower.contains("javascript") {
        HcodeSkillRoute {
            skill: HcodeSkill::WebViewDebug,
            knowledge: vec![
                HcodeKnowledge::WebViewDebug,
                HcodeKnowledge::OhpmHdcHilogToolchain,
            ],
            reason: "hilog 指向 WebView 或 JavaScript 运行时问题".to_owned(),
            next_actions: vec![
                "读取 WebView 页面和 controller 代码".to_owned(),
                "检查加载完成和注入时机".to_owned(),
            ],
        }
    } else if lower.contains("video") || lower.contains("player") || lower.contains("swiper") {
        HcodeSkillRoute {
            skill: HcodeSkill::VideoPerformance,
            knowledge: vec![
                HcodeKnowledge::VideoPerformance,
                HcodeKnowledge::OhpmHdcHilogToolchain,
            ],
            reason: "hilog 指向视频播放或滑动性能问题".to_owned(),
            next_actions: vec![
                "读取播放组件和列表/swiper 代码".to_owned(),
                "检查 player/controller 生命周期".to_owned(),
            ],
        }
    } else {
        HcodeSkillRoute {
            skill: HcodeSkill::ArkTsFix,
            knowledge: vec![HcodeKnowledge::OhpmHdcHilogToolchain],
            reason: "hilog 错误需要先定位所属模块和源码入口".to_owned(),
            next_actions: vec!["读取相关 tag 的上下文日志".to_owned()],
        }
    }
}

fn route_for_project_risk(risk: ProjectRisk) -> Option<HcodeSkillRoute> {
    match risk {
        ProjectRisk::MissingStateManagement => Some(HcodeSkillRoute {
            skill: HcodeSkill::ArkUiState,
            knowledge: vec![HcodeKnowledge::ArkUiState],
            reason: "项目分析未发现状态管理结构".to_owned(),
            next_actions: vec![
                "检查页面状态所有权".to_owned(),
                "建议状态目录或 ViewModel 结构".to_owned(),
            ],
        }),
        ProjectRisk::MissingBuildConfiguration | ProjectRisk::MissingModuleManifest => {
            Some(HcodeSkillRoute {
                skill: HcodeSkill::ArkTsFix,
                knowledge: vec![HcodeKnowledge::HvigorToolchain],
                reason: "项目结构缺少 Harmony 构建或模块配置".to_owned(),
                next_actions: vec![
                    "检查 DevEco 工程脚手架".to_owned(),
                    "补齐最小配置建议".to_owned(),
                ],
            })
        }
        ProjectRisk::NotHarmonyProject
        | ProjectRisk::MissingPageStructure
        | ProjectRisk::MissingResourceDirectory
        | ProjectRisk::MissingApiLayer => None,
    }
}

fn route_for_project_recommendation(
    recommendation: ProjectRecommendation,
) -> Option<HcodeSkillRoute> {
    match recommendation {
        ProjectRecommendation::AddPageStructure | ProjectRecommendation::AddResourceDirectory => {
            Some(HcodeSkillRoute {
                skill: HcodeSkill::ArkUiPage,
                knowledge: vec![HcodeKnowledge::ArkUiPage, HcodeKnowledge::ArkUiState],
                reason: "项目需要补齐 ArkUI 页面结构、资源和响应式组件边界".to_owned(),
                next_actions: vec![
                    "读取 module.json5、页面路由和现有组件".to_owned(),
                    "建立可构建的 ArkUI 页面与完整 UI 状态".to_owned(),
                    "通过 approved hvigor 验证".to_owned(),
                ],
            })
        }
        ProjectRecommendation::PrepareAppGalleryChecklist => Some(HcodeSkillRoute {
            skill: HcodeSkill::AppGalleryLaunch,
            knowledge: vec![HcodeKnowledge::AppGalleryRelease],
            reason: "HarmonyOS 应用需要在发布前完成 AppGallery 证据化审计".to_owned(),
            next_actions: vec![
                "检查应用与模块 manifest、权限、资源和发布配置".to_owned(),
                "执行 release 构建并记录产物证据".to_owned(),
                "输出 pass/warn/block 清单".to_owned(),
            ],
        }),
        ProjectRecommendation::OpenHarmonyProjectBeforeAnalysis
        | ProjectRecommendation::AddBuildConfiguration
        | ProjectRecommendation::AddModuleManifest
        | ProjectRecommendation::AddApiLayer
        | ProjectRecommendation::AddStateManagement => None,
    }
}

fn route_for_migration_risk(risk: MigrationRisk) -> HcodeSkillRoute {
    match risk {
        MigrationRisk::UnknownSourceStack => HcodeSkillRoute {
            skill: HcodeSkill::Migration,
            knowledge: vec![
                HcodeKnowledge::MigrationRules,
                HcodeKnowledge::MigrationRisks,
            ],
            reason: "迁移源项目技术栈无法识别，需要先补充源项目结构信息".to_owned(),
            next_actions: vec![
                "读取源项目根目录配置文件".to_owned(),
                "确认源端平台和入口文件".to_owned(),
            ],
        },
        MigrationRisk::NativePlatformApis => HcodeSkillRoute {
            skill: HcodeSkill::Migration,
            knowledge: vec![
                HcodeKnowledge::MigrationRules,
                HcodeKnowledge::MigrationRisks,
            ],
            reason: "Android 原生平台能力不能直接自动复刻到 HarmonyOS".to_owned(),
            next_actions: vec![
                "列出 Activity/Fragment/权限/系统 API 使用点".to_owned(),
                "为每类能力选择 HarmonyOS 替代方案".to_owned(),
            ],
        },
        MigrationRisk::CrossPlatformBridge => HcodeSkillRoute {
            skill: HcodeSkill::Migration,
            knowledge: vec![
                HcodeKnowledge::MigrationRules,
                HcodeKnowledge::MigrationRisks,
            ],
            reason: "跨端桥接和插件语义需要人工确认 HarmonyOS 等价能力".to_owned(),
            next_actions: vec![
                "梳理 RN/Flutter 插件和 native bridge 调用".to_owned(),
                "拆分可自动生成骨架和必须人工实现的能力".to_owned(),
            ],
        },
        MigrationRisk::ComplexStateManagement => HcodeSkillRoute {
            skill: HcodeSkill::ArkUiState,
            knowledge: vec![
                HcodeKnowledge::ArkUiState,
                HcodeKnowledge::MigrationRules,
                HcodeKnowledge::MigrationRisks,
            ],
            reason: "源项目存在状态管理结构，需要迁移到 ArkUI 状态所有权模型".to_owned(),
            next_actions: vec![
                "定位 store/provider/bloc/redux/viewmodel 文件".to_owned(),
                "设计 ArkUI 页面、组件和 ViewModel 的状态边界".to_owned(),
            ],
        },
        MigrationRisk::MissingRouteMap => HcodeSkillRoute {
            skill: HcodeSkill::Migration,
            knowledge: vec![HcodeKnowledge::MigrationRules],
            reason: "未发现明确路由表，页面入口需要人工确认".to_owned(),
            next_actions: vec![
                "读取页面目录和应用入口".to_owned(),
                "生成目标 main_pages.json 的候选页面列表".to_owned(),
            ],
        },
        MigrationRisk::ManualResourceReview => HcodeSkillRoute {
            skill: HcodeSkill::Migration,
            knowledge: vec![
                HcodeKnowledge::MigrationRules,
                HcodeKnowledge::MigrationRisks,
            ],
            reason: "资源文件需要确认尺寸、格式、密度和多端适配策略".to_owned(),
            next_actions: vec![
                "盘点图片、字体、静态资源和声明文件".to_owned(),
                "迁移到 Harmony resources/base 目录并保留人工复核清单".to_owned(),
            ],
        },
    }
}

fn push_route(routes: &mut Vec<HcodeSkillRoute>, route: HcodeSkillRoute) {
    if let Some(existing) = routes
        .iter_mut()
        .find(|existing| existing.skill == route.skill)
    {
        for knowledge in route.knowledge {
            if !existing.knowledge.contains(&knowledge) {
                existing.knowledge.push(knowledge);
            }
        }
        for next_action in route.next_actions {
            if !existing.next_actions.contains(&next_action) {
                existing.next_actions.push(next_action);
            }
        }
    } else {
        routes.push(route);
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use codex_hcode_migration::MigrationRiskLevel;
    use codex_hcode_migration::MigrationTask;
    use codex_hcode_migration::MigrationTaskKind;
    use codex_hcode_migration::SourceProjectInfo;
    use codex_hcode_migration::SourceStack;
    use codex_hcode_tools::HarmonyToolKind;
    use codex_hcode_tools::ToolDiagnosticSeverity;
    use pretty_assertions::assert_eq;
    use std::path::PathBuf;

    #[test]
    fn routes_arkts_diagnostic_to_arkts_fix_skill() {
        let report = HcodeSkillRouter::route_diagnostics(&[diagnostic(
            ToolDiagnosticKind::ArkTsCompileError,
            "Cannot find name 'routeInfo'.",
        )]);

        assert_eq!(
            report.routes,
            vec![HcodeSkillRoute {
                skill: HcodeSkill::ArkTsFix,
                knowledge: vec![HcodeKnowledge::ArkTsErrors, HcodeKnowledge::ArkUiState],
                reason: "ArkTS 编译错误需要按严格类型和 ArkUI 规则定位".to_owned(),
                next_actions: vec![
                    "读取诊断定位的源文件".to_owned(),
                    "生成最小 ArkTS 修复 patch".to_owned(),
                    "通过 approved hvigor 验证".to_owned(),
                ],
            }]
        );
    }

    #[test]
    fn routes_webview_hilog_to_webview_skill() {
        let report = HcodeSkillRouter::route_diagnostics(&[diagnostic(
            ToolDiagnosticKind::HilogErrorLog,
            "HCode: WebView load failed",
        )]);

        assert_eq!(report.routes[0].skill, HcodeSkill::WebViewDebug);
        assert_eq!(
            report.routes[0].knowledge,
            vec![
                HcodeKnowledge::WebViewDebug,
                HcodeKnowledge::OhpmHdcHilogToolchain
            ]
        );
    }

    #[test]
    fn routes_page_and_release_recommendations_to_dedicated_skills() {
        let page = route_for_project_recommendation(ProjectRecommendation::AddPageStructure)
            .expect("page recommendation should route");
        let release =
            route_for_project_recommendation(ProjectRecommendation::PrepareAppGalleryChecklist)
                .expect("release recommendation should route");

        assert_eq!(page.skill, HcodeSkill::ArkUiPage);
        assert_eq!(release.skill, HcodeSkill::AppGalleryLaunch);
    }

    #[test]
    fn renders_chinese_skill_routing_summary() {
        let report = HcodeSkillRoutingReport {
            routes: vec![HcodeSkillRoute {
                skill: HcodeSkill::VideoPerformance,
                knowledge: vec![HcodeKnowledge::VideoPerformance],
                reason: "hilog 指向视频播放或滑动性能问题".to_owned(),
                next_actions: vec!["读取播放组件和列表/swiper 代码".to_owned()],
            }],
        };

        assert_eq!(
            report.to_chinese_summary(),
            concat!(
                "# HCode Skill 路由建议\n",
                "\n",
                "- 推荐数量: 1\n",
                "\n",
                "## 推荐\n",
                "- hcode-video-performance\n",
                "  - 原因: hilog 指向视频播放或滑动性能问题\n",
                "  - Knowledge: knowledge/hcode/performance/video.md\n",
                "  - 下一步: 读取播放组件和列表/swiper 代码\n",
            )
        );
    }

    #[test]
    fn routes_migration_risks_to_migration_and_state_skills() {
        let report = MigrationReport {
            source_project: SourceProjectInfo {
                source_root: PathBuf::from("D:/source-rn"),
                source_stack: SourceStack::ReactNative,
                detected_features: Vec::new(),
                pages: Vec::new(),
                components: Vec::new(),
                route_files: Vec::new(),
                api_files: Vec::new(),
                state_files: Vec::new(),
                resource_files: Vec::new(),
            },
            target_project: PathBuf::from("D:/target-harmony"),
            page_mapping: Vec::new(),
            component_mapping: Vec::new(),
            route_mapping: Vec::new(),
            api_mapping: Vec::new(),
            state_mapping: Vec::new(),
            resource_mapping: Vec::new(),
            risk_level: MigrationRiskLevel::Medium,
            risks: vec![
                MigrationRisk::CrossPlatformBridge,
                MigrationRisk::ComplexStateManagement,
            ],
            task_plan: vec![MigrationTask {
                kind: MigrationTaskKind::ManualReview,
                title: "人工处理迁移风险".to_owned(),
                source_paths: Vec::new(),
                target_hint: None,
                requires_manual_review: true,
            }],
        };

        let routing = HcodeSkillRouter::route_migration_report(&report);

        assert_eq!(routing.routes[0].skill, HcodeSkill::Migration);
        assert_eq!(routing.routes[1].skill, HcodeSkill::ArkUiState);
        assert_eq!(
            routing.routes[0].knowledge,
            vec![
                HcodeKnowledge::MigrationRules,
                HcodeKnowledge::MigrationRisks
            ]
        );
    }

    fn diagnostic(kind: ToolDiagnosticKind, message: &str) -> ToolDiagnostic {
        ToolDiagnostic {
            tool: HarmonyToolKind::Hvigor,
            kind,
            severity: ToolDiagnosticSeverity::Error,
            location: None,
            message: message.to_owned(),
            raw: message.to_owned(),
        }
    }
}
