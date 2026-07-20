use std::time::Duration;

use anyhow::Result;
use app_test_support::TestAppServer;
use app_test_support::to_response;
use codex_app_server_protocol::HcodeToolAction;
use codex_app_server_protocol::HcodeToolDetectionStatus;
use codex_app_server_protocol::HcodeToolKind;
use codex_app_server_protocol::HcodeToolsBuildCommandParams;
use codex_app_server_protocol::HcodeToolsBuildCommandResponse;
use codex_app_server_protocol::HcodeToolsDetectParams;
use codex_app_server_protocol::HcodeToolsDetectResponse;
use codex_app_server_protocol::JSONRPCError;
use codex_app_server_protocol::JSONRPCResponse;
use codex_app_server_protocol::RequestId;
use pretty_assertions::assert_eq;
use tempfile::TempDir;
use tokio::time::timeout;

const DEFAULT_TIMEOUT: Duration = Duration::from_secs(30);

#[tokio::test]
async fn detect_hcode_tools_reports_missing_when_candidate_paths_are_empty() -> Result<()> {
    let codex_home = TempDir::new()?;
    let mut mcp = TestAppServer::new(codex_home.path()).await?;
    timeout(DEFAULT_TIMEOUT, mcp.initialize()).await??;
    let workspace = TempDir::new()?;

    let request_id = mcp
        .send_hcode_tools_detect_request(HcodeToolsDetectParams {
            workspace_root: workspace.path().to_path_buf(),
            candidate_paths: Some(Vec::new()),
        })
        .await?;
    let response: JSONRPCResponse = timeout(
        DEFAULT_TIMEOUT,
        mcp.read_stream_until_response_message(RequestId::Integer(request_id)),
    )
    .await??;
    let received: HcodeToolsDetectResponse = to_response(response)?;

    assert_eq!(received.reports.len(), 4);
    assert!(
        received
            .reports
            .iter()
            .all(|report| report.status == HcodeToolDetectionStatus::Missing)
    );
    assert!(received.summary.contains("Harmony"));
    Ok(())
}

#[tokio::test]
async fn build_hcode_tools_command_returns_argv_for_client_side_command_exec() -> Result<()> {
    let codex_home = TempDir::new()?;
    let mut mcp = TestAppServer::new(codex_home.path()).await?;
    timeout(DEFAULT_TIMEOUT, mcp.initialize()).await??;
    let workspace = TempDir::new()?;

    let request_id = mcp
        .send_hcode_tools_build_command_request(HcodeToolsBuildCommandParams {
            workspace_root: workspace.path().to_path_buf(),
            action: HcodeToolAction::HvigorBuild {
                task: "assembleHap".to_owned(),
            },
        })
        .await?;
    let response: JSONRPCResponse = timeout(
        DEFAULT_TIMEOUT,
        mcp.read_stream_until_response_message(RequestId::Integer(request_id)),
    )
    .await??;
    let received: HcodeToolsBuildCommandResponse = to_response(response)?;

    assert_eq!(received.tool, HcodeToolKind::Hvigor);
    assert!(received.program.ends_with("hvigor"));
    assert!(received.args.iter().any(|arg| arg == "assembleHap"));
    assert!(!received.action_description.is_empty());
    Ok(())
}

#[tokio::test]
async fn build_hcode_tools_command_rejects_unsafe_action_before_exec() -> Result<()> {
    let codex_home = TempDir::new()?;
    let mut mcp = TestAppServer::new(codex_home.path()).await?;
    timeout(DEFAULT_TIMEOUT, mcp.initialize()).await??;
    let workspace = TempDir::new()?;
    std::fs::write(workspace.path().join("hvigorw"), "")?;

    let request_id = mcp
        .send_hcode_tools_build_command_request(HcodeToolsBuildCommandParams {
            workspace_root: workspace.path().to_path_buf(),
            action: HcodeToolAction::HvigorBuild {
                task: "-unsafe".to_owned(),
            },
        })
        .await?;
    let error: JSONRPCError = timeout(
        DEFAULT_TIMEOUT,
        mcp.read_stream_until_error_message(RequestId::Integer(request_id)),
    )
    .await??;

    assert!(error.error.message.contains("不安全"));
    Ok(())
}
