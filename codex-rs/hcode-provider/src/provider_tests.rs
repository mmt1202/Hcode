use super::*;
use pretty_assertions::assert_eq;

#[test]
fn parses_valid_config_and_converts_without_openai_auth() {
    let config = parse_provider_config_toml(
        r#"
[[providers]]
id = "deepseek-main"
name = "DeepSeek Main"
kind = "deepSeek"
base_url = "https://models.example.test/v1"
env_key = "DEEPSEEK_API_KEY"
default_model = "deepseek-v4-pro"
capabilities = ["reasoning", "code", "longContext", "toolCalling"]
"#,
    )
    .expect("valid provider config");

    let validation = validate_provider_config(&config);

    assert!(validation.is_valid());
    let codex_provider = config.providers[0]
        .to_codex_model_provider_info()
        .expect("convert to codex provider");
    assert_eq!(codex_provider.requires_openai_auth, false);
    assert_eq!(
        codex_provider.base_url,
        Some("https://models.example.test/v1".to_owned())
    );
    assert_eq!(codex_provider.env_key, Some("DEEPSEEK_API_KEY".to_owned()));
    assert_eq!(codex_provider.experimental_bearer_token, None);
    assert_eq!(codex_provider.wire_api.to_string(), "chat_completions");
}

#[test]
fn parses_relay_provider_with_multiple_models_and_user_agent() {
    let config = parse_provider_config_toml(
        r#"
[[providers]]
id = "team-relay"
name = "Team Relay"
kind = "openAiCompatible"
category = "aggregatorRelay"
access_method = "relayGateway"
base_url = "https://relay.example.test/v1"
env_key = "HCODE_TEAM_RELAY_API_KEY"
default_model = "hcode-coder-1m"
default_context_window = 1000000
context_quota = 1000000
user_agent = "HCode/1.0 TeamRelay"
capabilities = ["reasoning", "code", "longContext", "toolCalling"]

[[providers.models]]
id = "hcode-coder-1m"
name = "HCode Coder 1M"
context_window = 1000000
context_quota = 1000000

[[providers.models]]
id = "hcode-fast"
name = "HCode Fast"
context_window = 256000
context_quota = 256000
"#,
    )
    .expect("relay provider config should parse");

    let validation = validate_provider_config(&config);

    assert!(validation.is_valid());
    assert_eq!(
        config.providers[0].category,
        Some(HcodeProviderCategory::AggregatorRelay)
    );
    assert_eq!(
        config.providers[0].access_method,
        Some(HcodeProviderAccessMethod::RelayGateway)
    );
    assert_eq!(config.providers[0].models.len(), 2);
    let codex_provider = config.providers[0]
        .to_codex_model_provider_info()
        .expect("convert relay provider");
    assert_eq!(
        codex_provider
            .http_headers
            .as_ref()
            .and_then(|headers| headers.get("User-Agent")),
        Some(&"HCode/1.0 TeamRelay".to_owned())
    );
}

#[test]
fn built_in_templates_include_china_relays_and_third_party_groups() {
    let templates = built_in_provider_templates();
    let ids = templates
        .iter()
        .map(|profile| profile.id.as_str())
        .collect::<Vec<_>>();

    for expected in [
        "deepseek",
        "zhipu-glm",
        "moonshot-kimi",
        "qwen-bailian",
        "stepfun",
        "minimax",
        "volcengine-ark",
        "baidu-qianfan",
        "xiaomi-mimo",
        "modelscope",
        "siliconflow",
        "openrouter",
        "runapi",
        "apikey-fun",
        "novita",
        "azure-openai",
        "custom-relay",
    ] {
        assert!(
            ids.contains(&expected),
            "missing provider template {expected}"
        );
    }

    assert!(
        templates
            .iter()
            .any(|profile| profile.category == Some(HcodeProviderCategory::ChinaOfficial))
    );
    assert!(
        templates
            .iter()
            .any(|profile| profile.category == Some(HcodeProviderCategory::AggregatorRelay))
    );
    assert!(
        templates
            .iter()
            .any(|profile| profile.category == Some(HcodeProviderCategory::ThirdParty))
    );
}

