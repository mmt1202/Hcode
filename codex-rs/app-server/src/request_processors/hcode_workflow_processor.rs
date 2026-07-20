use crate::error_code::invalid_request;
use codex_app_server_protocol::ClientResponsePayload;
use codex_app_server_protocol::HcodeAppGalleryCheck as ApiAppGalleryCheck;
use codex_app_server_protocol::HcodeAppGalleryPreflightResponse;
use codex_app_server_protocol::HcodeDeviceWorkflowResponse;
use codex_app_server_protocol::HcodeDiagnosticsSummarizeParams;
use codex_app_server_protocol::HcodeDiagnosticsSummarizeResponse;
use codex_app_server_protocol::HcodeMigrationBuildCommand as ApiMigrationBuildCommand;
use codex_app_server_protocol::HcodeMigrationBuildDiagnostic as ApiMigrationBuildDiagnostic;
use codex_app_server_protocol::HcodeMigrationBuildFeedbackParams;
use codex_app_server_protocol::HcodeMigrationBuildFeedbackResponse;
use codex_app_server_protocol::HcodeMigrationBuildStage as ApiMigrationBuildStage;
use codex_app_server_protocol::HcodeMigrationContentEncoding as ApiMigrationContentEncoding;
use codex_app_server_protocol::HcodeMigrationGenerateParams;
use codex_app_server_protocol::HcodeMigrationGenerateResponse;
use codex_app_server_protocol::HcodeMigrationPatchCandidate as ApiMigrationPatchCandidate;
use codex_app_server_protocol::HcodeMigrationPatchKind as ApiMigrationPatchKind;
use codex_app_server_protocol::HcodeMigrationPlanParams;
use codex_app_server_protocol::HcodeMigrationPlanResponse;
use codex_app_server_protocol::HcodeMigrationPlatformCapability as ApiMigrationPlatformCapability;
use codex_app_server_protocol::HcodeMigrationRequirementCoverage as ApiMigrationRequirementCoverage;
use codex_app_server_protocol::HcodeMigrationSkeletonFile as ApiMigrationSkeletonFile;
use codex_app_server_protocol::HcodeMigrationVisualComparison as ApiMigrationVisualComparison;
use codex_app_server_protocol::HcodeMigrationVisualReviewStatus as ApiMigrationVisualReviewStatus;
use codex_app_server_protocol::HcodeProjectAnalyzeParams;
use codex_app_server_protocol::HcodeProjectAnalyzeResponse;
use codex_app_server_protocol::HcodeToolAction as ApiToolAction;
use codex_app_server_protocol::HcodeToolCommandStatus as ApiToolCommandStatus;
use codex_app_server_protocol::HcodeToolDiagnostic as ApiToolDiagnostic;
use codex_app_server_protocol::HcodeToolKind as ApiToolKind;
use codex_app_server_protocol::JSONRPCErrorError;
use codex_hcode_harmony::AppGalleryCheck;
use codex_hcode_harmony::AppGalleryCheckStatus;
use codex_hcode_harmony::AppGalleryPreflight;
use codex_hcode_harmony::DeviceWorkflowAction;
use codex_hcode_harmony::DeviceWorkflowPlan;
use codex_hcode_harmony::DeviceWorkflowPlanner;
use codex_hcode_harmony::HarmonyAdvancedAnalyzer;
use codex_hcode_harmony::HarmonyDiagnostic;
use codex_hcode_harmony::HarmonyDiagnosticDomain;
use codex_hcode_harmony::ProjectAnalyzer;
use codex_hcode_harmony::ProjectRecommendation;
use codex_hcode_harmony::ProjectRisk;
use codex_hcode_harmony::ProjectType;
use codex_hcode_migration::MigrationAnalyzer;
use codex_hcode_migration::MigrationBuildFeedbackAnalyzer;
use codex_hcode_migration::MigrationBuildIssueKind;
use codex_hcode_migration::MigrationBuildSeverity;
use codex_hcode_migration::MigrationBuildStage;
use codex_hcode_migration::MigrationContentEncoding;
use codex_hcode_migration::MigrationPatchCandidate;
use codex_hcode_migration::MigrationPatchKind;
use codex_hcode_migration::MigrationReport;
use codex_hcode_migration::MigrationRisk;
use codex_hcode_migration::MigrationRiskLevel;
use codex_hcode_migration::PlatformCapability;
use codex_hcode_migration::SourceStack;
use codex_hcode_migration::VisualReviewStatus;
use codex_hcode_migration::generate_semantic_migration;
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

        let advanced = HarmonyAdvancedAnalyzer::analyze_project(&params.project_root)
            .map_err(|err| invalid_request(format!("failed to inspect Harmony sources: {err}")))?;
        let app_gallery_preflight = AppGalleryPreflight::new(&params.project_root)
            .inspect()
            .map_err(|err| {
                invalid_request(format!("failed to inspect AppGallery preflight: {err}"))
            })?;
        let device_workflow = DeviceWorkflowPlanner::new(&params.project_root)
            .plan()
            .map_err(|err| {
                invalid_request(format!("failed to plan Harmony device workflow: {err}"))
            })?;
        let mut summary = report.to_chinese_summary();
        append_advanced_diagnostics(&mut summary, &advanced);
        let mut risks: Vec<String> = report
            .risks
            .iter()
            .copied()
            .map(project_risk_label)
            .map(str::to_owned)
            .collect();
        risks.extend(
            advanced
                .iter()
                .map(|diagnostic| format!("{}: {}", diagnostic.rule_id, diagnostic.title)),
        );
        risks.sort();
        risks.dedup();
        let mut recommendations: Vec<String> = report
            .recommendations
            .iter()
            .copied()
            .map(project_recommendation_label)
            .map(str::to_owned)
            .collect();
        recommendations.extend(
            advanced
                .iter()
                .map(|diagnostic| diagnostic.repair.summary.clone()),
        );
        recommendations.sort();
        recommendations.dedup();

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
                app_gallery_preflight: api_app_gallery_preflight(app_gallery_preflight),
                device_workflow: api_device_workflow(device_workflow),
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
        let advanced = analyze_complete_runtime_output(&result);
        let mut diagnostics = result
            .to_diagnostics()
            .into_iter()
            .map(api_diagnostic_from_hcode)
            .collect::<Vec<_>>();
        diagnostics.retain(|diagnostic| {
            !advanced
                .iter()
                .any(|advanced| diagnostic.message.starts_with(advanced.rule_id))
        });
        diagnostics.extend(
            advanced
                .iter()
                .map(|diagnostic| api_advanced_diagnostic(result.tool, diagnostic)),
        );
        let mut summary = result.to_chinese_summary();
        append_advanced_diagnostics(&mut summary, &advanced);

        Ok(Some(
            HcodeDiagnosticsSummarizeResponse {
                diagnostics,
                summary,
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

        let generation = generate_semantic_migration(&report).map_err(|err| {
            invalid_request(format!(
                "failed to generate HCode migration candidates: {err}"
            ))
        })?;
        let files = generation
            .patch_candidates
            .iter()
            .filter(|candidate| {
                candidate.kind == MigrationPatchKind::CreateText
                    && candidate.encoding == MigrationContentEncoding::Utf8
            })
            .map(|candidate| ApiMigrationSkeletonFile {
                target_path: render_path(&candidate.target_path),
                content: candidate.content.clone(),
            })
            .collect::<Vec<_>>();
        let patch_candidates = generation
            .patch_candidates
            .into_iter()
            .map(api_migration_patch_candidate)
            .collect::<Vec<_>>();
        let platform_capabilities = generation
            .semantic_model
            .capabilities
            .into_iter()
            .map(|capability| ApiMigrationPlatformCapability {
                source_path: render_path(&capability.source_path),
                capability: platform_capability_label(capability.capability).to_owned(),
                source_api: capability.source_api,
                harmony_api: capability.harmony_api,
                permission: capability.permission,
            })
            .collect();
        let build_commands = generation
            .build_commands
            .into_iter()
            .map(|command| ApiMigrationBuildCommand {
                stage: api_migration_build_stage(command.stage),
                program: command.program,
                args: command.args,
                cwd: render_path(&command.cwd),
                requires_approval: command.requires_approval,
            })
            .collect();
        let visual_comparisons = generation
            .visual_comparisons
            .into_iter()
            .map(|comparison| ApiMigrationVisualComparison {
                source_path: render_path(&comparison.source_path),
                target_path: render_path(&comparison.target_path),
                source_semantics: comparison.source_semantics,
                target_semantics: comparison.target_semantics,
                interaction_semantics: comparison.interaction_semantics,
                review_checklist: comparison.review_checklist,
                status: api_visual_review_status(comparison.status),
                reviewer_note: comparison.reviewer_note,
            })
            .collect();
        let coverage = generation
            .coverage
            .into_iter()
            .map(|coverage| ApiMigrationRequirementCoverage {
                requirement_id: coverage.requirement_id,
                generated_file_count: coverage.generated_file_count,
                evidence: coverage.evidence,
            })
            .collect();

        let response = HcodeMigrationGenerateResponse {
            patch_candidate_count: patch_candidates.len(),
            patch_candidates,
            file_count: files.len(),
            files,
            platform_capabilities,
            build_commands,
            build_status: "notRun".to_owned(),
            visual_comparisons,
            coverage,
            writes_applied: false,
        };

        Ok(Some(response.into()))
    }

    pub(crate) async fn migration_build_feedback(
        &self,
        params: HcodeMigrationBuildFeedbackParams,
    ) -> Result<Option<ClientResponsePayload>, JSONRPCErrorError> {
        let report = MigrationAnalyzer::new(&params.source_root, &params.target_project)
            .analyze()
            .map_err(|err| {
                invalid_request(format!("failed to analyze migration feedback: {err}"))
            })?;
        let generation = generate_semantic_migration(&report).map_err(|err| {
            invalid_request(format!("failed to regenerate migration candidates: {err}"))
        })?;
        let feedback = MigrationBuildFeedbackAnalyzer::analyze(
            migration_build_stage_from_api(params.stage),
            params.exit_code,
            &params.stdout,
            &params.stderr,
        );
        let patch_candidates = MigrationBuildFeedbackAnalyzer::repair_patch_candidates(
            &params.target_project,
            &generation.patch_candidates,
            &feedback,
        )
        .map_err(|err| invalid_request(format!("failed to prepare repair candidates: {err}")))?
        .into_iter()
        .map(api_migration_patch_candidate)
        .collect();
        let diagnostics = feedback
            .diagnostics
            .into_iter()
            .map(|diagnostic| ApiMigrationBuildDiagnostic {
                kind: migration_build_issue_kind_label(diagnostic.kind).to_owned(),
                severity: migration_build_severity_label(diagnostic.severity).to_owned(),
                code: diagnostic.code,
                message: diagnostic.message,
                source_path: diagnostic.source_path.as_deref().map(render_path),
                line: diagnostic.line,
                patch_guidance: diagnostic.patch_guidance,
            })
            .collect();
        Ok(Some(
            HcodeMigrationBuildFeedbackResponse {
                stage: params.stage,
                exit_code: feedback.exit_code,
                succeeded: feedback.succeeded,
                diagnostics,
                patch_candidates,
                summary: feedback.summary,
                commands_executed: false,
                writes_applied: false,
            }
            .into(),
        ))
    }
}

fn api_migration_patch_candidate(candidate: MigrationPatchCandidate) -> ApiMigrationPatchCandidate {
    ApiMigrationPatchCandidate {
        target_path: render_path(&candidate.target_path),
        source_path: candidate.source_path.as_deref().map(render_path),
        kind: match candidate.kind {
            MigrationPatchKind::CreateText => ApiMigrationPatchKind::CreateText,
            MigrationPatchKind::CopyBinaryResource => ApiMigrationPatchKind::CopyBinaryResource,
        },
        encoding: match candidate.encoding {
            MigrationContentEncoding::Utf8 => ApiMigrationContentEncoding::Utf8,
            MigrationContentEncoding::Base64 => ApiMigrationContentEncoding::Base64,
        },
        content: candidate.content,
        requirement_ids: candidate.requirement_ids,
    }
}

fn api_app_gallery_preflight(
    report: codex_hcode_harmony::AppGalleryPreflightReport,
) -> HcodeAppGalleryPreflightResponse {
    HcodeAppGalleryPreflightResponse {
        release_ready: report.release_ready,
        checks: report
            .checks
            .into_iter()
            .map(api_app_gallery_check)
            .collect(),
    }
}

fn api_app_gallery_check(check: AppGalleryCheck) -> ApiAppGalleryCheck {
    ApiAppGalleryCheck {
        id: check.id.to_owned(),
        status: app_gallery_check_status_label(check.status).to_owned(),
        location: check.location.as_deref().map(render_path),
        message: check.message,
        remediation: check.remediation,
    }
}

fn app_gallery_check_status_label(status: AppGalleryCheckStatus) -> &'static str {
    match status {
        AppGalleryCheckStatus::Passed => "passed",
        AppGalleryCheckStatus::Warning => "warning",
        AppGalleryCheckStatus::NeedsExecution => "needsExecution",
        AppGalleryCheckStatus::NeedsManualReview => "needsManualReview",
    }
}

