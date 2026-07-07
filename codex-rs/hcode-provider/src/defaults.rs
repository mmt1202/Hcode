use crate::HcodeModelCapability;
use crate::HcodeProviderCatalog;
use crate::HcodeProviderKind;
use crate::HcodeProviderProfile;

pub fn built_in_provider_catalog() -> HcodeProviderCatalog {
    HcodeProviderCatalog {
        providers: built_in_provider_templates(),
    }
}

pub fn built_in_provider_templates() -> Vec<HcodeProviderProfile> {
    vec![
        profile(ProviderTemplate {
            id: "openai-compatible",
            name: "OpenAI 兼容供应商",
            kind: HcodeProviderKind::OpenAiCompatible,
            base_url: None,
            env_key: Some("OPENAI_API_KEY"),
            capabilities: &[
                HcodeModelCapability::Reasoning,
                HcodeModelCapability::Code,
                HcodeModelCapability::LongContext,
                HcodeModelCapability::ToolCalling,
                HcodeModelCapability::Vision,
            ],
            priority: 10,
            usage_notes: &["填写供应商的 OpenAI-compatible base_url 和模型名"],
        }),
        profile(ProviderTemplate {
            id: "deepseek",
            name: "DeepSeek",
            kind: HcodeProviderKind::DeepSeek,
            base_url: None,
            env_key: Some("DEEPSEEK_API_KEY"),
            capabilities: &[
                HcodeModelCapability::Reasoning,
                HcodeModelCapability::Code,
                HcodeModelCapability::LongContext,
                HcodeModelCapability::LowCost,
            ],
            priority: 20,
            usage_notes: &["适合代码修复、日志诊断和迁移规划中的推理任务"],
        }),
        profile(ProviderTemplate {
            id: "qwen",
            name: "Qwen",
            kind: HcodeProviderKind::Qwen,
            base_url: None,
            env_key: Some("QWEN_API_KEY"),
            capabilities: &[
                HcodeModelCapability::Code,
                HcodeModelCapability::LongContext,
                HcodeModelCapability::Vision,
                HcodeModelCapability::LowCost,
            ],
            priority: 30,
            usage_notes: &["适合中文文档、长上下文整理和视觉/多模态相关任务"],
        }),
        profile(ProviderTemplate {
            id: "local-openai-compatible",
            name: "本地 OpenAI 兼容模型",
            kind: HcodeProviderKind::Local,
            base_url: Some("http://localhost:11434/v1"),
            env_key: None,
            capabilities: &[
                HcodeModelCapability::Code,
                HcodeModelCapability::LowCost,
                HcodeModelCapability::LocalExecution,
            ],
            priority: 40,
            usage_notes: &["适合离线、低成本或隐私敏感任务，能力取决于本地模型"],
        }),
        profile(ProviderTemplate {
            id: "enterprise-gateway",
            name: "企业模型网关",
            kind: HcodeProviderKind::EnterpriseGateway,
            base_url: None,
            env_key: Some("HCODE_ENTERPRISE_MODEL_KEY"),
            capabilities: &[
                HcodeModelCapability::Reasoning,
                HcodeModelCapability::Code,
                HcodeModelCapability::LongContext,
                HcodeModelCapability::ToolCalling,
                HcodeModelCapability::EnterprisePolicy,
            ],
            priority: 50,
            usage_notes: &["适合团队统一鉴权、审计、限流和私有模型路由"],
        }),
    ]
}

struct ProviderTemplate<'a> {
    id: &'a str,
    name: &'a str,
    kind: HcodeProviderKind,
    base_url: Option<&'a str>,
    env_key: Option<&'a str>,
    capabilities: &'a [HcodeModelCapability],
    priority: u32,
    usage_notes: &'a [&'a str],
}

fn profile(template: ProviderTemplate<'_>) -> HcodeProviderProfile {
    HcodeProviderProfile {
        id: template.id.to_owned(),
        name: template.name.to_owned(),
        kind: template.kind,
        base_url: template.base_url.map(str::to_owned),
        env_key: template.env_key.map(str::to_owned),
        secret_ref: None,
        default_model: None,
        priority: Some(template.priority),
        capabilities: template.capabilities.to_vec(),
        usage_notes: template
            .usage_notes
            .iter()
            .map(|note| (*note).to_owned())
            .collect(),
        api_key: None,
        bearer_token: None,
        experimental_bearer_token: None,
    }
}
