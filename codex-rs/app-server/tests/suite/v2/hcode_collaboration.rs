use std::time::Duration;

use anyhow::Result;
use app_test_support::TestAppServer;
use app_test_support::to_response;
use codex_app_server_protocol::HcodeCollaborationReadResponse;
use codex_app_server_protocol::HcodeCollaborationRejectionCode;
use codex_app_server_protocol::HcodeCollaborationRemoteTaskStatus;
use codex_app_server_protocol::JSONRPCResponse;
use codex_app_server_protocol::RequestId;
use pretty_assertions::assert_eq;
use serde_json::json;
use tempfile::TempDir;
use tokio::time::timeout;

const DEFAULT_TIMEOUT: Duration = Duration::from_secs(30);

async fn request(
    app_server: &mut TestAppServer,
    method: &str,
    params: serde_json::Value,
) -> Result<HcodeCollaborationReadResponse> {
    let request_id = app_server.send_raw_request(method, Some(params)).await?;
    let response: JSONRPCResponse = timeout(
        DEFAULT_TIMEOUT,
        app_server.read_stream_until_response_message(RequestId::Integer(request_id)),
    )
    .await??;
    to_response(response)
}

#[tokio::test]
async fn collaboration_six_method_flow_uses_existing_runtime_boundary() -> Result<()> {
    let codex_home = TempDir::new()?;
    let mut app_server = TestAppServer::new(codex_home.path()).await?;
    timeout(DEFAULT_TIMEOUT, app_server.initialize()).await??;

    let created = request(
        &mut app_server,
        "hcodeCollaboration/team/create",
        json!({
            "actorId": "owner",
            "teamId": "team-1",
            "name": "HCode Team",
            "enterpriseRuntimeEnabled": true,
            "now": 100
        }),
    )
    .await?;
    assert_eq!(created.rejection, None);

    let member_added = request(
        &mut app_server,
        "hcodeCollaboration/member/add",
        json!({
            "actorId": "owner",
            "teamId": "team-1",
            "memberActorId": "approver",
            "role": "approver",
            "now": 101
        }),
    )
    .await?;
    assert_eq!(member_added.members.len(), 2);

    let task_created = request(
        &mut app_server,
        "hcodeCollaboration/remoteTask/create",
        json!({
            "actorId": "owner",
            "teamId": "team-1",
            "taskId": "task-1",
            "threadId": "thread-1",
            "runtimeDescription": "Continue through the existing Codex runtime",
            "now": 102
        }),
    )
    .await?;
    assert_eq!(
        task_created.remote_tasks[0].status,
        HcodeCollaborationRemoteTaskStatus::RuntimeRequired
    );

    let approval_created = request(
        &mut app_server,
        "hcodeCollaboration/approval/create",
        json!({
            "actorId": "owner",
            "teamId": "team-1",
            "approvalId": "approval-1",
            "threadId": "thread-1",
            "summary": "Apply the existing runtime action",
            "now": 103
        }),
    )
    .await?;
    assert_eq!(approval_created.approvals.len(), 1);

    let approval_resolved = request(
        &mut app_server,
        "hcodeCollaboration/approval/resolve",
        json!({
            "actorId": "approver",
            "teamId": "team-1",
            "approvalId": "approval-1",
            "approved": true,
            "now": 104
        }),
    )
    .await?;
    assert_eq!(
        approval_resolved.approvals[0].resolved_by.as_deref(),
        Some("approver")
    );

    let read = request(
        &mut app_server,
        "hcodeCollaboration/read",
        json!({"teamId": "team-1", "actorId": "owner"}),
    )
    .await?;
    assert_eq!(read, approval_resolved);
    Ok(())
}

#[tokio::test]
async fn enterprise_disabled_rejects_runtime_mutation_and_keeps_safe_snapshot() -> Result<()> {
    let codex_home = TempDir::new()?;
    let mut app_server = TestAppServer::new(codex_home.path()).await?;
    timeout(DEFAULT_TIMEOUT, app_server.initialize()).await??;

    request(
        &mut app_server,
        "hcodeCollaboration/team/create",
        json!({
            "actorId": "owner",
            "teamId": "team-disabled",
            "name": "Disabled Team",
            "enterpriseRuntimeEnabled": false,
            "now": 200
        }),
    )
    .await?;
    let rejected = request(
        &mut app_server,
        "hcodeCollaboration/remoteTask/create",
        json!({
            "actorId": "owner",
            "teamId": "team-disabled",
            "taskId": "task-rejected",
            "threadId": "thread-1",
            "runtimeDescription": "Must not create another Agent or exec path",
            "now": 201
        }),
    )
    .await?;

    assert_eq!(rejected.available, true);
    assert_eq!(
        rejected.rejection.as_ref().map(|value| value.code),
        Some(HcodeCollaborationRejectionCode::EnterpriseRuntimeDisabled)
    );
    assert_eq!(
        rejected.rejection.as_ref().map(|value| value.retryable),
        Some(false)
    );
    assert!(rejected.remote_tasks.is_empty());
    assert_eq!(
        rejected.team.as_ref().map(|team| team.id.as_str()),
        Some("team-disabled")
    );
    Ok(())
}
