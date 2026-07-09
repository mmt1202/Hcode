use std::time::Duration;

use anyhow::Result;
use app_test_support::TestAppServer;
use app_test_support::to_response;
use codex_app_server_protocol::HcodeSecretEntry;
use codex_app_server_protocol::HcodeSecretsWriteParams;
use codex_app_server_protocol::HcodeSettingsReadParams;
use codex_app_server_protocol::HcodeSettingsReadResponse;
use codex_app_server_protocol::JSONRPCResponse;
use codex_app_server_protocol::RequestId;
use pretty_assertions::assert_eq;
use tempfile::TempDir;
use tokio::time::timeout;

const DEFAULT_TIMEOUT: Duration = Duration::from_secs(30);

#[tokio::test]
async fn read_hcode_settings_reports_defaults_when_nothing_configured() -> Result<()> {
    let codex_home = TempDir::new()?;
    let mut mcp = TestAppServer::new(codex_home.path()).await?;
    timeout(DEFAULT_TIMEOUT, mcp.initialize()).await??;
    let workspace = TempDir::new()?;

    let request_id = mcp
        .send_hcode_settings_read_request(HcodeSettingsReadParams {
            workspace_root: workspace.path().to_path_buf(),
            candidate_paths: Some(Vec::new()),
        })
        .await?;
    let response: JSONRPCResponse = timeout(
        DEFAULT_TIMEOUT,
        mcp.read_stream_until_response_message(RequestId::Integer(request_id)),
    )
    .await??;
    let received: HcodeSettingsReadResponse = to_response(response)?;

    assert!(!received.app_server_version.is_empty());
    assert!(!received.provider_config_exists);
    assert_eq!(received.provider_count, 0);
    assert!(!received.bot_config_exists);
    assert_eq!(received.bot_connection_count, 0);
    assert_eq!(received.secret_count, 0);
    assert_eq!(received.toolchain_reports.len(), 4);
    Ok(())
}

#[tokio::test]
async fn read_hcode_settings_aggregates_secret_count_after_write() -> Result<()> {
    let codex_home = TempDir::new()?;
    let mut mcp = TestAppServer::new(codex_home.path()).await?;
    timeout(DEFAULT_TIMEOUT, mcp.initialize()).await??;
    let workspace = TempDir::new()?;

    let write_request_id = mcp
        .send_hcode_secrets_write_request(HcodeSecretsWriteParams {
            secrets: vec![HcodeSecretEntry {
                namespace: "hcode".to_owned(),
                key: "provider-deepseek".to_owned(),
                env_var: "DEEPSEEK_API_KEY".to_owned(),
            }],
        })
        .await?;
    timeout(
        DEFAULT_TIMEOUT,
        mcp.read_stream_until_response_message(RequestId::Integer(write_request_id)),
    )
    .await??;

    let request_id = mcp
        .send_hcode_settings_read_request(HcodeSettingsReadParams {
            workspace_root: workspace.path().to_path_buf(),
            candidate_paths: Some(Vec::new()),
        })
        .await?;
    let response: JSONRPCResponse = timeout(
        DEFAULT_TIMEOUT,
        mcp.read_stream_until_response_message(RequestId::Integer(request_id)),
    )
    .await??;
    let received: HcodeSettingsReadResponse = to_response(response)?;

    assert_eq!(received.secret_count, 1);
    Ok(())
}
