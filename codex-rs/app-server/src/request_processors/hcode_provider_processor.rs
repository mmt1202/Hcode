use std::path::Path;
use std::path::PathBuf;

use crate::error_code::internal_error;
use crate::error_code::invalid_request;
use codex_app_server_protocol::ClientResponsePayload;
use codex_app_server_protocol::HcodeModelCapability as ApiModelCapability;
use codex_app_server_protocol::HcodeProviderAccessMethod as ApiProviderAccessMethod;
use codex_app_server_protocol::HcodeProviderCategory as ApiProviderCategory;
use codex_app_server_protocol::HcodeProviderConfigReadParams;
use codex_app_server_protocol::HcodeProviderConfigReadResponse;
use codex_app_server_protocol::HcodeProviderConfigValidateParams;
use codex_app_server_protocol::HcodeProviderConfigValidateResponse;
use codex_app_server_protocol::HcodeProviderConfigWriteParams;
use codex_app_server_protocol::HcodeProviderConfigWriteResponse;
use codex_app_server_protocol::HcodeProviderDefaultsListParams;
use codex_app_server_protocol::HcodeProviderDefaultsListResponse;
use codex_app_server_protocol::HcodeProviderKind as ApiProviderKind;
use codex_app_server_protocol::HcodeProviderModelProfile as ApiProviderModelProfile;
use codex_app_server_protocol::HcodeProviderProfile as ApiProviderProfile;
use codex_app_server_protocol::HcodeProviderRecommendParams;
use codex_app_server_protocol::HcodeProviderRecommendResponse;
use codex_app_server_protocol::HcodeProviderRecommendation as ApiProviderRecommendation;
use codex_app_server_protocol::HcodeProviderTask as ApiProviderTask;
use codex_app_server_protocol::HcodeProviderValidationIssue as ApiProviderValidationIssue;
use codex_app_server_protocol::JSONRPCErrorError;
use codex_hcode_provider::HcodeModelCapability;
use codex_hcode_provider::HcodeProviderAccessMethod;
use codex_hcode_provider::HcodeProviderCategory;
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

const HCODE_PROVIDER_CONFIG_RELATIVE_PATH: &[&str] = &["hcode", "providers.toml"];

#[derive(Clone)]
pub(crate) struct HcodeProviderRequestProcessor {
    config_path: PathBuf,
}