fn api_device_workflow(plan: DeviceWorkflowPlan) -> HcodeDeviceWorkflowResponse {
    HcodeDeviceWorkflowResponse {
        tool_status: plan.tool_status.to_owned(),
        artifact_path: plan.artifact_path.as_deref().map(render_path),
        bundle_name: plan.bundle_name,
        ability_name: plan.ability_name,
        actions: plan
            .actions
            .into_iter()
            .map(api_device_workflow_action)
            .collect(),
    }
}

fn api_device_workflow_action(action: DeviceWorkflowAction) -> ApiToolAction {
    match action {
        DeviceWorkflowAction::DiscoverTargets => ApiToolAction::HdcListTargets,
        DeviceWorkflowAction::InstallHap { package_path } => ApiToolAction::HdcInstall {
            package_path: render_path(&package_path),
        },
        DeviceWorkflowAction::LaunchAbility {
            bundle_name,
            ability_name,
        } => ApiToolAction::HdcLaunch {
            bundle_name,
            ability_name,
        },
        DeviceWorkflowAction::StreamHilog => ApiToolAction::HilogRead { lines: None },
    }
}

fn api_migration_build_stage(stage: MigrationBuildStage) -> ApiMigrationBuildStage {
    match stage {
        MigrationBuildStage::InstallDependencies => ApiMigrationBuildStage::InstallDependencies,
        MigrationBuildStage::Clean => ApiMigrationBuildStage::Clean,
        MigrationBuildStage::Compile => ApiMigrationBuildStage::Compile,
        MigrationBuildStage::Package => ApiMigrationBuildStage::Package,
    }
}

