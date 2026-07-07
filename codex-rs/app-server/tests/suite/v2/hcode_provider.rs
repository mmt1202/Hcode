use std::time::Duration;

use anyhow::Result;
use app_test_support::TestAppServer;
use app_test_support::to_response;
use codex_app_server_protocol::HcodeProviderConfigValidateParams;
use codex_app_server_protocol::HcodeProviderConfigValidateResponse;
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
