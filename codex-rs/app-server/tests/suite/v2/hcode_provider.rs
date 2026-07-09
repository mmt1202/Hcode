use std::time::Duration;

use anyhow::Result;
use app_test_support::TestAppServer;
use app_test_support::to_response;
use codex_app_server_protocol::HcodeProviderConfigReadParams;
use codex_app_server_protocol::HcodeProviderConfigReadResponse;
use codex_app_server_protocol::HcodeProviderConfigValidateParams;
use codex_app_server_protocol::HcodeProviderConfigValidateResponse;
use codex_app_server_protocol::HcodeProviderConfigWriteParams;
use codex_app_server_protocol::HcodeProviderConfigWriteResponse;
use codex_app_server_protocol::HcodeProviderDefaultsListParams;
use codex_app_server_protocol::HcodeProviderDefaultsListResponse;
use codex_app_server_protocol::HcodeProviderRecommendParams;
use codex_app_server_protocol::HcodeProviderRecommendResponse;
use codex_app_server_protocol::HcodeProviderTask;
use codex_app_server_protocol::JSONRPCResponse;
use codex_app_server_protocol::RequestId;
use pretty_assertions::assert_eq;
use tempfile::TempDir;
use tokio::time::timeout;

const DEFAULT_TIMEOUT: Duration = Duration::from_secs(30);

#[tokio::test]
async fn read_hcode_provider_config_returns_empty_when_missing() -> Result<()> {
    let codex_home = TempDir::new()?;
    let mut mcp = TestAppServer::new(codex_home.path()).await?;
    timeout(DEFAULT_TIMEOUT, mcp.initialize()).await??;

    let request_id = mcp
        .send_hcode_provider_config_read_request(HcodeProviderConfigReadParams {})
        .await?;
    let response: JSONRPCResponse = timeout(
        DEFAULT_TIMEOUT,
        mcp.read_stream_until_response_message(RequestId::Integer(request_id)),
    )
    .await??;
    let received: HcodeProviderConfigReadResponse = to_response(response)?;

    assert_eq!(
        received,
        HcodeProviderConfigReadResponse {
            exists: false,
            config_toml: String::new(),
            provider_count: 0,
            valid: true,
            issues: Vec::new(),
        }
    );
    assert!(
        !codex_home
            .path()
            .join("hcode")
            .join("providers.toml")
            .exists()
    );
    assert!(!codex_home.path().join("auth.json").exists());
    Ok(())
}

#[tokio::test]
async fn write_hcode_provider_config_rejects_inline_secret_without_writing() -> Result<()> {
    let codex_home = TempDir::new()?;
    let mut mcp = TestAppServer::new(codex_home.path()).await?;
    timeout(DEFAULT_TIMEOUT, mcp.initialize()).await??;

    let request_id = mcp
        .send_hcode_provider_config_write_request(HcodeProviderConfigWriteParams {
            config_toml: r#"[[providers]]
id = "deepseek"
name = "DeepSeek"
kind = "deepSeek"
base_url = "https://api.deepseek.com/v1"
api_key = "sk-should-not-be-written"
"#
            .to_owned(),
        })
        .await?;
    let response: JSONRPCResponse = timeout(
        DEFAULT_TIMEOUT,
        mcp.read_stream_until_response_message(RequestId::Integer(request_id)),
    )
    .await??;
    let received: HcodeProviderConfigWriteResponse = to_response(response)?;

    assert!(!received.valid);
    assert_eq!(received.provider_count, 1);
    assert!(received.issues.iter().any(|issue| issue.field == "api_key"));
    assert!(!serde_json::to_string(&received)?.contains("sk-should-not-be-written"));
    assert!(
        !codex_home
            .path()
            .join("hcode")
            .join("providers.toml")
            .exists()
    );
    assert!(!codex_home.path().join("auth.json").exists());
    Ok(())
}

