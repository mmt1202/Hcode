use crate::error_code::invalid_request;
use codex_app_server_protocol::ClientResponsePayload;
use codex_app_server_protocol::HcodeModelCapability as ApiModelCapability;
use codex_app_server_protocol::HcodeProviderConfigValidateParams;
use codex_app_server_protocol::HcodeProviderConfigValidateResponse;
use codex_app_server_protocol::HcodeProviderDefaultsListParams;
use codex_app_server_protocol::HcodeProviderDefaultsListResponse;
use codex_app_server_protocol::HcodeProviderKind as ApiProviderKind;
use codex_app_server_protocol::HcodeProviderProfile as ApiProviderProfile;
use codex_app_server_protocol::HcodeProviderRecommendParams;
use codex_app_server_protocol::HcodeProviderRecommendResponse;
use codex_app_server_protocol::HcodeProviderRecommendation as ApiProviderRecommendation;
use codex_app_server_protocol::HcodeProviderTask as ApiProviderTask;
use codex_app_server_protocol::HcodeProviderValidationIssue as ApiProviderValidationIssue;
use codex_app_server_protocol::JSONRPCErrorError;
use codex_hcode_provider::HcodeModelCapability;
use codex_hcode_provider::HcodeProviderConfig;
use codex_hcode_provider::HcodeProviderKind;
use codex_hcode_provider::HcodeProviderProfile;
use codex_hcode_provider::HcodeProviderRecommendation;
use codex_hcode_provider::HcodeProviderRecommender;
use codex_hcode_provider::HcodeProviderTask;
use codex_hcode_provider::HcodeProviderValidationIssue;
use codex_hcode_provider::HcodeTaskStrategyConfig;
use codex_hcode_provider::built_in_provider_templates;
use codex_hcode_provider::parse_provider_config_toml;
use codex_hcode_provider::validate_provider_config;

#[derive(Clone, Default)]
pub(crate) struct HcodeProviderRequestProcessor;

impl HcodeProviderRequestProcessor {
    pub(crate) fn new() -> Self {
        Self
    }

    pub(crate) async fn defaults_list(
        &self,
        params: HcodeProviderDefaultsListParams,
    ) -> Result<Option<ClientResponsePayload>, JSONRPCErrorError> {
        let response = hcode_provider_defaults_list(params)?;
        Ok(Some(response.into()))
    }

    pub(crate) async fn config_validate(
        &self,
        params: HcodeProviderConfigValidateParams,
    ) -> Result<Option<ClientResponsePayload>, JSONRPCErrorError> {
        let response = hcode_provider_config_validate(params);
        Ok(Some(response.into()))
    }

    pub(crate) async fn recommend(
        &self,
        params: HcodeProviderRecommendParams,
    ) -> Result<Option<ClientResponsePayload>, JSONRPCErrorError> {
        let HcodeProviderRecommendParams { task, config_toml } = params;
        let task = hcode_task_from_api(task);
        let config = hcode_provider_config_from_optional_toml(config_toml)?;
        let report = HcodeProviderRecommender::recommend(task, &config);
        Ok(Some(
            HcodeProviderRecommendResponse {
                task: api_task_from_hcode(report.task),
                recommendations: report
                    .recommendations
                    .into_iter()
                    .map(api_recommendation_from_hcode)
                    .collect(),
            }
            .into(),
        ))
    }
}

fn hcode_provider_defaults_list(
    params: HcodeProviderDefaultsListParams,
) -> Result<HcodeProviderDefaultsListResponse, JSONRPCErrorError> {
    let HcodeProviderDefaultsListParams { cursor, limit } = params;
    let templates = built_in_provider_templates()
        .into_iter()
        .map(api_profile_from_hcode)
        .collect::<Vec<_>>();
    let total = templates.len();
    if total == 0 {
        return Ok(HcodeProviderDefaultsListResponse {
            data: Vec::new(),
            next_cursor: None,
        });
    }

    let effective_limit = limit.unwrap_or(total as u32).max(1) as usize;
    let effective_limit = effective_limit.min(total);
    let start = match cursor {
        Some(cursor) => cursor
            .parse::<usize>()
            .map_err(|_| invalid_request(format!("invalid cursor: {cursor}")))?,
        None => 0,
    };

    if start > total {
        return Err(invalid_request(format!(
            "cursor {start} exceeds total HCode provider defaults {total}"
        )));
    }

    let end = start.saturating_add(effective_limit).min(total);
    let data = templates[start..end].to_vec();
    let next_cursor = (end < total).then_some(end.to_string());
    Ok(HcodeProviderDefaultsListResponse { data, next_cursor })
}

