use std::time::Duration;

use anyhow::Result;
use app_test_support::TestAppServer;
use app_test_support::to_response;
use codex_app_server_protocol::HcodeSecretEntry;
use codex_app_server_protocol::HcodeSecretLookup;
use codex_app_server_protocol::HcodeSecretValueDeleteParams;
use codex_app_server_protocol::HcodeSecretValueDeleteResponse;
use codex_app_server_protocol::HcodeSecretValueSource;
use codex_app_server_protocol::HcodeSecretValueStatus;
use codex_app_server_protocol::HcodeSecretValueStatusParams;
use codex_app_server_protocol::HcodeSecretValueStatusResponse;
use codex_app_server_protocol::HcodeSecretValueWriteParams;
use codex_app_server_protocol::HcodeSecretValueWriteResponse;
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

#[tokio::test]
async fn managed_secret_value_write_status_and_delete_never_returns_plaintext() -> Result<()> {
    let codex_home = TempDir::new()?;
    let mut mcp = TestAppServer::new(codex_home.path()).await?;
    timeout(DEFAULT_TIMEOUT, mcp.initialize()).await??;

    let write_request_id = mcp
        .send_hcode_secret_value_write_request(HcodeSecretValueWriteParams {
            namespace: "provider".to_owned(),
            key: "deepseek".to_owned(),
            value: "integration-test-secret".to_owned(),
        })
        .await?;
    let write_response: HcodeSecretValueWriteResponse =
        read_response(&mut mcp, write_request_id).await?;
    assert_eq!(
        write_response,
        HcodeSecretValueWriteResponse {
            secret_ref: "secret::provider::deepseek".to_owned(),
            stored: true,
        }
    );

    let status_request_id = mcp
        .send_hcode_secret_value_status_request(HcodeSecretValueStatusParams {
            secrets: vec![HcodeSecretLookup {
                namespace: "provider".to_owned(),
                key: "deepseek".to_owned(),
            }],
        })
        .await?;
    let status_response: HcodeSecretValueStatusResponse =
        read_response(&mut mcp, status_request_id).await?;
    assert_eq!(
        status_response,
        HcodeSecretValueStatusResponse {
            statuses: vec![HcodeSecretValueStatus {
                namespace: "provider".to_owned(),
                key: "deepseek".to_owned(),
                secret_ref: "secret::provider::deepseek".to_owned(),
                configured: true,
                source: HcodeSecretValueSource::ManagedSecret,
            }],
        }
    );

    let delete_request_id = mcp
        .send_hcode_secret_value_delete_request(HcodeSecretValueDeleteParams {
            namespace: "provider".to_owned(),
            key: "deepseek".to_owned(),
        })
        .await?;
    let delete_response: HcodeSecretValueDeleteResponse =
        read_response(&mut mcp, delete_request_id).await?;
    assert_eq!(
        delete_response,
        HcodeSecretValueDeleteResponse {
            secret_ref: "secret::provider::deepseek".to_owned(),
            deleted: true,
        }
    );

    Ok(())
}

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
