use crate::error_code::invalid_request;
use codex_app_server_protocol::ClientResponsePayload;
use codex_app_server_protocol::HcodeDiagnosticsSummarizeParams;
use codex_app_server_protocol::HcodeDiagnosticsSummarizeResponse;
use codex_app_server_protocol::HcodeMigrationGenerateParams;
use codex_app_server_protocol::HcodeMigrationGenerateResponse;
use codex_app_server_protocol::HcodeMigrationPlanParams;
use codex_app_server_protocol::HcodeMigrationPlanResponse;
use codex_app_server_protocol::HcodeMigrationSkeletonFile as ApiMigrationSkeletonFile;
use codex_app_server_protocol::HcodeProjectAnalyzeParams;
use codex_app_server_protocol::HcodeProjectAnalyzeResponse;
use codex_app_server_protocol::HcodeToolCommandStatus as ApiToolCommandStatus;
use codex_app_server_protocol::HcodeToolDiagnostic as ApiToolDiagnostic;
use codex_app_server_protocol::HcodeToolKind as ApiToolKind;
use codex_app_server_protocol::JSONRPCErrorError;
use codex_hcode_harmony::ProjectAnalyzer;
use codex_hcode_harmony::ProjectRecommendation;
use codex_hcode_harmony::ProjectRisk;
use codex_hcode_harmony::ProjectType;
use codex_hcode_migration::MigrationAnalyzer;
use codex_hcode_migration::MigrationReport;
use codex_hcode_migration::MigrationRisk;
use codex_hcode_migration::MigrationRiskLevel;
use codex_hcode_migration::SourceStack;
use codex_hcode_migration::generate_migration_skeletons;
use codex_hcode_tools::HarmonyToolKind;
use codex_hcode_tools::ToolCommandResult;
use codex_hcode_tools::ToolCommandStatus;
use codex_hcode_tools::ToolDiagnostic;

#[derive(Clone, Default)]
pub(crate) struct HcodeWorkflowRequestProcessor;

impl HcodeWorkflowRequestProcessor {
    pub(crate) fn new() -> Self {
        Self
    }

    pub(crate) async fn project_analyze(
        &self,
        params: HcodeProjectAnalyzeParams,
    ) -> Result<Option<ClientResponsePayload>, JSONRPCErrorError> {
        let report = ProjectAnalyzer::new(&params.project_root)
            .analyze()
            .map_err(|err| invalid_request(format!("failed to analyze Harmony project: {err}")))?;

        let counts = report.module_reports.iter().fold(
            ProjectStructureCounts::default(),
            |mut counts, module| {
                counts.pages += module.pages.len();
                counts.components += module.components.len();
                counts.api_files += module.api_files.len();
                counts.state_files += module.state_files.len();
                counts.route_files += module.route_files.len();
                counts.resource_dirs += module.resource_dirs.len();
                counts
            },
        );

        let summary = report.to_chinese_summary();
        let risks = report
            .risks
            .iter()
            .copied()
            .map(project_risk_label)
            .map(str::to_owned)
            .collect();
        let recommendations = report
            .recommendations
            .iter()
            .copied()
            .map(project_recommendation_label)
            .map(str::to_owned)
            .collect();

        Ok(Some(
            HcodeProjectAnalyzeResponse {
                project_root: render_path(&report.project.project_root),
                is_harmony_project: report.project.is_harmony_project,
                project_type: project_type_label(report.project.project_type).to_owned(),
                module_count: report.module_reports.len(),
                page_count: counts.pages,
                component_count: counts.components,
                api_file_count: counts.api_files,
                state_file_count: counts.state_files,
                route_file_count: counts.route_files,
                resource_dir_count: counts.resource_dirs,
                risks,
                recommendations,
                summary,
            }
            .into(),
        ))
    }

    pub(crate) async fn diagnostics_summarize(
        &self,
        params: HcodeDiagnosticsSummarizeParams,
    ) -> Result<Option<ClientResponsePayload>, JSONRPCErrorError> {
        let result = ToolCommandResult {
            tool: tool_kind_from_api(params.tool),
            status: tool_status_from_api(params.status),
            exit_code: params.exit_code,
            stdout: params.stdout,
            stderr: params.stderr,
        };
        let diagnostics = result.to_diagnostics();

        Ok(Some(
            HcodeDiagnosticsSummarizeResponse {
                diagnostics: diagnostics
                    .into_iter()
                    .map(api_diagnostic_from_hcode)
                    .collect(),
                summary: result.to_chinese_summary(),
            }
            .into(),
        ))
    }

