use schemars::JsonSchema;
use serde::Deserialize;
use serde::Serialize;
use ts_rs::TS;

use super::HcodeBotValidationIssue;

#[derive(Serialize, Deserialize, Debug, Clone, PartialEq, Eq, JsonSchema, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export_to = "v2/")]
pub struct HcodeCollaborationReadParams {
    pub team_id: String,
    pub actor_id: String,
}

#[derive(Serialize, Deserialize, Debug, Clone, Copy, PartialEq, Eq, JsonSchema, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export_to = "v2/")]
pub enum HcodeCollaborationRole {
    Owner,
    Maintainer,
    Contributor,
    Viewer,
    Approver,
}

#[derive(Serialize, Deserialize, Debug, Clone, Copy, PartialEq, Eq, JsonSchema, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export_to = "v2/")]
pub enum HcodeCollaborationRemoteTaskStatus {
    RuntimeRequired,
}

#[derive(Serialize, Deserialize, Debug, Clone, Copy, PartialEq, Eq, JsonSchema, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export_to = "v2/")]
pub enum HcodeCollaborationApprovalStatus {
    Pending,
    Approved,
    Rejected,
}

#[derive(Serialize, Deserialize, Debug, Clone, Copy, PartialEq, Eq, JsonSchema, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export_to = "v2/")]
pub enum HcodeCollaborationRejectionCode {
    TeamNotFound,
    MemberNotFound,
    PermissionDenied,
    EnterpriseRuntimeDisabled,
    InvalidInput,
}

#[derive(Serialize, Deserialize, Debug, Clone, PartialEq, Eq, JsonSchema, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export_to = "v2/")]
pub struct HcodeCollaborationRejection {
    pub code: HcodeCollaborationRejectionCode,
    pub message: String,
    pub retryable: bool,
}
#[derive(Serialize, Deserialize, Debug, Clone, PartialEq, Eq, JsonSchema, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export_to = "v2/")]
pub struct HcodeCollaborationTeam {
    pub id: String,
    pub name: String,
    pub enterprise_runtime_enabled: bool,
    pub created_at: i64,
    pub updated_at: i64,
}
#[derive(Serialize, Deserialize, Debug, Clone, PartialEq, Eq, JsonSchema, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export_to = "v2/")]
pub struct HcodeCollaborationReadResponse {
    pub available: bool,
    pub rejection: Option<HcodeCollaborationRejection>,
    pub team: Option<HcodeCollaborationTeam>,
    pub members: Vec<HcodeCollaborationMember>,
    pub remote_tasks: Vec<HcodeCollaborationRemoteTask>,
    pub approvals: Vec<HcodeCollaborationApproval>,
    pub audit: Vec<HcodeCollaborationAuditEvent>,
}
#[derive(Serialize, Deserialize, Debug, Clone, PartialEq, Eq, JsonSchema, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export_to = "v2/")]
pub struct HcodeCollaborationMember {
    pub id: String,
    pub actor_id: String,
    pub role: HcodeCollaborationRole,
    pub created_at: i64,
}
#[derive(Serialize, Deserialize, Debug, Clone, PartialEq, Eq, JsonSchema, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export_to = "v2/")]
pub struct HcodeCollaborationRemoteTask {
    pub id: String,
    pub thread_id: String,
    pub requested_by: String,
    pub runtime_description: String,
    pub status: HcodeCollaborationRemoteTaskStatus,
    pub created_at: i64,
    pub updated_at: i64,
}
#[derive(Serialize, Deserialize, Debug, Clone, PartialEq, Eq, JsonSchema, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export_to = "v2/")]
pub struct HcodeCollaborationApproval {
    pub id: String,
    pub thread_id: String,
    pub requested_by: String,
    pub summary: String,
    pub status: HcodeCollaborationApprovalStatus,
    pub resolved_by: Option<String>,
    pub created_at: i64,
    pub updated_at: i64,
}
#[derive(Serialize, Deserialize, Debug, Clone, PartialEq, Eq, JsonSchema, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export_to = "v2/")]
pub struct HcodeCollaborationAuditEvent {
    pub id: String,
    pub actor_id: String,
    pub action: String,
    pub target_id: String,
    pub occurred_at: i64,
}
#[derive(Serialize, Deserialize, Debug, Clone, PartialEq, Eq, JsonSchema, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export_to = "v2/")]
pub struct HcodeCollaborationTeamCreateParams {
    pub actor_id: String,
    pub team_id: String,
    pub name: String,
    pub enterprise_runtime_enabled: bool,
    pub now: i64,
}
#[derive(Serialize, Deserialize, Debug, Clone, PartialEq, Eq, JsonSchema, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export_to = "v2/")]
pub struct HcodeCollaborationMemberAddParams {
    pub actor_id: String,
    pub team_id: String,
    pub member_actor_id: String,
    pub role: HcodeCollaborationRole,
    pub now: i64,
}
#[derive(Serialize, Deserialize, Debug, Clone, PartialEq, Eq, JsonSchema, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export_to = "v2/")]
pub struct HcodeCollaborationRemoteTaskCreateParams {
    pub actor_id: String,
    pub team_id: String,
    pub task_id: String,
    pub thread_id: String,
    pub runtime_description: String,
    pub now: i64,
}
#[derive(Serialize, Deserialize, Debug, Clone, PartialEq, Eq, JsonSchema, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export_to = "v2/")]
pub struct HcodeCollaborationApprovalCreateParams {
    pub actor_id: String,
    pub team_id: String,
    pub approval_id: String,
    pub thread_id: String,
    pub summary: String,
    pub now: i64,
}
#[derive(Serialize, Deserialize, Debug, Clone, PartialEq, Eq, JsonSchema, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export_to = "v2/")]
pub struct HcodeCollaborationApprovalResolveParams {
    pub actor_id: String,
    pub team_id: String,
    pub approval_id: String,
    pub approved: bool,
    pub now: i64,
}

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
    /// Credentials and endpoint exist, but no verified provider runtime is available.
    ProviderUnavailable,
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

