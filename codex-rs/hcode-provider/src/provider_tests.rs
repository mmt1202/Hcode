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
default_model = "deepseek-chat"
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
