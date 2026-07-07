use codex_model_provider_info::ModelProviderInfo;
use codex_model_provider_info::WireApi;
use serde::Deserialize;
use serde::Serialize;
use std::collections::HashSet;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum HcodeProviderKind {
    OpenAiCompatible,
    DeepSeek,
    Qwen,
    Local,
    EnterpriseGateway,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum HcodeModelCapability {
    Reasoning,
    Code,
    LongContext,
    ToolCalling,
    Vision,
    Design,
    LowCost,
    LocalExecution,
    EnterprisePolicy,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum HcodeProviderTask {
    SourceAnalysis,
    ArkTsFix,
    Documentation,
    Migration,
    LogDiagnosis,
    UiDesign,
}

#[derive(Debug, Clone, Default, PartialEq, Eq, Serialize, Deserialize)]
pub struct HcodeTaskStrategyConfig {
    #[serde(default)]
    pub source_analysis: Vec<String>,
    #[serde(default)]
    pub arkts_fix: Vec<String>,
    #[serde(default)]
    pub documentation: Vec<String>,
    #[serde(default)]
    pub migration: Vec<String>,
    #[serde(default)]
    pub log_diagnosis: Vec<String>,
    #[serde(default)]
    pub ui_design: Vec<String>,
}

#[derive(Debug, Clone, Default, PartialEq, Eq, Serialize, Deserialize)]
pub struct HcodeProviderConfig {
    #[serde(default)]
    pub providers: Vec<HcodeProviderProfile>,
    #[serde(default)]
    pub task_strategy: HcodeTaskStrategyConfig,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct HcodeProviderProfile {
    pub id: String,
    pub name: String,
    pub kind: HcodeProviderKind,
    pub base_url: Option<String>,
    pub env_key: Option<String>,
    pub secret_ref: Option<String>,
    pub default_model: Option<String>,
    pub priority: Option<u32>,
    #[serde(default)]
    pub capabilities: Vec<HcodeModelCapability>,
    #[serde(default)]
    pub usage_notes: Vec<String>,
    #[serde(default)]
    pub api_key: Option<String>,
    #[serde(default)]
    pub bearer_token: Option<String>,
    #[serde(default)]
    pub experimental_bearer_token: Option<String>,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct HcodeProviderCatalog {
    pub providers: Vec<HcodeProviderProfile>,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct HcodeProviderValidationIssue {
    pub provider_id: Option<String>,
    pub field: &'static str,
    pub message: String,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct HcodeProviderValidationReport {
    pub provider_count: usize,
    pub issues: Vec<HcodeProviderValidationIssue>,
}

impl HcodeTaskStrategyConfig {
    pub fn provider_ids_for_task(&self, task: HcodeProviderTask) -> &[String] {
        match task {
            HcodeProviderTask::SourceAnalysis => &self.source_analysis,
            HcodeProviderTask::ArkTsFix => &self.arkts_fix,
            HcodeProviderTask::Documentation => &self.documentation,
            HcodeProviderTask::Migration => &self.migration,
            HcodeProviderTask::LogDiagnosis => &self.log_diagnosis,
            HcodeProviderTask::UiDesign => &self.ui_design,
        }
    }
}

impl HcodeProviderProfile {
    pub fn to_codex_model_provider_info(&self) -> Result<ModelProviderInfo, String> {
        let issues = validate_provider_profile(self);
        if let Some(issue) = issues.first() {
            return Err(issue.message.clone());
        }
        if self.secret_ref.is_some()
            && self.env_key.is_none()
            && self.kind != HcodeProviderKind::Local
        {
            return Err(
                "secret_ref 需要先通过 HCode secrets 层解析为 env_key 后再转换到 Codex provider"
                    .to_owned(),
            );
        }

        Ok(ModelProviderInfo {
            name: self.name.clone(),
            base_url: self.base_url.clone(),
            env_key: self.env_key.clone(),
            env_key_instructions: None,
            experimental_bearer_token: None,
            auth: None,
            aws: None,
            wire_api: WireApi::Responses,
            query_params: None,
            http_headers: None,
            env_http_headers: None,
            request_max_retries: None,
            stream_max_retries: None,
            stream_idle_timeout_ms: None,
            websocket_connect_timeout_ms: None,
            requires_openai_auth: false,
            supports_websockets: false,
        })
    }
}

impl HcodeProviderValidationReport {
    pub fn is_valid(&self) -> bool {
        self.issues.is_empty()
    }
}

pub fn parse_provider_config_toml(raw: &str) -> Result<HcodeProviderConfig, toml::de::Error> {
    toml::from_str(raw)
}

pub fn validate_provider_config(config: &HcodeProviderConfig) -> HcodeProviderValidationReport {
    let mut issues = Vec::new();
    let mut seen_ids = HashSet::new();

    for provider in &config.providers {
        if !provider.id.trim().is_empty() && !seen_ids.insert(provider.id.clone()) {
            issues.push(issue(
                Some(provider.id.clone()),
                "id",
                "供应商 id 重复，任务策略无法稳定引用该供应商",
            ));
        }
        issues.extend(validate_provider_profile(provider));
    }

    HcodeProviderValidationReport {
        provider_count: config.providers.len(),
        issues,
    }
}

pub fn provider_kind_label(kind: HcodeProviderKind) -> &'static str {
    match kind {
        HcodeProviderKind::OpenAiCompatible => "OpenAI 兼容",
        HcodeProviderKind::DeepSeek => "DeepSeek",
        HcodeProviderKind::Qwen => "Qwen",
        HcodeProviderKind::Local => "本地模型",
        HcodeProviderKind::EnterpriseGateway => "企业网关",
    }
}

pub fn capability_label(capability: HcodeModelCapability) -> &'static str {
    match capability {
        HcodeModelCapability::Reasoning => "推理",
        HcodeModelCapability::Code => "代码",
        HcodeModelCapability::LongContext => "长上下文",
        HcodeModelCapability::ToolCalling => "工具调用",
        HcodeModelCapability::Vision => "视觉",
        HcodeModelCapability::Design => "设计",
        HcodeModelCapability::LowCost => "低成本",
        HcodeModelCapability::LocalExecution => "本地执行",
        HcodeModelCapability::EnterprisePolicy => "企业策略",
    }
}

pub fn task_label(task: HcodeProviderTask) -> &'static str {
    match task {
        HcodeProviderTask::SourceAnalysis => "源码分析",
        HcodeProviderTask::ArkTsFix => "ArkTS 修复",
        HcodeProviderTask::Documentation => "文档整理",
        HcodeProviderTask::Migration => "迁移复刻",
        HcodeProviderTask::LogDiagnosis => "日志诊断",
        HcodeProviderTask::UiDesign => "UI 设计",
    }
}

fn validate_provider_profile(provider: &HcodeProviderProfile) -> Vec<HcodeProviderValidationIssue> {
    let mut issues = Vec::new();
    let provider_id = provider_id(provider);

    if provider.id.trim().is_empty() {
        issues.push(issue(provider_id.clone(), "id", "供应商 id 不能为空"));
    } else if !is_provider_id(&provider.id) {
        issues.push(issue(
            provider_id.clone(),
            "id",
            "供应商 id 只能包含字母、数字、点、下划线和短横线",
        ));
    }

    if provider.name.trim().is_empty() {
        issues.push(issue(provider_id.clone(), "name", "供应商名称不能为空"));
    }

    if let Some(base_url) = &provider.base_url
        && base_url.trim().is_empty()
    {
        issues.push(issue(
            provider_id.clone(),
            "base_url",
            "base_url 不能是空字符串",
        ));
    }

    if provider.kind != HcodeProviderKind::Local
        && provider
            .base_url
            .as_ref()
            .is_none_or(|base_url| base_url.trim().is_empty())
    {
        issues.push(issue(
            provider_id.clone(),
            "base_url",
            "非本地模型供应商必须显式配置 OpenAI 兼容 base_url",
        ));
    }

    if let Some(env_key) = &provider.env_key {
        if !is_env_var_name(env_key) {
            issues.push(issue(
                provider_id.clone(),
                "env_key",
                "env_key 必须是环境变量名，不能填写真实密钥值",
            ));
        }
        if looks_like_secret(env_key) {
            issues.push(issue(
                provider_id.clone(),
                "env_key",
                "env_key 看起来像真实密钥，请改为环境变量名或 secret_ref",
            ));
        }
    }

    if let Some(secret_ref) = &provider.secret_ref
        && secret_ref.trim().is_empty()
    {
        issues.push(issue(
            provider_id.clone(),
            "secret_ref",
            "secret_ref 不能是空字符串",
        ));
    }

    if provider.kind != HcodeProviderKind::Local && !has_credential_reference(provider) {
        issues.push(issue(
            provider_id.clone(),
            "env_key",
            "非本地模型供应商必须通过 env_key 或 secret_ref 引用用户密钥",
        ));
    }

    reject_inline_secret(
        &mut issues,
        provider_id.clone(),
        "api_key",
        &provider.api_key,
    );
    reject_inline_secret(
        &mut issues,
        provider_id.clone(),
        "bearer_token",
        &provider.bearer_token,
    );
    reject_inline_secret(
        &mut issues,
        provider_id,
        "experimental_bearer_token",
        &provider.experimental_bearer_token,
    );

    issues
}

fn has_credential_reference(provider: &HcodeProviderProfile) -> bool {
    provider
        .env_key
        .as_ref()
        .is_some_and(|env_key| !env_key.trim().is_empty())
        || provider
            .secret_ref
            .as_ref()
            .is_some_and(|secret_ref| !secret_ref.trim().is_empty())
}

fn reject_inline_secret(
    issues: &mut Vec<HcodeProviderValidationIssue>,
    provider_id: Option<String>,
    field: &'static str,
    value: &Option<String>,
) {
    if value.as_ref().is_some_and(|value| !value.trim().is_empty()) {
        issues.push(issue(
            provider_id,
            field,
            "HCode provider 配置禁止保存明文密钥，请改用 env_key 或 secret_ref",
        ));
    }
}

fn issue(
    provider_id: Option<String>,
    field: &'static str,
    message: &str,
) -> HcodeProviderValidationIssue {
    HcodeProviderValidationIssue {
        provider_id,
        field,
        message: message.to_owned(),
    }
}

fn provider_id(provider: &HcodeProviderProfile) -> Option<String> {
    if provider.id.trim().is_empty() {
        None
    } else {
        Some(provider.id.clone())
    }
}

fn is_provider_id(value: &str) -> bool {
    value
        .chars()
        .all(|ch| ch.is_ascii_alphanumeric() || matches!(ch, '.' | '_' | '-'))
}

fn is_env_var_name(value: &str) -> bool {
    let mut chars = value.chars();
    let Some(first) = chars.next() else {
        return false;
    };
    (first.is_ascii_alphabetic() || first == '_')
        && chars.all(|ch| ch.is_ascii_alphanumeric() || ch == '_')
}

fn looks_like_secret(value: &str) -> bool {
    let trimmed = value.trim();
    let lower = trimmed.to_ascii_lowercase();
    lower.starts_with("bearer ") || lower.contains("sk-") || lower.starts_with("ak-")
}