#[tokio::test]
async fn write_hcode_provider_config_persists_safe_refs_and_read_returns_it() -> Result<()> {
    let codex_home = TempDir::new()?;
    let mut mcp = TestAppServer::new(codex_home.path()).await?;
    timeout(DEFAULT_TIMEOUT, mcp.initialize()).await??;

    let config_toml = r#"[[providers]]
id = "deepseek"
name = "DeepSeek"
kind = "deepSeek"
base_url = "https://api.deepseek.com/v1"
env_key = "HCODE_DEEPSEEK_API_KEY"
default_model = "deepseek-v4-pro"
capabilities = ["code", "reasoning"]

[[providers]]
id = "enterprise"
name = "Enterprise Gateway"
kind = "enterpriseGateway"
base_url = "https://models.example.com/v1"
secret_ref = "hcode/enterprise/model-key"
default_model = "hcode-enterprise"
capabilities = ["code", "longContext", "enterprisePolicy"]

[task_strategy]
arkts_fix = ["deepseek", "enterprise"]
"#
    .to_owned();

    let request_id = mcp
        .send_hcode_provider_config_write_request(HcodeProviderConfigWriteParams {
            config_toml: config_toml.clone(),
        })
        .await?;
    let response: JSONRPCResponse = timeout(
        DEFAULT_TIMEOUT,
        mcp.read_stream_until_response_message(RequestId::Integer(request_id)),
    )
    .await??;
    let write_response: HcodeProviderConfigWriteResponse = to_response(response)?;

    assert_eq!(
        write_response,
        HcodeProviderConfigWriteResponse {
            provider_count: 2,
            valid: true,
            issues: Vec::new(),
        }
    );
    let config_path = codex_home.path().join("hcode").join("providers.toml");
    assert_eq!(std::fs::read_to_string(&config_path)?, config_toml);
    assert!(!codex_home.path().join("auth.json").exists());

    let request_id = mcp
        .send_hcode_provider_config_read_request(HcodeProviderConfigReadParams {})
        .await?;
    let response: JSONRPCResponse = timeout(
        DEFAULT_TIMEOUT,
        mcp.read_stream_until_response_message(RequestId::Integer(request_id)),
    )
    .await??;
    let read_response: HcodeProviderConfigReadResponse = to_response(response)?;

    assert_eq!(
        read_response,
        HcodeProviderConfigReadResponse {
            exists: true,
            config_toml,
            provider_count: 2,
            valid: true,
            issues: Vec::new(),
        }
    );
    Ok(())
}

#[tokio::test]
async fn read_hcode_provider_config_redacts_invalid_persisted_toml() -> Result<()> {
    let codex_home = TempDir::new()?;
    let config_path = codex_home.path().join("hcode").join("providers.toml");
    std::fs::create_dir_all(config_path.parent().expect("config path has parent"))?;
    std::fs::write(
        &config_path,
        r#"[[providers]]
id = "deepseek"
name = "DeepSeek"
kind = "deepSeek"
base_url = "https://api.deepseek.com/v1"
api_key = "sk-manual-disk-secret"
"#,
    )?;

    let mut mcp = TestAppServer::new(codex_home.path()).await?;
    timeout(DEFAULT_TIMEOUT, mcp.initialize()).await??;

    let request_id = mcp
        .send_hcode_provider_config_read_request(HcodeProviderConfigReadParams {})
        .await?;
    let response: JSONRPCResponse = timeout(
        DEFAULT_TIMEOUT,
        mcp.read_stream_until_response_message(RequestId::Integer(request_id)),
    )
    .await??;
    let received: HcodeProviderConfigReadResponse = to_response(response)?;

    assert!(received.exists);
    assert!(!received.valid);
    assert_eq!(received.config_toml, "");
    assert_eq!(received.provider_count, 1);
    assert!(received.issues.iter().any(|issue| issue.field == "api_key"));
    assert!(!serde_json::to_string(&received)?.contains("sk-manual-disk-secret"));
    assert!(!codex_home.path().join("auth.json").exists());
    Ok(())
}

#[tokio::test]
async fn list_hcode_provider_defaults_is_paginated_and_omits_inline_secret_fields() -> Result<()> {
    let codex_home = TempDir::new()?;
    let mut mcp = TestAppServer::new(codex_home.path()).await?;
    timeout(DEFAULT_TIMEOUT, mcp.initialize()).await??;

    let request_id = mcp
        .send_hcode_provider_defaults_list_request(HcodeProviderDefaultsListParams {
            cursor: None,
            limit: Some(2),
        })
        .await?;
    let response: JSONRPCResponse = timeout(
        DEFAULT_TIMEOUT,
        mcp.read_stream_until_response_message(RequestId::Integer(request_id)),
    )
    .await??;
    let received: HcodeProviderDefaultsListResponse = to_response(response)?;

    assert_eq!(received.data.len(), 2);
    assert_eq!(received.data[0].id, "openai-compatible");
    assert_eq!(received.data[1].id, "deepseek");
    assert_eq!(received.next_cursor, Some("2".to_owned()));

    let serialized = serde_json::to_value(&received)?;
    for provider in serialized
        .get("data")
        .and_then(serde_json::Value::as_array)
        .into_iter()
        .flatten()
    {
        assert!(provider.get("apiKey").is_none());
        assert!(provider.get("bearerToken").is_none());
        assert!(provider.get("experimentalBearerToken").is_none());
    }
    Ok(())
}

