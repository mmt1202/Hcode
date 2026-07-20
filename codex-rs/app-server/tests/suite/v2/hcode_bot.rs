use std::time::Duration;

use anyhow::Result;
use app_test_support::TestAppServer;
use app_test_support::to_response;
use codex_app_server_protocol::HcodeBotConfigReadParams;
use codex_app_server_protocol::HcodeBotConfigReadResponse;
use codex_app_server_protocol::HcodeBotConfigWriteParams;
use codex_app_server_protocol::HcodeBotConfigWriteResponse;
use codex_app_server_protocol::HcodeBotConnectionStatus;
use codex_app_server_protocol::HcodeBotControlAction;
use codex_app_server_protocol::HcodeBotControlParams;
use codex_app_server_protocol::HcodeBotControlResponse;
use codex_app_server_protocol::HcodeBotReadiness;
use codex_app_server_protocol::HcodeBotStatusReadParams;
use codex_app_server_protocol::HcodeBotStatusReadResponse;
use codex_app_server_protocol::JSONRPCResponse;
use codex_app_server_protocol::RequestId;
use pretty_assertions::assert_eq;
use tempfile::TempDir;
use tokio::time::timeout;

const DEFAULT_TIMEOUT: Duration = Duration::from_secs(30);

async fn read_response<T: serde::de::DeserializeOwned>(
    mcp: &mut TestAppServer,
    request_id: i64,
) -> Result<T> {
    let response: JSONRPCResponse = timeout(
        DEFAULT_TIMEOUT,
        mcp.read_stream_until_response_message(RequestId::Integer(request_id)),
    )
    .await??;
    to_response(response)
}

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
async fn bot_status_and_control_report_real_credential_readiness() -> Result<()> {
    let codex_home = TempDir::new()?;
    let mut mcp = TestAppServer::new(codex_home.path()).await?;
    timeout(DEFAULT_TIMEOUT, mcp.initialize()).await??;

    let config = r#"
enabled = true
control_service_url = "http://127.0.0.1:43180"

[[connections]]
platform = "qq"
enabled = true
secret_ref = "secret::bot::qq-integration-test"
"#;
    let write_request_id = mcp
        .send_hcode_bot_config_write_request(HcodeBotConfigWriteParams {
            config_toml: config.to_owned(),
        })
        .await?;
    let write_response: HcodeBotConfigWriteResponse =
        read_response(&mut mcp, write_request_id).await?;
    assert_eq!(
        write_response,
        HcodeBotConfigWriteResponse {
            valid: true,
            connection_count: 1,
            issues: Vec::new(),
        }
    );

    let status_request_id = mcp
        .send_hcode_bot_status_read_request(HcodeBotStatusReadParams {})
        .await?;
    let status_response: HcodeBotStatusReadResponse =
        read_response(&mut mcp, status_request_id).await?;
    let expected_status = HcodeBotStatusReadResponse {
        exists: true,
        enabled: true,
        valid: true,
        control_service_url: Some("http://127.0.0.1:43180".to_owned()),
        default_workspace: None,
        connection_count: 1,
        ready_count: 0,
        connections: vec![HcodeBotConnectionStatus {
            platform: "qq".to_owned(),
            label: "QQ".to_owned(),
            enabled: true,
            configured: true,
            credential_configured: false,
            endpoint: Some("http://127.0.0.1:43180".to_owned()),
            account_id: None,
            readiness: HcodeBotReadiness::MissingCredential,
        }],
        issues: Vec::new(),
    };
    assert_eq!(status_response, expected_status.clone());

    let control_request_id = mcp
        .send_hcode_bot_control_request(HcodeBotControlParams {
            action: HcodeBotControlAction::Validate,
            platform: Some("qq".to_owned()),
        })
        .await?;
    let control_response: HcodeBotControlResponse =
        read_response(&mut mcp, control_request_id).await?;
    assert_eq!(
        control_response,
        HcodeBotControlResponse {
            accepted: true,
            message: "Bot 配置校验已完成".to_owned(),
            status: expected_status,
        }
    );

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