    pub(crate) async fn migration_plan(
        &self,
        params: HcodeMigrationPlanParams,
    ) -> Result<Option<ClientResponsePayload>, JSONRPCErrorError> {
        let report = MigrationAnalyzer::new(&params.source_root, &params.target_project)
            .analyze()
            .map_err(|err| invalid_request(format!("failed to plan HCode migration: {err}")))?;

        Ok(Some(api_migration_plan_response(report).into()))
    }

    pub(crate) async fn migration_generate(
        &self,
        params: HcodeMigrationGenerateParams,
    ) -> Result<Option<ClientResponsePayload>, JSONRPCErrorError> {
        let report = MigrationAnalyzer::new(&params.source_root, &params.target_project)
            .analyze()
            .map_err(|err| {
                invalid_request(format!(
                    "failed to analyze project for HCode migration: {err}"
                ))
            })?;

        let skeletons = generate_migration_skeletons(&report);
        let files: Vec<ApiMigrationSkeletonFile> = skeletons
            .into_iter()
            .map(|file| ApiMigrationSkeletonFile {
                target_path: render_path(&file.target_path),
                content: file.content,
            })
            .collect();

        let response = HcodeMigrationGenerateResponse {
            file_count: files.len(),
            files,
        };

        Ok(Some(response.into()))
    }
}

#[derive(Default)]
struct ProjectStructureCounts {
    pages: usize,
    components: usize,
    api_files: usize,
    state_files: usize,
    route_files: usize,
    resource_dirs: usize,
}

fn api_diagnostic_from_hcode(diagnostic: ToolDiagnostic) -> ApiToolDiagnostic {
    ApiToolDiagnostic {
        tool: api_tool_kind_from_hcode(diagnostic.tool),
        kind: diagnostic_kind_label(diagnostic.kind).to_owned(),
        severity: diagnostic_severity_label(diagnostic.severity).to_owned(),
        location: diagnostic.location,
        message: diagnostic.message,
    }
}

fn api_migration_plan_response(report: MigrationReport) -> HcodeMigrationPlanResponse {
    let summary = report.to_chinese_summary();
    let risks = report
        .risks
        .iter()
        .copied()
        .map(migration_risk_label)
        .map(str::to_owned)
        .collect();

    HcodeMigrationPlanResponse {
        source_root: render_path(&report.source_project.source_root),
        target_project: render_path(&report.target_project),
        source_stack: source_stack_label(report.source_project.source_stack).to_owned(),
        risk_level: risk_level_label(report.risk_level).to_owned(),
        page_mapping_count: report.page_mapping.len(),
        component_mapping_count: report.component_mapping.len(),
        route_mapping_count: report.route_mapping.len(),
        api_mapping_count: report.api_mapping.len(),
        state_mapping_count: report.state_mapping.len(),
        resource_mapping_count: report.resource_mapping.len(),
        task_count: report.task_plan.len(),
        risks,
        summary,
    }
}

fn tool_kind_from_api(tool: ApiToolKind) -> HarmonyToolKind {
    match tool {
        ApiToolKind::Hvigor => HarmonyToolKind::Hvigor,
        ApiToolKind::Ohpm => HarmonyToolKind::Ohpm,
        ApiToolKind::Hdc => HarmonyToolKind::Hdc,
        ApiToolKind::Hilog => HarmonyToolKind::Hilog,
    }
}

fn api_tool_kind_from_hcode(tool: HarmonyToolKind) -> ApiToolKind {
    match tool {
        HarmonyToolKind::Hvigor => ApiToolKind::Hvigor,
        HarmonyToolKind::Ohpm => ApiToolKind::Ohpm,
        HarmonyToolKind::Hdc => ApiToolKind::Hdc,
        HarmonyToolKind::Hilog => ApiToolKind::Hilog,
    }
}

fn tool_status_from_api(status: ApiToolCommandStatus) -> ToolCommandStatus {
    match status {
        ApiToolCommandStatus::Succeeded => ToolCommandStatus::Succeeded,
        ApiToolCommandStatus::Failed => ToolCommandStatus::Failed,
    }
}