#[test]
fn rejects_inline_api_key_without_echoing_secret() {
    let config = parse_provider_config_toml(
        r#"
[[providers]]
id = "bad-provider"
name = "Bad Provider"
kind = "openAiCompatible"
base_url = "https://models.example.test/v1"
api_key = "sk-secret-value"
capabilities = ["code"]
"#,
    )
    .expect("provider config should parse");

    let validation = validate_provider_config(&config);
    let summary = validation.to_chinese_summary();

    assert!(!validation.is_valid());
    assert!(summary.contains("field=api_key"));
    assert!(!summary.contains("sk-secret-value"));
}

#[test]
fn recommends_migration_provider_by_capability_score() {
    let config = parse_provider_config_toml(
        r#"
[[providers]]
id = "cheap-docs"
name = "Cheap Docs"
kind = "local"
base_url = "http://localhost:11434/v1"
capabilities = ["lowCost"]

[[providers]]
id = "reasoning-long"
name = "Reasoning Long"
kind = "enterpriseGateway"
base_url = "https://models.example.test/v1"
env_key = "HCODE_ENTERPRISE_KEY"
capabilities = ["reasoning", "code", "longContext", "toolCalling"]
"#,
    )
    .expect("provider config should parse");

    let report = HcodeProviderRecommender::recommend(HcodeProviderTask::Migration, &config);

    assert_eq!(report.recommendations[0].provider_id, "reasoning-long");
    assert_eq!(report.recommendations[0].score, 30);
}

#[test]
fn task_strategy_order_overrides_capability_score() {
    let config = parse_provider_config_toml(
        r#"
[[providers]]
id = "high-score"
name = "High Score"
kind = "enterpriseGateway"
base_url = "https://models.example.test/v1"
env_key = "HCODE_ENTERPRISE_KEY"
capabilities = ["reasoning", "code", "longContext"]

[[providers]]
id = "manual-first"
name = "Manual First"
kind = "local"
base_url = "http://localhost:11434/v1"
capabilities = ["code"]

[task_strategy]
migration = ["manual-first", "high-score"]
"#,
    )
    .expect("provider config should parse");

    let report = HcodeProviderRecommender::recommend(HcodeProviderTask::Migration, &config);

    assert_eq!(
        report
            .recommendations
            .iter()
            .map(|recommendation| recommendation.provider_id.as_str())
            .collect::<Vec<_>>(),
        vec!["manual-first", "high-score"]
    );
}

#[test]
fn built_in_templates_never_store_inline_secrets() {
    let templates = built_in_provider_templates();

    assert!(templates.iter().all(|profile| profile.api_key.is_none()));
    assert!(
        templates
            .iter()
            .all(|profile| profile.bearer_token.is_none())
    );
    assert!(
        templates
            .iter()
            .all(|profile| profile.experimental_bearer_token.is_none())
    );
}

#[test]
fn renders_default_catalog_summary() {
    let summary = built_in_provider_catalog().to_chinese_summary();

    assert!(summary.contains("# HCode 模型供应商默认模板"));
    assert!(summary.contains("DeepSeek"));
    assert!(summary.contains("Qwen"));
    assert!(summary.contains("不保存明文 key"));
}

#[test]
fn conversion_requires_secret_resolution_before_codex_bridge() {
    let config = parse_provider_config_toml(
        r#"
[[providers]]
id = "enterprise-secret-ref"
name = "Enterprise Secret Ref"
kind = "enterpriseGateway"
base_url = "https://models.example.test/v1"
secret_ref = "vault://team/models/primary"
capabilities = ["reasoning", "code", "longContext"]
"#,
    )
    .expect("provider config should parse");

    let err = config.providers[0]
        .to_codex_model_provider_info()
        .expect_err("secret_ref should require resolution before conversion");

    assert!(err.contains("secret_ref"));
}
