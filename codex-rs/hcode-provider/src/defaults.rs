use crate::HcodeModelCapability;
use crate::HcodeProviderAccessMethod;
use crate::HcodeProviderCatalog;
use crate::HcodeProviderCategory;
use crate::HcodeProviderKind;
use crate::HcodeProviderModelProfile;
use crate::HcodeProviderProfile;

const DEFAULT_RELAY_CONTEXT_WINDOW: u32 = 1_000_000;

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
            category: HcodeProviderCategory::Official,
            access_method: HcodeProviderAccessMethod::OpenAiCompatible,
            base_url: Some("https://api.openai.com/v1"),
            env_key: Some("OPENAI_API_KEY"),
            default_model: Some("gpt-5"),
            models: &[model("gpt-5", "GPT-5", 400_000)],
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
            category: HcodeProviderCategory::ChinaOfficial,
            access_method: HcodeProviderAccessMethod::OfficialApi,
            base_url: Some("https://api.deepseek.com/v1"),
            env_key: Some("HCODE_DEEPSEEK_API_KEY"),
            default_model: Some("deepseek-chat"),
            models: &[
                model("deepseek-chat", "DeepSeek Chat", 128_000),
                model("deepseek-reasoner", "DeepSeek Reasoner", 128_000),
            ],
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
            category: HcodeProviderCategory::ChinaOfficial,
            access_method: HcodeProviderAccessMethod::OfficialApi,
            base_url: Some("https://dashscope.aliyuncs.com/compatible-mode/v1"),
            env_key: Some("HCODE_QWEN_API_KEY"),
            default_model: Some("qwen-coder-plus"),
            models: &[
                model("qwen-coder-plus", "Qwen Coder Plus", 128_000),
                model("qwen-plus", "Qwen Plus", 128_000),
            ],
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
            id: "qwen-bailian",
            name: "阿里云百炼 Qwen",
            kind: HcodeProviderKind::Qwen,
            category: HcodeProviderCategory::ChinaOfficial,
            access_method: HcodeProviderAccessMethod::OfficialApi,
            base_url: Some("https://dashscope.aliyuncs.com/compatible-mode/v1"),
            env_key: Some("HCODE_BAILIAN_API_KEY"),
            default_model: Some("qwen-coder-plus"),
            models: &[
                model("qwen-coder-plus", "Qwen Coder Plus", 128_000),
                model("qwen3-coder-plus", "Qwen3 Coder Plus", 256_000),
            ],
            capabilities: &[
                HcodeModelCapability::Code,
                HcodeModelCapability::LongContext,
                HcodeModelCapability::ToolCalling,
            ],
            priority: 31,
            usage_notes: &["百炼 OpenAI 兼容接入，适合 Qwen Coder 系列"],
        }),
        china_official(
            "zhipu-glm",
            "智谱 GLM",
            HcodeProviderKind::ZhipuGlm,
            "https://open.bigmodel.cn/api/paas/v4",
            "HCODE_ZHIPU_API_KEY",
            "glm-4.5",
            "GLM-4.5",
            128_000,
        ),
        china_official(
            "moonshot-kimi",
            "Kimi / Moonshot",
            HcodeProviderKind::MoonshotKimi,
            "https://api.moonshot.cn/v1",
            "HCODE_KIMI_API_KEY",
            "kimi-k2-0711-preview",
            "Kimi K2",
            128_000,
        ),
        china_official(
            "stepfun",
            "阶跃星辰 StepFun",
            HcodeProviderKind::StepFun,
            "https://api.stepfun.com/v1",
            "HCODE_STEPFUN_API_KEY",
            "step-2-16k",
            "Step 2",
            64_000,
        ),
        china_official(
            "minimax",
            "MiniMax",
            HcodeProviderKind::MiniMax,
            "https://api.minimax.chat/v1",
            "HCODE_MINIMAX_API_KEY",
            "MiniMax-Text-01",
            "MiniMax Text",
            1_000_000,
        ),
        china_official(
            "volcengine-ark",
            "火山引擎 Ark",
            HcodeProviderKind::VolcengineArk,
            "https://ark.cn-beijing.volces.com/api/v3",
            "HCODE_ARK_API_KEY",
            "doubao-seed-1-6",
            "Doubao Seed",
            256_000,
        ),
        china_official(
            "baidu-qianfan",
            "百度千帆",
            HcodeProviderKind::BaiduQianfan,
            "https://qianfan.baidubce.com/v2",
            "HCODE_QIANFAN_API_KEY",
            "ernie-4.5-turbo-vl",
            "ERNIE 4.5",
            128_000,
        ),
        china_official(
            "xiaomi-mimo",
            "小米 MiMo",
            HcodeProviderKind::XiaomiMimo,
            "https://api.mimo.xiaomi.com/v1",
            "HCODE_MIMO_API_KEY",
            "mimo-v1",
            "MiMo",
            128_000,
        ),
        profile(ProviderTemplate {
            id: "modelscope",
            name: "ModelScope 魔搭",
            kind: HcodeProviderKind::ModelScope,
            category: HcodeProviderCategory::ChinaOfficial,
            access_method: HcodeProviderAccessMethod::OpenAiCompatible,
            base_url: Some("https://api-inference.modelscope.cn/v1"),
            env_key: Some("HCODE_MODELSCOPE_API_KEY"),
            default_model: Some("Qwen/Qwen3-Coder-480B-A35B-Instruct"),
            models: &[model(
                "Qwen/Qwen3-Coder-480B-A35B-Instruct",
                "Qwen3 Coder 480B",
                256_000,
            )],
            capabilities: &[
                HcodeModelCapability::Reasoning,
                HcodeModelCapability::Code,
                HcodeModelCapability::LongContext,
                HcodeModelCapability::ToolCalling,
            ],
            priority: 38,
            usage_notes: &["适合接入魔搭上的开源代码模型"],
        }),
        relay("siliconflow", "SiliconFlow", "https://api.siliconflow.cn/v1", "HCODE_SILICONFLOW_API_KEY", "Qwen/Qwen3-Coder-480B-A35B-Instruct"),
        relay("openrouter", "OpenRouter", "https://openrouter.ai/api/v1", "HCODE_OPENROUTER_API_KEY", "anthropic/claude-sonnet-4"),
        relay("runapi", "RunAPI", "https://api.runapi.com/v1", "HCODE_RUNAPI_API_KEY", "qwen/qwen3-coder"),
        relay("apikey-fun", "APIKEY.FUN", "https://api.apikey.fun/v1", "HCODE_APIKEY_FUN_API_KEY", "qwen/qwen3-coder"),
        relay("novita", "Novita AI", "https://api.novita.ai/v3/openai", "HCODE_NOVITA_API_KEY", "qwen/qwen3-coder"),
        relay("jojo-code", "JOJO Code", "https://api.jojo-code.com/v1", "HCODE_JOJO_CODE_API_KEY", "hcode-coder-1m"),
        relay("custom-relay", "自定义中转 / 聚合网关", "https://relay.example.com/v1", "HCODE_RELAY_API_KEY", "hcode-coder-1m"),
        profile(ProviderTemplate {
            id: "azure-openai",
            name: "Azure OpenAI",
            kind: HcodeProviderKind::AzureOpenAi,
            category: HcodeProviderCategory::ThirdParty,
            access_method: HcodeProviderAccessMethod::AzureOpenAi,
            base_url: Some("https://{resource}.openai.azure.com/openai/v1"),
            env_key: Some("HCODE_AZURE_OPENAI_API_KEY"),
            default_model: Some("gpt-5"),
            models: &[model("gpt-5", "GPT-5 Deployment", 400_000)],
            capabilities: &[
                HcodeModelCapability::Reasoning,
                HcodeModelCapability::Code,
                HcodeModelCapability::LongContext,
                HcodeModelCapability::ToolCalling,
                HcodeModelCapability::EnterprisePolicy,
            ],
            priority: 80,
            usage_notes: &["填写 Azure OpenAI resource/deployment 对应的兼容地址"],
        }),
        profile(ProviderTemplate {
            id: "local-openai-compatible",
            name: "本地 OpenAI 兼容模型",
            kind: HcodeProviderKind::Local,
            category: HcodeProviderCategory::Local,
            access_method: HcodeProviderAccessMethod::LocalOpenAiCompatible,
            base_url: Some("http://localhost:11434/v1"),
            env_key: None,
            default_model: Some("qwen2.5-coder"),
            models: &[model("qwen2.5-coder", "Qwen2.5 Coder", 128_000)],
            capabilities: &[
                HcodeModelCapability::Code,
                HcodeModelCapability::LowCost,
                HcodeModelCapability::LocalExecution,
            ],
            priority: 90,
            usage_notes: &["适合离线、低成本或隐私敏感任务，能力取决于本地模型"],
        }),
        profile(ProviderTemplate {
            id: "enterprise-gateway",
            name: "企业模型网关",
            kind: HcodeProviderKind::EnterpriseGateway,
            category: HcodeProviderCategory::Enterprise,
            access_method: HcodeProviderAccessMethod::EnterpriseGateway,
            base_url: Some("https://models.example.com/v1"),
            env_key: Some("HCODE_ENTERPRISE_MODEL_KEY"),
            default_model: Some("hcode-enterprise-coder"),
            models: &[model("hcode-enterprise-coder", "HCode Enterprise Coder", 1_000_000)],
            capabilities: &[
                HcodeModelCapability::Reasoning,
                HcodeModelCapability::Code,
                HcodeModelCapability::LongContext,
                HcodeModelCapability::ToolCalling,
                HcodeModelCapability::EnterprisePolicy,
            ],
            priority: 100,
            usage_notes: &["适合团队统一鉴权、审计、限流和私有模型路由"],
        }),
    ]
}

