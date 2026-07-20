use anyhow::Result;
use app_test_support::TestAppServer;
use app_test_support::to_response;
use codex_app_server_protocol::JSONRPCResponse;
use codex_app_server_protocol::McpServerCreateParams;
use codex_app_server_protocol::McpServerCreateResponse;
use codex_app_server_protocol::McpServerDeleteParams;
use codex_app_server_protocol::McpServerDeleteResponse;
use codex_app_server_protocol::McpServerEnabledSetParams;
use codex_app_server_protocol::McpServerEnabledSetResponse;
use codex_app_server_protocol::McpServerManagementDefinition;
use codex_app_server_protocol::McpServerManagementTransport;
use codex_app_server_protocol::McpServerManagementUnavailableReason;
use codex_app_server_protocol::McpServerOauthCallbackState;
use codex_app_server_protocol::McpServerOauthStatusParams;
use codex_app_server_protocol::McpServerOauthStatusResponse;
use codex_app_server_protocol::McpServerUpdateParams;
use codex_app_server_protocol::McpServerUpdateResponse;
use codex_app_server_protocol::PluginStatusParams;
use codex_app_server_protocol::PluginStatusResponse;
use codex_app_server_protocol::PluginStatusUnavailableReason;
use codex_app_server_protocol::RequestId;
use codex_app_server_protocol::SkillsScopeStatusParams;
use codex_app_server_protocol::SkillsScopeStatusResponse;
use pretty_assertions::assert_eq;
use std::collections::BTreeMap;
use std::time::Duration;
use tempfile::TempDir;
use tokio::time::timeout;
const DEFAULT_TIMEOUT: Duration = Duration::from_secs(30);
async fn response<T: serde::de::DeserializeOwned>(
    app: &mut TestAppServer,
    request_id: i64,
) -> Result<T> {
    let response: JSONRPCResponse = timeout(
        DEFAULT_TIMEOUT,
        app.read_stream_until_response_message(RequestId::Integer(request_id)),
    )
    .await??;
    to_response(response)
}

#[tokio::test]
async fn skills_scope_and_plugin_status_reuse_existing_inventories() -> Result<()> {
    let codex_home = TempDir::new()?;
    let mut app = TestAppServer::new(codex_home.path()).await?;
    timeout(DEFAULT_TIMEOUT, app.initialize()).await??;
    let id = app
        .send_raw_request(
            "skills/scope/status",
            Some(serde_json::to_value(SkillsScopeStatusParams {
                cwds: None,
                scope: None,
                force_reload: false,
            })?),
        )
        .await?;
    let skills: SkillsScopeStatusResponse = response(&mut app, id).await?;
    assert_eq!(skills.counts.len(), 4);
    let id = app
        .send_raw_request(
            "plugin/status",
            Some(serde_json::to_value(PluginStatusParams {
                plugin_id: "missing/plugin".to_owned(),
            })?),
        )
        .await?;
    let plugin: PluginStatusResponse = response(&mut app, id).await?;
    assert!(!plugin.available);
    assert!(plugin.plugin.is_none());
    assert_eq!(
        plugin.unavailable_reason,
        Some(PluginStatusUnavailableReason::NotInstalledOrUnavailable)
    );
    Ok(())
}