fn hcode_provider_config_validate(
    params: HcodeProviderConfigValidateParams,
) -> HcodeProviderConfigValidateResponse {
    match parse_provider_config_toml(&params.config_toml) {
        Ok(config) => {
            let report = validate_provider_config(&config);
            HcodeProviderConfigValidateResponse {
                provider_count: report.provider_count,
                valid: report.is_valid(),
                issues: report
                    .issues
                    .into_iter()
                    .map(api_validation_issue_from_hcode)
                    .collect(),
            }
        }
        Err(err) => HcodeProviderConfigValidateResponse {
            provider_count: 0,
            valid: false,
            issues: vec![ApiProviderValidationIssue {
                provider_id: None,
                field: "configToml".to_owned(),
                message: format!("failed to parse HCode provider config TOML: {err}"),
            }],
        },
    }
}

fn hcode_provider_config_from_optional_toml(
    config_toml: Option<String>,
) -> Result<HcodeProviderConfig, JSONRPCErrorError> {
    match config_toml {
        Some(config_toml) => parse_provider_config_toml(&config_toml)
            .map_err(|err| invalid_request(format!("invalid HCode provider config TOML: {err}"))),
        None => Ok(HcodeProviderConfig {
            providers: built_in_provider_templates(),
            task_strategy: HcodeTaskStrategyConfig::default(),
        }),
    }
}

fn api_profile_from_hcode(profile: HcodeProviderProfile) -> ApiProviderProfile {
    ApiProviderProfile {
        id: profile.id,
        name: profile.name,
        kind: api_kind_from_hcode(profile.kind),
        base_url: profile.base_url,
        env_key: profile.env_key,
        secret_ref: profile.secret_ref,
        default_model: profile.default_model,
        priority: profile.priority,
        capabilities: profile
            .capabilities
            .into_iter()
            .map(api_capability_from_hcode)
            .collect(),
        usage_notes: profile.usage_notes,
    }
}

fn api_recommendation_from_hcode(
    recommendation: HcodeProviderRecommendation,
) -> ApiProviderRecommendation {
    ApiProviderRecommendation {
        provider_id: recommendation.provider_id,
        name: recommendation.name,
        kind: api_kind_from_hcode(recommendation.kind),
        default_model: recommendation.default_model,
        score: recommendation.score,
        reasons: recommendation.reasons,
    }
}

fn api_validation_issue_from_hcode(
    issue: HcodeProviderValidationIssue,
) -> ApiProviderValidationIssue {
    ApiProviderValidationIssue {
        provider_id: issue.provider_id,
        field: issue.field.to_owned(),
        message: issue.message,
    }
}

fn api_kind_from_hcode(kind: HcodeProviderKind) -> ApiProviderKind {
    match kind {
        HcodeProviderKind::OpenAiCompatible => ApiProviderKind::OpenAiCompatible,
        HcodeProviderKind::DeepSeek => ApiProviderKind::DeepSeek,
        HcodeProviderKind::Qwen => ApiProviderKind::Qwen,
        HcodeProviderKind::Local => ApiProviderKind::Local,
        HcodeProviderKind::EnterpriseGateway => ApiProviderKind::EnterpriseGateway,
    }
}

fn api_capability_from_hcode(capability: HcodeModelCapability) -> ApiModelCapability {
    match capability {
        HcodeModelCapability::Reasoning => ApiModelCapability::Reasoning,
        HcodeModelCapability::Code => ApiModelCapability::Code,
        HcodeModelCapability::LongContext => ApiModelCapability::LongContext,
        HcodeModelCapability::ToolCalling => ApiModelCapability::ToolCalling,
        HcodeModelCapability::Vision => ApiModelCapability::Vision,
        HcodeModelCapability::Design => ApiModelCapability::Design,
        HcodeModelCapability::LowCost => ApiModelCapability::LowCost,
        HcodeModelCapability::LocalExecution => ApiModelCapability::LocalExecution,
        HcodeModelCapability::EnterprisePolicy => ApiModelCapability::EnterprisePolicy,
    }
}

fn hcode_task_from_api(task: ApiProviderTask) -> HcodeProviderTask {
    match task {
        ApiProviderTask::SourceAnalysis => HcodeProviderTask::SourceAnalysis,
        ApiProviderTask::ArkTsFix => HcodeProviderTask::ArkTsFix,
        ApiProviderTask::Documentation => HcodeProviderTask::Documentation,
        ApiProviderTask::Migration => HcodeProviderTask::Migration,
        ApiProviderTask::LogDiagnosis => HcodeProviderTask::LogDiagnosis,
        ApiProviderTask::UiDesign => HcodeProviderTask::UiDesign,
    }
}

fn api_task_from_hcode(task: HcodeProviderTask) -> ApiProviderTask {
    match task {
        HcodeProviderTask::SourceAnalysis => ApiProviderTask::SourceAnalysis,
        HcodeProviderTask::ArkTsFix => ApiProviderTask::ArkTsFix,
        HcodeProviderTask::Documentation => ApiProviderTask::Documentation,
        HcodeProviderTask::Migration => ApiProviderTask::Migration,
        HcodeProviderTask::LogDiagnosis => ApiProviderTask::LogDiagnosis,
        HcodeProviderTask::UiDesign => ApiProviderTask::UiDesign,
    }
}
