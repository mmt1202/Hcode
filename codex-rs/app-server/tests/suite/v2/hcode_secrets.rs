use std::time::Duration;

use anyhow::Result;
use app_test_support::TestAppServer;
use app_test_support::to_response;
use codex_app_server_protocol::HcodeSecretEntry;
use codex_app_server_protocol::HcodeSecretsReadParams;
use codex_app_server_protocol::HcodeSecretsReadResponse;
use codex_app_server_protocol::HcodeSecretsWriteParams;
use codex_app_server_protocol::HcodeSecretsWriteResponse;
use codex_app_server_protocol::JSONRPCResponse;
use codex_app_server_protocol::RequestId;
use pretty_assertions::assert_eq;
use tempfile::TempDir;
use tokio::time::timeout;

const DEFAULT_TIMEOUT: Duration = Duration::from_secs(30);

#[tokio::test]
async fn read_hcode_secrets_returns_empty_when_missing() -> Result<()> {
    let codex_home = TempDir::new()?;
    let mut mcp = TestAppServer::new(codex_home.path()).await?;
    timeout(DEFAULT_TIMEOUT, mcp.initialize()).await??;

    let request_id = mcp
        .send_hcode_secrets_read_request(HcodeSecretsReadParams {})
        .await?;
    let response: JSONRPCResponse = timeout(
        DEFAULT_TIMEOUT,
        mcp.read_stream_until_response_message(RequestId::Integer(request_id)),
    )
    .await??;
    let received: HcodeSecretsReadResponse = to_response(response)?;

    assert_eq!(
        received,
        HcodeSecretsReadResponse {
            secrets: Vec::new()
        }
    );
    assert!(
        !codex_home
            .path()
            .join("hcode")
            .join("secrets.toml")
            .exists()
    );
    Ok(())
}

#[tokio::test]
async fn write_and_read_hcode_secrets_roundtrip() -> Result<()> {
    let codex_home = TempDir::new()?;
    let mut mcp = TestAppServer::new(codex_home.path()).await?;
    timeout(DEFAULT_TIMEOUT, mcp.initialize()).await??;

    let secrets = vec![
        HcodeSecretEntry {
            namespace: "hcode".to_owned(),
            key: "provider-deepseek".to_owned(),
            env_var: "DEEPSEEK_API_KEY".to_owned(),
        },
        HcodeSecretEntry {
            namespace: "harmony".to_owned(),
            key: "appgallery-token".to_owned(),
            env_var: "HARMONY_APPGALLERY_TOKEN".to_owned(),
        },
    ];

    let write_request_id = mcp
        .send_hcode_secrets_write_request(HcodeSecretsWriteParams {
            secrets: secrets.clone(),
        })
        .await?;
    let write_response: JSONRPCResponse = timeout(
        DEFAULT_TIMEOUT,
        mcp.read_stream_until_response_message(RequestId::Integer(write_request_id)),
    )
    .await??;
    let write_result: HcodeSecretsWriteResponse = to_response(write_response)?;

    assert_eq!(write_result.written_count, 2);
    assert!(
        codex_home
            .path()
            .join("hcode")
            .join("secrets.toml")
            .exists()
    );

    let read_request_id = mcp
        .send_hcode_secrets_read_request(HcodeSecretsReadParams {})
        .await?;
    let read_response: JSONRPCResponse = timeout(
        DEFAULT_TIMEOUT,
        mcp.read_stream_until_response_message(RequestId::Integer(read_request_id)),
    )
    .await??;
    let read_result: HcodeSecretsReadResponse = to_response(read_response)?;

    assert_eq!(read_result.secrets.len(), 2);
    assert!(read_result.secrets.contains(&HcodeSecretEntry {
        namespace: "hcode".to_owned(),
        key: "provider-deepseek".to_owned(),
        env_var: "DEEPSEEK_API_KEY".to_owned(),
    }));
    assert!(read_result.secrets.contains(&HcodeSecretEntry {
        namespace: "harmony".to_owned(),
        key: "appgallery-token".to_owned(),
        env_var: "HARMONY_APPGALLERY_TOKEN".to_owned(),
    }));

    Ok(())
}

#[tokio::test]
async fn write_hcode_secrets_updates_existing() -> Result<()> {
    let codex_home = TempDir::new()?;
    let mut mcp = TestAppServer::new(codex_home.path()).await?;
    timeout(DEFAULT_TIMEOUT, mcp.initialize()).await??;

    let initial_secrets = vec![HcodeSecretEntry {
        namespace: "hcode".to_owned(),
        key: "provider-deepseek".to_owned(),
        env_var: "DEEPSEEK_API_KEY".to_owned(),
    }];

    mcp.send_hcode_secrets_write_request(HcodeSecretsWriteParams {
        secrets: initial_secrets,
    })
    .await?;
    timeout(
        DEFAULT_TIMEOUT,
        mcp.read_stream_until_response_message(RequestId::Integer(0)),
    )
    .await??;

    let updated_secrets = vec![HcodeSecretEntry {
        namespace: "hcode".to_owned(),
        key: "provider-deepseek".to_owned(),
        env_var: "DEEPSEEK_NEW_KEY".to_owned(),
    }];

    let write_request_id = mcp
        .send_hcode_secrets_write_request(HcodeSecretsWriteParams {
            secrets: updated_secrets,
        })
        .await?;
    timeout(
        DEFAULT_TIMEOUT,
        mcp.read_stream_until_response_message(RequestId::Integer(write_request_id)),
    )
    .await??;

    let read_request_id = mcp
        .send_hcode_secrets_read_request(HcodeSecretsReadParams {})
        .await?;
    let read_response: JSONRPCResponse = timeout(
        DEFAULT_TIMEOUT,
        mcp.read_stream_until_response_message(RequestId::Integer(read_request_id)),
    )
    .await??;
    let read_result: HcodeSecretsReadResponse = to_response(read_response)?;

    assert_eq!(read_result.secrets.len(), 1);
    assert_eq!(read_result.secrets[0].env_var, "DEEPSEEK_NEW_KEY");

    Ok(())
}