#[tokio::test]
async fn mcp_management_persists_safe_references_and_supports_enable_delete() -> Result<()> {
    let codex_home = TempDir::new()?;
    let mut app = TestAppServer::new(codex_home.path()).await?;
    timeout(DEFAULT_TIMEOUT, app.initialize()).await??;
    let params = McpServerCreateParams {
        name: "docs".to_owned(),
        definition: McpServerManagementDefinition {
            transport: McpServerManagementTransport::StreamableHttp {
                url: "https://mcp.example.test".to_owned(),
                bearer_token_env_var: Some("MCP_DOCS_TOKEN".to_owned()),
                env_http_headers: BTreeMap::from([(
                    "X-Tenant".to_owned(),
                    "MCP_TENANT".to_owned(),
                )]),
            },
            environment_id: None,
            enabled: true,
            required: false,
            startup_timeout_sec: None,
            tool_timeout_sec: None,
            scopes: None,
            oauth_client_id: None,
            oauth_resource: None,
        },
    };
    let id = app
        .send_raw_request("mcpServer/create", Some(serde_json::to_value(params)?))
        .await?;
    let created: McpServerCreateResponse = response(&mut app, id).await?;
    assert!(created.available);
    let raw = std::fs::read_to_string(codex_home.path().join("config.toml"))?;
    assert!(raw.contains("bearer_token_env_var = \"MCP_DOCS_TOKEN\""));
    assert!(!raw.contains("bearer_token ="));
    let id = app
        .send_raw_request(
            "mcpServer/update",
            Some(serde_json::to_value(McpServerUpdateParams {
                name: "docs".to_owned(),
                definition: McpServerManagementDefinition {
                    transport: McpServerManagementTransport::Stdio {
                        command: "local-docs-mcp".to_owned(),
                        args: vec!["serve".to_owned()],
                        env_vars: vec!["LOCAL_DOCS_TOKEN".to_owned()],
                        cwd: None,
                    },
                    environment_id: None,
                    enabled: true,
                    required: false,
                    startup_timeout_sec: None,
                    tool_timeout_sec: None,
                    scopes: None,
                    oauth_client_id: None,
                    oauth_resource: None,
                },
            })?),
        )
        .await?;
    let updated: McpServerUpdateResponse = response(&mut app, id).await?;
    assert!(updated.available);
    let raw = std::fs::read_to_string(codex_home.path().join("config.toml"))?;
    assert!(raw.contains("command = \"local-docs-mcp\""));
    assert!(raw.contains("LOCAL_DOCS_TOKEN"));
    assert!(!raw.contains("MCP_DOCS_TOKEN"));
    let id = app
        .send_raw_request(
            "mcpServer/enabled/set",
            Some(serde_json::to_value(McpServerEnabledSetParams {
                name: "docs".to_owned(),
                enabled: false,
            })?),
        )
        .await?;
    let disabled: McpServerEnabledSetResponse = response(&mut app, id).await?;
    assert_eq!(disabled.enabled, Some(false));
    let id = app
        .send_raw_request(
            "mcpServer/delete",
            Some(serde_json::to_value(McpServerDeleteParams {
                name: "docs".to_owned(),
            })?),
        )
        .await?;
    let deleted: McpServerDeleteResponse = response(&mut app, id).await?;
    assert!(deleted.available);
    let id = app
        .send_raw_request(
            "mcpServer/create",
            Some(serde_json::to_value(McpServerCreateParams {
                name: "unsafe".to_owned(),
                definition: McpServerManagementDefinition {
                    transport: McpServerManagementTransport::StreamableHttp {
                        url: "https://mcp.example.test".to_owned(),
                        bearer_token_env_var: Some("literal-secret-value!".to_owned()),
                        env_http_headers: BTreeMap::new(),
                    },
                    environment_id: None,
                    enabled: true,
                    required: false,
                    startup_timeout_sec: None,
                    tool_timeout_sec: None,
                    scopes: None,
                    oauth_client_id: None,
                    oauth_resource: None,
                },
            })?),
        )
        .await?;
    let rejected: McpServerCreateResponse = response(&mut app, id).await?;
    assert_eq!(
        rejected.unavailable_reason,
        Some(McpServerManagementUnavailableReason::InlineSecretUnsupported)
    );
    assert!(
        !codex_home.path().join("config.toml").exists() || {
            let raw = std::fs::read_to_string(codex_home.path().join("config.toml"))?;
            !raw.contains("literal-secret-value!")
        }
    );
    Ok(())
}

#[tokio::test]
async fn oauth_status_is_structured_for_missing_server() -> Result<()> {
    let codex_home = TempDir::new()?;
    let mut app = TestAppServer::new(codex_home.path()).await?;
    timeout(DEFAULT_TIMEOUT, app.initialize()).await??;
    let id = app
        .send_raw_request(
            "mcpServer/oauth/status",
            Some(serde_json::to_value(McpServerOauthStatusParams {
                name: "missing".to_owned(),
            })?),
        )
        .await?;
    let status: McpServerOauthStatusResponse = response(&mut app, id).await?;
    assert!(!status.available);
    assert_eq!(status.callback_state, McpServerOauthCallbackState::Idle);
    Ok(())
}
