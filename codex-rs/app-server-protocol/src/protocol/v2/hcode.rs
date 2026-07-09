use schemars::JsonSchema;
use serde::Deserialize;
use serde::Serialize;
use ts_rs::TS;

use super::HcodeBotValidationIssue;

#[derive(Serialize, Deserialize, Debug, Clone, PartialEq, Eq, JsonSchema, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export_to = "v2/")]
pub struct HcodeSecretLookup {
    pub namespace: String,
    pub key: String,
}

#[derive(Serialize, Deserialize, Debug, Clone, PartialEq, Eq, JsonSchema, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export_to = "v2/")]
pub enum HcodeSecretValueSource {
    Missing,
    ManagedSecret,
    EnvironmentVariable,
}

#[derive(Serialize, Deserialize, Debug, Clone, PartialEq, Eq, JsonSchema, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export_to = "v2/")]
pub struct HcodeSecretValueStatus {
    pub namespace: String,
    pub key: String,
    pub secret_ref: String,
    pub configured: bool,
    pub source: HcodeSecretValueSource,
}

#[derive(Serialize, Deserialize, Debug, Clone, PartialEq, Eq, JsonSchema, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export_to = "v2/")]
pub struct HcodeSecretValueWriteParams {
    pub namespace: String,
    pub key: String,
    pub value: String,
}

#[derive(Serialize, Deserialize, Debug, Clone, PartialEq, Eq, JsonSchema, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export_to = "v2/")]
pub struct HcodeSecretValueWriteResponse {
    pub secret_ref: String,
    pub stored: bool,
}

#[derive(Serialize, Deserialize, Debug, Clone, PartialEq, Eq, JsonSchema, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export_to = "v2/")]
pub struct HcodeSecretValueDeleteParams {
    pub namespace: String,
    pub key: String,
}

#[derive(Serialize, Deserialize, Debug, Clone, PartialEq, Eq, JsonSchema, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export_to = "v2/")]
pub struct HcodeSecretValueDeleteResponse {
    pub secret_ref: String,
    pub deleted: bool,
}

#[derive(Serialize, Deserialize, Debug, Clone, PartialEq, Eq, JsonSchema, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export_to = "v2/")]
pub struct HcodeSecretValueStatusParams {
    pub secrets: Vec<HcodeSecretLookup>,
}

#[derive(Serialize, Deserialize, Debug, Clone, PartialEq, Eq, JsonSchema, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export_to = "v2/")]
pub struct HcodeSecretValueStatusResponse {
    pub statuses: Vec<HcodeSecretValueStatus>,
}

#[derive(Serialize, Deserialize, Debug, Clone, PartialEq, Eq, JsonSchema, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export_to = "v2/")]
pub enum HcodeBotReadiness {
    MissingConfig,
    Disabled,
    MissingCredential,
    MissingEndpoint,
    InvalidConfig,
    Ready,
}

#[derive(Serialize, Deserialize, Debug, Clone, PartialEq, Eq, JsonSchema, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export_to = "v2/")]
pub struct HcodeBotConnectionStatus {
    pub platform: String,
    pub label: String,
    pub enabled: bool,
    pub configured: bool,
    pub credential_configured: bool,
    pub endpoint: Option<String>,
    pub account_id: Option<String>,
    pub readiness: HcodeBotReadiness,
}

#[derive(Serialize, Deserialize, Debug, Clone, PartialEq, Eq, JsonSchema, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export_to = "v2/")]
pub struct HcodeBotStatusReadParams {}

#[derive(Serialize, Deserialize, Debug, Clone, PartialEq, Eq, JsonSchema, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export_to = "v2/")]
pub struct HcodeBotStatusReadResponse {
    pub exists: bool,
    pub enabled: bool,
    pub valid: bool,
    pub control_service_url: Option<String>,
    pub default_workspace: Option<String>,
    pub connection_count: usize,
    pub ready_count: usize,
    pub connections: Vec<HcodeBotConnectionStatus>,
    pub issues: Vec<HcodeBotValidationIssue>,
}

#[derive(Serialize, Deserialize, Debug, Clone, PartialEq, Eq, JsonSchema, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export_to = "v2/")]
pub enum HcodeBotControlAction {
    Validate,
    Refresh,
}

#[derive(Serialize, Deserialize, Debug, Clone, PartialEq, Eq, JsonSchema, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export_to = "v2/")]
pub struct HcodeBotControlParams {
    pub action: HcodeBotControlAction,
    #[ts(optional = nullable)]
    pub platform: Option<String>,
}

#[derive(Serialize, Deserialize, Debug, Clone, PartialEq, Eq, JsonSchema, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export_to = "v2/")]
pub struct HcodeBotControlResponse {
    pub accepted: bool,
    pub message: String,
    pub status: HcodeBotStatusReadResponse,
}