impl HcodeProviderRequestProcessor {
    pub(crate) fn new(codex_home: PathBuf) -> Self {
        let mut config_path = codex_home;
        for segment in HCODE_PROVIDER_CONFIG_RELATIVE_PATH {
            config_path.push(segment);
        }
        Self { config_path }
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

    pub(crate) async fn config_read(
        &self,
        _params: HcodeProviderConfigReadParams,
    ) -> Result<Option<ClientResponsePayload>, JSONRPCErrorError> {
        let response = hcode_provider_config_read(&self.config_path).await?;
        Ok(Some(response.into()))
    }

    pub(crate) async fn config_write(
        &self,
        params: HcodeProviderConfigWriteParams,
    ) -> Result<Option<ClientResponsePayload>, JSONRPCErrorError> {
        let response = hcode_provider_config_write(&self.config_path, params).await?;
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
    validate_hcode_provider_config_toml(&params.config_toml).into_validate_response()
}

async fn hcode_provider_config_read(
    config_path: &Path,
) -> Result<HcodeProviderConfigReadResponse, JSONRPCErrorError> {
    let config_toml = match tokio::fs::read_to_string(config_path).await {
        Ok(config_toml) => config_toml,
        Err(err) if err.kind() == std::io::ErrorKind::NotFound => {
            return Ok(HcodeProviderConfigReadResponse {
                exists: false,
                config_toml: String::new(),
                provider_count: 0,
                valid: true,
                issues: Vec::new(),
            });
        }
        Err(err) => {
            return Err(internal_error(format!(
                "failed to read HCode provider config: {err}"
            )));
        }
    };

    let validation = validate_hcode_provider_config_toml(&config_toml);
    let valid = validation.valid;
    Ok(HcodeProviderConfigReadResponse {
        exists: true,
        config_toml: if valid { config_toml } else { String::new() },
        provider_count: validation.provider_count,
        valid,
        issues: validation.issues,
    })
}

async fn hcode_provider_config_write(
    config_path: &Path,
    params: HcodeProviderConfigWriteParams,
) -> Result<HcodeProviderConfigWriteResponse, JSONRPCErrorError> {
    let validation = validate_hcode_provider_config_toml(&params.config_toml);
    let response = validation.into_write_response();
    if !response.valid {
        return Ok(response);
    }

    let parent = config_path
        .parent()
        .ok_or_else(|| internal_error("HCode provider config path has no parent directory"))?;
    tokio::fs::create_dir_all(parent).await.map_err(|err| {
        internal_error(format!(
            "failed to create HCode provider config directory: {err}"
        ))
    })?;
    tokio::fs::write(config_path, params.config_toml)
        .await
        .map_err(|err| internal_error(format!("failed to write HCode provider config: {err}")))?;

    Ok(response)
}

struct HcodeProviderConfigValidation {
    provider_count: usize,
    valid: bool,
    issues: Vec<ApiProviderValidationIssue>,
}

impl HcodeProviderConfigValidation {
    fn into_validate_response(self) -> HcodeProviderConfigValidateResponse {
        HcodeProviderConfigValidateResponse {
            provider_count: self.provider_count,
            valid: self.valid,
            issues: self.issues,
        }
    }

    fn into_write_response(self) -> HcodeProviderConfigWriteResponse {
        HcodeProviderConfigWriteResponse {
            provider_count: self.provider_count,
            valid: self.valid,
            issues: self.issues,
        }
    }
}

fn validate_hcode_provider_config_toml(config_toml: &str) -> HcodeProviderConfigValidation {
    match parse_provider_config_toml(config_toml) {
        Ok(config) => {
            let report = validate_provider_config(&config);
            HcodeProviderConfigValidation {
                provider_count: report.provider_count,
                valid: report.is_valid(),
                issues: report
                    .issues
                    .into_iter()
                    .map(api_validation_issue_from_hcode)
                    .collect(),
            }
        }
        Err(err) => HcodeProviderConfigValidation {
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
        category: profile.category.map(api_category_from_hcode),
        access_method: profile.access_method.map(api_access_method_from_hcode),
        base_url: profile.base_url,
        env_key: profile.env_key,
        secret_ref: profile.secret_ref,
        default_model: profile.default_model,
        default_context_window: profile.default_context_window,
        context_quota: profile.context_quota,
        user_agent: profile.user_agent,
        priority: profile.priority,
        models: profile
            .models
            .into_iter()
            .map(api_model_profile_from_hcode)
            .collect(),
        capabilities: profile
            .capabilities
            .into_iter()
            .map(api_capability_from_hcode)
            .collect(),
        usage_notes: profile.usage_notes,
    }
}

fn api_model_profile_from_hcode(
    model: codex_hcode_provider::HcodeProviderModelProfile,
) -> ApiProviderModelProfile {
    ApiProviderModelProfile {
        id: model.id,
        name: model.name,
        context_window: model.context_window,
        context_quota: model.context_quota,
        capabilities: model
            .capabilities
            .into_iter()
            .map(api_capability_from_hcode)
            .collect(),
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
        HcodeProviderKind::ZhipuGlm => ApiProviderKind::ZhipuGlm,
        HcodeProviderKind::MoonshotKimi => ApiProviderKind::MoonshotKimi,
        HcodeProviderKind::StepFun => ApiProviderKind::StepFun,
        HcodeProviderKind::MiniMax => ApiProviderKind::MiniMax,
        HcodeProviderKind::VolcengineArk => ApiProviderKind::VolcengineArk,
        HcodeProviderKind::BaiduQianfan => ApiProviderKind::BaiduQianfan,
        HcodeProviderKind::XiaomiMimo => ApiProviderKind::XiaomiMimo,
        HcodeProviderKind::ModelScope => ApiProviderKind::ModelScope,
        HcodeProviderKind::AggregatorRelay => ApiProviderKind::AggregatorRelay,
        HcodeProviderKind::AzureOpenAi => ApiProviderKind::AzureOpenAi,
        HcodeProviderKind::Local => ApiProviderKind::Local,
        HcodeProviderKind::EnterpriseGateway => ApiProviderKind::EnterpriseGateway,
    }
}

fn api_category_from_hcode(category: HcodeProviderCategory) -> ApiProviderCategory {
    match category {
        HcodeProviderCategory::Official => ApiProviderCategory::Official,
        HcodeProviderCategory::ChinaOfficial => ApiProviderCategory::ChinaOfficial,
        HcodeProviderCategory::AggregatorRelay => ApiProviderCategory::AggregatorRelay,
        HcodeProviderCategory::ThirdParty => ApiProviderCategory::ThirdParty,
        HcodeProviderCategory::Local => ApiProviderCategory::Local,
        HcodeProviderCategory::Enterprise => ApiProviderCategory::Enterprise,
    }
}

fn api_access_method_from_hcode(
    access_method: HcodeProviderAccessMethod,
) -> ApiProviderAccessMethod {
    match access_method {
        HcodeProviderAccessMethod::OfficialApi => ApiProviderAccessMethod::OfficialApi,
        HcodeProviderAccessMethod::OpenAiCompatible => ApiProviderAccessMethod::OpenAiCompatible,
        HcodeProviderAccessMethod::RelayGateway => ApiProviderAccessMethod::RelayGateway,
        HcodeProviderAccessMethod::AzureOpenAi => ApiProviderAccessMethod::AzureOpenAi,
        HcodeProviderAccessMethod::LocalOpenAiCompatible => {
            ApiProviderAccessMethod::LocalOpenAiCompatible
        }
        HcodeProviderAccessMethod::EnterpriseGateway => ApiProviderAccessMethod::EnterpriseGateway,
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