fn project_type_label(project_type: ProjectType) -> &'static str {
    match project_type {
        ProjectType::Unknown => "unknown",
        ProjectType::HarmonyApp => "harmonyApp",
        ProjectType::OpenHarmonyApp => "openHarmonyApp",
        ProjectType::HarLibrary => "harLibrary",
        ProjectType::HspModule => "hspModule",
        ProjectType::MixedHarmonyWorkspace => "mixedHarmonyWorkspace",
    }
}

fn project_risk_label(risk: ProjectRisk) -> &'static str {
    match risk {
        ProjectRisk::NotHarmonyProject => "notHarmonyProject",
        ProjectRisk::MissingBuildConfiguration => "missingBuildConfiguration",
        ProjectRisk::MissingModuleManifest => "missingModuleManifest",
        ProjectRisk::MissingPageStructure => "missingPageStructure",
        ProjectRisk::MissingResourceDirectory => "missingResourceDirectory",
        ProjectRisk::MissingApiLayer => "missingApiLayer",
        ProjectRisk::MissingStateManagement => "missingStateManagement",
    }
}

fn project_recommendation_label(recommendation: ProjectRecommendation) -> &'static str {
    match recommendation {
        ProjectRecommendation::OpenHarmonyProjectBeforeAnalysis => {
            "openHarmonyProjectBeforeAnalysis"
        }
        ProjectRecommendation::AddBuildConfiguration => "addBuildConfiguration",
        ProjectRecommendation::AddModuleManifest => "addModuleManifest",
        ProjectRecommendation::AddPageStructure => "addPageStructure",
        ProjectRecommendation::AddResourceDirectory => "addResourceDirectory",
        ProjectRecommendation::AddApiLayer => "addApiLayer",
        ProjectRecommendation::AddStateManagement => "addStateManagement",
        ProjectRecommendation::PrepareAppGalleryChecklist => "prepareAppGalleryChecklist",
    }
}

fn diagnostic_kind_label(kind: codex_hcode_tools::ToolDiagnosticKind) -> &'static str {
    match kind {
        codex_hcode_tools::ToolDiagnosticKind::ArkTsCompileError => "arkTsCompileError",
        codex_hcode_tools::ToolDiagnosticKind::HvigorConfigError => "hvigorConfigError",
        codex_hcode_tools::ToolDiagnosticKind::OhpmDependencyError => "ohpmDependencyError",
        codex_hcode_tools::ToolDiagnosticKind::HdcDeviceError => "hdcDeviceError",
        codex_hcode_tools::ToolDiagnosticKind::HdcInstallError => "hdcInstallError",
        codex_hcode_tools::ToolDiagnosticKind::HilogErrorLog => "hilogErrorLog",
        codex_hcode_tools::ToolDiagnosticKind::CommandFailure => "commandFailure",
    }
}

fn diagnostic_severity_label(severity: codex_hcode_tools::ToolDiagnosticSeverity) -> &'static str {
    match severity {
        codex_hcode_tools::ToolDiagnosticSeverity::Error => "error",
    }
}

fn source_stack_label(stack: SourceStack) -> &'static str {
    match stack {
        SourceStack::Unknown => "unknown",
        SourceStack::Android => "android",
        SourceStack::ReactNative => "reactNative",
        SourceStack::Flutter => "flutter",
        SourceStack::MiniProgram => "miniProgram",
        SourceStack::WebH5 => "webH5",
    }
}

fn risk_level_label(level: MigrationRiskLevel) -> &'static str {
    match level {
        MigrationRiskLevel::Low => "low",
        MigrationRiskLevel::Medium => "medium",
        MigrationRiskLevel::High => "high",
    }
}

fn migration_risk_label(risk: MigrationRisk) -> &'static str {
    match risk {
        MigrationRisk::UnknownSourceStack => "unknownSourceStack",
        MigrationRisk::NativePlatformApis => "nativePlatformApis",
        MigrationRisk::CrossPlatformBridge => "crossPlatformBridge",
        MigrationRisk::ComplexStateManagement => "complexStateManagement",
        MigrationRisk::MissingRouteMap => "missingRouteMap",
        MigrationRisk::ManualResourceReview => "manualResourceReview",
    }
}

fn render_path(path: &std::path::Path) -> String {
    path.display().to_string().replace('\\', "/")
}