fn migration_build_stage_from_api(stage: ApiMigrationBuildStage) -> MigrationBuildStage {
    match stage {
        ApiMigrationBuildStage::InstallDependencies => MigrationBuildStage::InstallDependencies,
        ApiMigrationBuildStage::Clean => MigrationBuildStage::Clean,
        ApiMigrationBuildStage::Compile => MigrationBuildStage::Compile,
        ApiMigrationBuildStage::Package => MigrationBuildStage::Package,
    }
}

fn migration_build_issue_kind_label(kind: MigrationBuildIssueKind) -> &'static str {
    match kind {
        MigrationBuildIssueKind::Dependency => "dependency",
        MigrationBuildIssueKind::ArkTs => "arkTs",
        MigrationBuildIssueKind::Resource => "resource",
        MigrationBuildIssueKind::Manifest => "manifest",
        MigrationBuildIssueKind::Signing => "signing",
        MigrationBuildIssueKind::Unknown => "unknown",
    }
}

fn migration_build_severity_label(severity: MigrationBuildSeverity) -> &'static str {
    match severity {
        MigrationBuildSeverity::Warning => "warning",
        MigrationBuildSeverity::Error => "error",
    }
}

fn api_visual_review_status(status: VisualReviewStatus) -> ApiMigrationVisualReviewStatus {
    match status {
        VisualReviewStatus::Pending => ApiMigrationVisualReviewStatus::Pending,
        VisualReviewStatus::Matched => ApiMigrationVisualReviewStatus::Matched,
        VisualReviewStatus::Different => ApiMigrationVisualReviewStatus::Different,
        VisualReviewStatus::AcceptedDifference => {
            ApiMigrationVisualReviewStatus::AcceptedDifference
        }
    }
}