struct ProviderTemplate<'a> {
    id: &'a str,
    name: &'a str,
    kind: HcodeProviderKind,
    category: HcodeProviderCategory,
    access_method: HcodeProviderAccessMethod,
    base_url: Option<&'a str>,
    env_key: Option<&'a str>,
    default_model: Option<&'a str>,
    models: &'a [ModelTemplate<'a>],
    capabilities: &'a [HcodeModelCapability],
    priority: u32,
    usage_notes: &'a [&'a str],
}

#[derive(Clone, Copy)]
struct ModelTemplate<'a> {
    id: &'a str,
    name: &'a str,
    context_window: u32,
}

fn china_official(
    id: &'static str,
    name: &'static str,
    kind: HcodeProviderKind,
    base_url: &'static str,
    env_key: &'static str,
    default_model: &'static str,
    model_name: &'static str,
    context_window: u32,
) -> HcodeProviderProfile {
    profile(ProviderTemplate {
        id,
        name,
        kind,
        category: HcodeProviderCategory::ChinaOfficial,
        access_method: HcodeProviderAccessMethod::OfficialApi,
        base_url: Some(base_url),
        env_key: Some(env_key),
        default_model: Some(default_model),
        models: &[model(default_model, model_name, context_window)],
        capabilities: &[
            HcodeModelCapability::Reasoning,
            HcodeModelCapability::Code,
            HcodeModelCapability::LongContext,
            HcodeModelCapability::ToolCalling,
        ],
        priority: 35,
        usage_notes: &["国内官方 API，适合 HCode 直接使用 API Key 接入"],
    })
}