#[tokio::test]
async fn list_hcode_provider_defaults_exposes_relay_models_and_context_metadata() -> Result<()> {
    let codex_home = TempDir::new()?;
    let mut mcp = TestAppServer::new(codex_home.path()).await?;
    timeout(DEFAULT_TIMEOUT, mcp.initialize()).await??;

    let request_id = mcp
        .send_hcode_provider_defaults_list_request(HcodeProviderDefaultsListParams {
            cursor: None,
            limit: Some(100),
        })
        .await?;
    let response: JSONRPCResponse = timeout(
        DEFAULT_TIMEOUT,
        mcp.read_stream_until_response_message(RequestId::Integer(request_id)),
    )
    .await??;
    let received: HcodeProviderDefaultsListResponse = to_response(response)?;
    let relay = received
        .data
        .iter()
        .find(|provider| provider.id == "custom-relay")
        .expect("custom relay template should be exposed");

    assert_eq!(
        relay.category,
        Some(codex_app_server_protocol::HcodeProviderCategory::AggregatorRelay)
    );
    assert_eq!(
        relay.access_method,
        Some(codex_app_server_protocol::HcodeProviderAccessMethod::RelayGateway)
    );
    assert_eq!(relay.default_context_window, Some(1_000_000));
    assert_eq!(relay.context_quota, Some(1_000_000));
    assert_eq!(relay.models.len(), 2);
    assert_eq!(relay.models[0].context_window, Some(1_000_000));
    Ok(())
}

#[tokio::test]
async fn validate_hcode_provider_config_rejects_inline_secret_without_echoing_value() -> Result<()>
{
    let codex_home = TempDir::new()?;
    let mut mcp = TestAppServer::new(codex_home.path()).await?;
    timeout(DEFAULT_TIMEOUT, mcp.initialize()).await??;

    let request_id = mcp
        .send_hcode_provider_config_validate_request(HcodeProviderConfigValidateParams {
            config_toml: r#"
[[providers]]
id = "deepseek"
name = "DeepSeek"
kind = "deepSeek"
base_url = "https://api.deepseek.com/v1"
api_key = "sk-should-not-round-trip"
"#
            .to_owned(),
        })
        .await?;
    let response: JSONRPCResponse = timeout(
        DEFAULT_TIMEOUT,
        mcp.read_stream_until_response_message(RequestId::Integer(request_id)),
    )
    .await??;
    let received: HcodeProviderConfigValidateResponse = to_response(response)?;

    assert!(!received.valid);
    assert_eq!(received.provider_count, 1);
    assert!(received.issues.iter().any(|issue| issue.field == "api_key"));
    assert!(!serde_json::to_string(&received)?.contains("sk-should-not-round-trip"));
    Ok(())
}

#[tokio::test]
async fn recommend_hcode_provider_uses_task_strategy_order() -> Result<()> {
    let codex_home = TempDir::new()?;
    let mut mcp = TestAppServer::new(codex_home.path()).await?;
    timeout(DEFAULT_TIMEOUT, mcp.initialize()).await??;

    let request_id = mcp
        .send_hcode_provider_recommend_request(HcodeProviderRecommendParams {
            task: HcodeProviderTask::Migration,
            config_toml: Some(
                r#"
[[providers]]
id = "local"
name = "Local model"
kind = "local"
base_url = "http://localhost:11434/v1"
default_model = "qwen2.5-coder"
capabilities = ["code", "localExecution"]

[[providers]]
id = "enterprise"
name = "Enterprise gateway"
kind = "enterpriseGateway"
base_url = "https://models.example.com/v1"
env_key = "HCODE_ENTERPRISE_MODEL_KEY"
default_model = "hcode-enterprise"
capabilities = ["reasoning", "code", "longContext", "toolCalling", "enterprisePolicy"]

[task_strategy]
migration = ["local", "enterprise"]
"#
                .to_owned(),
            ),
        })
        .await?;
    let response: JSONRPCResponse = timeout(
        DEFAULT_TIMEOUT,
        mcp.read_stream_until_response_message(RequestId::Integer(request_id)),
    )
    .await??;
    let received: HcodeProviderRecommendResponse = to_response(response)?;

    assert_eq!(received.task, HcodeProviderTask::Migration);
    assert_eq!(received.recommendations.len(), 2);
    assert_eq!(received.recommendations[0].provider_id, "local");
    assert_eq!(received.recommendations[1].provider_id, "enterprise");
    assert!(received.recommendations[0].score > received.recommendations[1].score);
    Ok(())
}
