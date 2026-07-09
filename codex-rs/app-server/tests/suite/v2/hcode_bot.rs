use std::time::Duration;

use anyhow::Result;
use app_test_support::TestAppServer;
use app_test_support::to_response;
use codex_app_server_protocol::HcodeBotConfigReadParams;
use codex_app_server_protocol::HcodeBotConfigReadResponse;
use codex_app_server_protocol::HcodeBotConfigWriteParams;
use codex_app_server_protocol::HcodeBotConfigWriteResponse;
use codex_app_server_protocol::JSONRPCResponse;
use codex_app_server_protocol::RequestId;
use pretty_assertions::assert_eq;
use tempfile::TempDir;
use tokio::time::timeout;

const DEFAULT_TIMEOUT: Duration = Duration::from_secs(30);

const VALID_BOT_CONFIG_TOML: &str = r#"
enabled = true
default_model = "gpt-5-codex"
max_steps = 20

[[connections]]
platform = "qq"
enabled = true
env_key = "QQ_BOT_TOKEN"
"#;

#[tokio::test]
async fn read_hcode_bot_config_returns_empty_when_missing() -> Result<()> {
    let codex_home = TempDir::new()?;
    let mut mcp = TestAppServer::new(codex_home.path()).await?;
    timeout(DEFAULT_TIMEOUT, mcp.initialize()).await??;

    let request_id = mcp
        .send_hcode_bot_config_read_request(HcodeBotConfigReadParams {})
        .await?;
    let response: JSONRPCResponse = timeout(
        DEFAULT_TIMEOUT,
        mcp.read_stream_until_response_message(RequestId::Integer(request_id)),
    )
    .await??;
    let received: HcodeBotConfigReadResponse = to_response(response)?;

    assert_eq!(
        received,
        HcodeBotConfigReadResponse {
            exists: false,
            config_toml: String::new(),
            connection_count: 0,
            valid: true,
            issues: Vec::new(),
        }
    );
    assert!(!codex_home.path().join("hcode").join("bots.toml").exists());
    Ok(())
}

#[tokio::test]
async fn write_and_read_hcode_bot_config_roundtrip() -> Result<()> {
    let codex_home = TempDir::new()?;
    let mut mcp = TestAppServer::new(codex_home.path()).await?;
    timeout(DEFAULT_TIMEOUT, mcp.initialize()).await??;

    let write_request_id = mcp
        .send_hcode_bot_config_write_request(HcodeBotConfigWriteParams {
            config_toml: VALID_BOT_CONFIG_TOML.to_owned(),
        })
        .await?;
    let write_response: JSONRPCResponse = timeout(
        DEFAULT_TIMEOUT,
        mcp.read_stream_until_response_message(RequestId::Integer(write_request_id)),
    )
    .await??;
    let write_result: HcodeBotConfigWriteResponse = to_response(write_response)?;

    assert!(write_result.valid);
    assert_eq!(write_result.connection_count, 1);
    assert!(write_result.issues.is_empty());
    assert!(codex_home.path().join("hcode").join("bots.toml").exists());

    let read_request_id = mcp
        .send_hcode_bot_config_read_request(HcodeBotConfigReadParams {})
        .await?;
    let read_response: JSONRPCResponse = timeout(
        DEFAULT_TIMEOUT,
        mcp.read_stream_until_response_message(RequestId::Integer(read_request_id)),
    )
    .await??;
    let read_result: HcodeBotConfigReadResponse = to_response(read_response)?;

    assert!(read_result.exists);
    assert!(read_result.valid);
    assert_eq!(read_result.connection_count, 1);
    assert!(read_result.config_toml.contains("QQ_BOT_TOKEN"));
    Ok(())
}

#[tokio::test]
async fn write_hcode_bot_config_rejects_inline_secret_in_env_key() -> Result<()> {
    let codex_home = TempDir::new()?;
    let mut mcp = TestAppServer::new(codex_home.path()).await?;
    timeout(DEFAULT_TIMEOUT, mcp.initialize()).await??;

    let invalid_config_toml = r#"
[[connections]]
platform = "weChat"
enabled = true
env_key = "sk-abcdef"
"#;

    let request_id = mcp
        .send_hcode_bot_config_write_request(HcodeBotConfigWriteParams {
            config_toml: invalid_config_toml.to_owned(),
        })
        .await?;
    let response: JSONRPCResponse = timeout(
        DEFAULT_TIMEOUT,
        mcp.read_stream_until_response_message(RequestId::Integer(request_id)),
    )
    .await??;
    let received: HcodeBotConfigWriteResponse = to_response(response)?;

    assert!(!received.valid);
    assert!(!received.issues.is_empty());
    assert!(
        !codex_home.path().join("hcode").join("bots.toml").exists(),
        "invalid config must not be persisted"
    );
    Ok(())
}
