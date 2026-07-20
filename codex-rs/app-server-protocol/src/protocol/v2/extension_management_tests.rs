use super::*;
use pretty_assertions::assert_eq;
#[test]
fn mcp_transport_is_tagged_and_contains_only_secret_references() {
    let value = serde_json::to_value(McpServerManagementTransport::StreamableHttp {
        url: "https://mcp.example.test".to_owned(),
        bearer_token_env_var: Some("MCP_TOKEN".to_owned()),
        env_http_headers: Default::default(),
    })
    .expect("serialize transport");
    assert_eq!(value["type"], "streamableHttp");
    assert_eq!(value["bearerTokenEnvVar"], "MCP_TOKEN");
    assert!(value.get("bearerToken").is_none());
}
#[test]
fn extension_unavailable_reasons_use_camel_case() {
    assert_eq!(
        serde_json::to_value(McpServerManagementUnavailableReason::InlineSecretUnsupported)
            .expect("serialize reason"),
        "inlineSecretUnsupported"
    );
    assert_eq!(
        serde_json::to_value(PluginStatusUnavailableReason::PluginManagerError)
            .expect("serialize plugin reason"),
        "pluginManagerError"
    );
    assert_eq!(
        serde_json::to_value(SkillsScopeStatusUnavailableReason::LoadFailed)
            .expect("serialize skills reason"),
        "loadFailed"
    );
}

#[test]
fn skills_scope_optional_directories_serialize_as_nullable() {
    let value = serde_json::to_value(SkillsScopeStatusParams {
        cwds: None,
        scope: None,
        force_reload: false,
    })
    .expect("serialize skills scope params");
    assert_eq!(value["cwds"], serde_json::Value::Null);
    assert_eq!(value["scope"], serde_json::Value::Null);
}