#[derive(Serialize, Deserialize, Debug, Clone, PartialEq, Eq, JsonSchema, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export_to = "v2/")]
pub enum HcodeAutomationBackgroundPolicy {
    StopWhenClientDisconnects,
    ContinueWhileAppServerRuns,
}

#[derive(Serialize, Deserialize, Debug, Clone, PartialEq, Eq, JsonSchema, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export_to = "v2/")]
pub struct HcodeAutomationRecoveryAction {
    pub job_id: String,
    pub action: String,
}

#[derive(Serialize, Deserialize, Debug, Clone, PartialEq, Eq, JsonSchema, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export_to = "v2/")]
pub struct HcodeAutomationStateReadParams {
    pub now: i64,
    #[ts(optional = nullable)]
    pub client_connected: Option<bool>,
}

#[derive(Serialize, Deserialize, Debug, Clone, PartialEq, Eq, JsonSchema, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export_to = "v2/")]
pub struct HcodeAutomationStateReadResponse {
    pub background_policy: HcodeAutomationBackgroundPolicy,
    pub client_connected: bool,
    pub job_count: usize,
    pub pending_recovery_count: usize,
    pub notification_pending_count: usize,
    pub recovered: Vec<HcodeAutomationRecoveryAction>,
}

#[derive(Serialize, Deserialize, Debug, Clone, PartialEq, Eq, JsonSchema, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export_to = "v2/")]
pub struct HcodeAutomationEventExportParams {
    #[ts(optional = nullable)]
    pub from_at: Option<i64>,
    #[ts(optional = nullable)]
    pub to_at: Option<i64>,
}

#[derive(Serialize, Deserialize, Debug, Clone, PartialEq, Eq, JsonSchema, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export_to = "v2/")]
pub struct HcodeAutomationLogEvent {
    pub event_id: String,
    pub job_id: String,
    pub kind: String,
    pub occurred_at: i64,
    pub thread_id: Option<String>,
    pub detail: String,
}

#[derive(Serialize, Deserialize, Debug, Clone, PartialEq, Eq, JsonSchema, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export_to = "v2/")]
pub struct HcodeAutomationEventExportResponse {
    pub events: Vec<HcodeAutomationLogEvent>,
}