fn platform_capability_label(capability: PlatformCapability) -> &'static str {
    match capability {
        PlatformCapability::Camera => "camera",
        PlatformCapability::Location => "location",
        PlatformCapability::Notification => "notification",
        PlatformCapability::Payment => "payment",
        PlatformCapability::Media => "media",
        PlatformCapability::Clipboard => "clipboard",
        PlatformCapability::Share => "share",
        PlatformCapability::Network => "network",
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
        codex_hcode_tools::ToolDiagnosticKind::ArkTsUntypedObjectLiteral => {
            "arkTsUntypedObjectLiteral"
        }
        codex_hcode_tools::ToolDiagnosticKind::ArkUiDecoratorError => "arkUiDecoratorError",
        codex_hcode_tools::ToolDiagnosticKind::ArkUiStateLinkError => "arkUiStateLinkError",
        codex_hcode_tools::ToolDiagnosticKind::WebViewInjectionError => "webViewInjectionError",
        codex_hcode_tools::ToolDiagnosticKind::ArkTsLifecycleError => "arkTsLifecycleError",
        codex_hcode_tools::ToolDiagnosticKind::ArkTsTypeInferenceError => "arkTsTypeInferenceError",
        codex_hcode_tools::ToolDiagnosticKind::ArkTsImportPathError => "arkTsImportPathError",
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

fn append_advanced_diagnostics(
    summary: &mut String,
    diagnostics: &[codex_hcode_harmony::HarmonyDiagnostic],
) {
    let diagnostics = diagnostics
        .iter()
        .filter(|diagnostic| !summary.contains(diagnostic.rule_id))
        .collect::<Vec<_>>();
    if diagnostics.is_empty() {
        return;
    }
    summary.push_str("\n## ArkUI / WebView / 视频高级诊断\n");
    for diagnostic in diagnostics {
        summary.push_str(&format!(
            "- {} / {}: {}\n",
            diagnostic.rule_id, diagnostic.title, diagnostic.message
        ));
        summary.push_str(&format!("  - 修复: {}\n", diagnostic.repair.summary));
        for guidance in &diagnostic.repair.patch_guidance {
            summary.push_str(&format!("  - Patch: {guidance}\n"));
        }
        for verification in &diagnostic.repair.verification {
            summary.push_str(&format!("  - 验证: {verification}\n"));
        }
    }
}

fn analyze_complete_runtime_output(result: &ToolCommandResult) -> Vec<HarmonyDiagnostic> {
    let mut output = String::with_capacity(result.stdout.len() + result.stderr.len() + 1);
    output.push_str(&result.stdout);
    if !result.stdout.is_empty() && !result.stderr.is_empty() {
        output.push('\n');
    }
    output.push_str(&result.stderr);
    HarmonyAdvancedAnalyzer::analyze_runtime_log(&output)
}

fn api_advanced_diagnostic(
    tool: codex_hcode_tools::HarmonyToolKind,
    diagnostic: &HarmonyDiagnostic,
) -> ApiToolDiagnostic {
    let kind = match diagnostic.domain {
        HarmonyDiagnosticDomain::ArkUiState => "arkUiStateLinkError",
        HarmonyDiagnosticDomain::Lifecycle => "arkTsLifecycleError",
        HarmonyDiagnosticDomain::Hilog => "hilogErrorLog",
        HarmonyDiagnosticDomain::WebView => "webViewInjectionError",
        HarmonyDiagnosticDomain::VideoPerformance => "videoPerformanceError",
    };
    let location = match (&diagnostic.location.path, diagnostic.location.line) {
        (Some(path), Some(line)) => Some(format!("{path}:{line}")),
        (Some(path), None) => Some(path.clone()),
        (None, Some(line)) => Some(format!("hilog:{line}")),
        (None, None) => None,
    };
    ApiToolDiagnostic {
        tool: api_tool_kind_from_hcode(tool),
        kind: kind.to_owned(),
        severity: diagnostic.severity.as_str().to_owned(),
        location,
        message: format!(
            "{}: {}。修复建议：{}",
            diagnostic.rule_id, diagnostic.title, diagnostic.repair.summary
        ),
    }
}
