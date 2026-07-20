use std::time::Duration;

use anyhow::Result;
use app_test_support::TestAppServer;
use app_test_support::to_response;
use codex_app_server_protocol::HcodeMemoryArchiveResponse;
use codex_app_server_protocol::HcodeMemoryDeleteResponse;
use codex_app_server_protocol::HcodeMemoryExportResponse;
use codex_app_server_protocol::HcodeMemoryGetResponse;
use codex_app_server_protocol::HcodeMemoryImportResponse;
use codex_app_server_protocol::HcodeMemorySaveResponse;
use codex_app_server_protocol::HcodeMemorySearchResponse;
use codex_app_server_protocol::JSONRPCError;
use codex_app_server_protocol::JSONRPCResponse;
use codex_app_server_protocol::RequestId;
use pretty_assertions::assert_eq;
use serde::de::DeserializeOwned;
use serde_json::json;
use tempfile::TempDir;
use tokio::time::timeout;

const DEFAULT_TIMEOUT: Duration = Duration::from_secs(30);

async fn request<T: DeserializeOwned>(
    app_server: &mut TestAppServer,
    method: &str,
    params: serde_json::Value,
) -> Result<T> {
    let request_id = app_server.send_raw_request(method, Some(params)).await?;
    let response: JSONRPCResponse = timeout(
        DEFAULT_TIMEOUT,
        app_server.read_stream_until_response_message(RequestId::Integer(request_id)),
    )
    .await??;
    to_response(response)
}

fn project_scope(project_id: &str) -> serde_json::Value {
    json!({
        "kind": "project",
        "workspaceRoot": "/workspace",
        "projectId": project_id
    })
}

#[tokio::test]
async fn memory_api_enforces_scope_persists_redaction_and_exports_no_plaintext() -> Result<()> {
    let codex_home = TempDir::new()?;
    let mut app_server = TestAppServer::new(codex_home.path()).await?;
    timeout(DEFAULT_TIMEOUT, app_server.initialize()).await??;

    let saved: HcodeMemorySaveResponse = request(
        &mut app_server,
        "hcodeMemory/save",
        json!({
            "scope": project_scope("project-a"),
            "title": "local login",
            "content": "username=demo password=plain-value",
            "tags": ["decision"]
        }),
    )
    .await?;
    assert_eq!(saved.entry.content, "username=demo password=[REDACTED]");

    let search: HcodeMemorySearchResponse = request(
        &mut app_server,
        "hcodeMemory/search",
        json!({
            "scope": project_scope("project-a"),
            "query": "login",
            "limit": 10
        }),
    )
    .await?;
    assert_eq!(search.data, vec![saved.entry.clone()]);

    let request_id = app_server
        .send_raw_request(
            "hcodeMemory/get",
            Some(json!({
                "scope": project_scope("project-b"),
                "id": saved.entry.id
            })),
        )
        .await?;
    let error: JSONRPCError = timeout(
        DEFAULT_TIMEOUT,
        app_server.read_stream_until_error_message(RequestId::Integer(request_id)),
    )
    .await??;
    assert!(error.error.message.contains("requested scope"));

    let export: HcodeMemoryExportResponse = request(
        &mut app_server,
        "hcodeMemory/export",
        json!({
            "scope": project_scope("project-a"),
            "includeArchived": true
        }),
    )
    .await?;
    let export_json = serde_json::to_string(&export)?;
    assert!(!export_json.contains("plain-value"));
    assert!(export_json.contains("[REDACTED]"));

    let archived: HcodeMemoryArchiveResponse = request(
        &mut app_server,
        "hcodeMemory/archive",
        json!({
            "scope": project_scope("project-a"),
            "id": saved.entry.id
        }),
    )
    .await?;
    assert!(archived.entry.archived_at.is_some());

    let imported: HcodeMemoryImportResponse = request(
        &mut app_server,
        "hcodeMemory/import",
        json!({
            "scope": project_scope("project-a"),
            "export": export.export
        }),
    )
    .await?;
    assert_eq!(imported.imported.len(), 1);
    assert_ne!(imported.imported[0].id, saved.entry.id);

    let deleted: HcodeMemoryDeleteResponse = request(
        &mut app_server,
        "hcodeMemory/delete",
        json!({
            "scope": project_scope("project-a"),
            "id": imported.imported[0].id
        }),
    )
    .await?;
    assert_eq!(deleted.deleted.id, imported.imported[0].id);

    let persisted =
        std::fs::read_to_string(codex_home.path().join("hcode").join("memory-state.json"))?;
    assert!(!persisted.contains("plain-value"));

    let fetched: HcodeMemoryGetResponse = request(
        &mut app_server,
        "hcodeMemory/get",
        json!({
            "scope": project_scope("project-a"),
            "id": saved.entry.id
        }),
    )
    .await?;
    assert_eq!(fetched.entry, archived.entry);
    Ok(())
}

#[tokio::test]
async fn memory_api_rejects_high_risk_secrets_before_persistence() -> Result<()> {
    let codex_home = TempDir::new()?;
    let mut app_server = TestAppServer::new(codex_home.path()).await?;
    timeout(DEFAULT_TIMEOUT, app_server.initialize()).await??;

    let request_id = app_server
        .send_raw_request(
            "hcodeMemory/save",
            Some(json!({
                "scope": project_scope("project-a"),
                "title": "credential",
                "content": "api_key=must-not-persist"
            })),
        )
        .await?;
    let error: JSONRPCError = timeout(
        DEFAULT_TIMEOUT,
        app_server.read_stream_until_error_message(RequestId::Integer(request_id)),
    )
    .await??;
    assert!(error.error.message.contains("sensitive"));
    assert!(
        !codex_home
            .path()
            .join("hcode")
            .join("memory-state.json")
            .exists()
    );
    Ok(())
}