fn relay(
    id: &'static str,
    name: &'static str,
    base_url: &'static str,
    env_key: &'static str,
    default_model: &'static str,
) -> HcodeProviderProfile {
    profile(ProviderTemplate {
        id,
        name,
        kind: HcodeProviderKind::AggregatorRelay,
        category: HcodeProviderCategory::AggregatorRelay,
        access_method: HcodeProviderAccessMethod::RelayGateway,
        base_url: Some(base_url),
        env_key: Some(env_key),
        default_model: Some(default_model),
        models: &[
            model(default_model, default_model, DEFAULT_RELAY_CONTEXT_WINDOW),
            model("custom-model-id", "自定义模型 ID", DEFAULT_RELAY_CONTEXT_WINDOW),
        ],
        capabilities: &[
            HcodeModelCapability::Reasoning,
            HcodeModelCapability::Code,
            HcodeModelCapability::LongContext,
            HcodeModelCapability::ToolCalling,
        ],
        priority: 60,
        usage_notes: &["中转/聚合服务：填写 baseUrl、API Key、模型 ID，可配置多个模型和上下文额度"],
    })
}

const fn model<'a>(id: &'a str, name: &'a str, context_window: u32) -> ModelTemplate<'a> {
    ModelTemplate {
        id,
        name,
        context_window,
    }
}

fn profile(template: ProviderTemplate<'_>) -> HcodeProviderProfile {
    let models = template
        .models
        .iter()
        .map(|model| HcodeProviderModelProfile {
            id: model.id.to_owned(),
            name: Some(model.name.to_owned()),
            context_window: Some(model.context_window),
            context_quota: Some(model.context_window),
            capabilities: Vec::new(),
        })
        .collect::<Vec<_>>();
    let models = if models.is_empty() && let Some(default_model) = template.default_model {
        vec![HcodeProviderModelProfile {
            id: default_model.to_owned(),
            name: Some(default_model.to_owned()),
            context_window: None,
            context_quota: None,
            capabilities: Vec::new(),
        }]
    } else {
        models
    };

    HcodeProviderProfile {
        id: template.id.to_owned(),
        name: template.name.to_owned(),
        kind: template.kind,
        category: Some(template.category),
        access_method: Some(template.access_method),
        base_url: template.base_url.map(str::to_owned),
        env_key: template.env_key.map(str::to_owned),
        secret_ref: None,
        default_model: template.default_model.map(str::to_owned),
        default_context_window: models.first().and_then(|model| model.context_window),
        context_quota: models.first().and_then(|model| model.context_quota),
        user_agent: None,
        priority: Some(template.priority),
        models,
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
