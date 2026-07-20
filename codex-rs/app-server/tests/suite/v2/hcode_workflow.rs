use std::fs;
use std::time::Duration;

use anyhow::Result;
use app_test_support::TestAppServer;
use app_test_support::to_response;
use codex_app_server_protocol::HcodeDiagnosticsSummarizeParams;
use codex_app_server_protocol::HcodeDiagnosticsSummarizeResponse;
use codex_app_server_protocol::HcodeMigrationBuildFeedbackParams;
use codex_app_server_protocol::HcodeMigrationBuildFeedbackResponse;
use codex_app_server_protocol::HcodeMigrationBuildStage;
use codex_app_server_protocol::HcodeMigrationGenerateParams;
use codex_app_server_protocol::HcodeMigrationGenerateResponse;
use codex_app_server_protocol::HcodeMigrationPlanParams;
use codex_app_server_protocol::HcodeMigrationPlanResponse;
use codex_app_server_protocol::HcodeProjectAnalyzeParams;
use codex_app_server_protocol::HcodeProjectAnalyzeResponse;
use codex_app_server_protocol::HcodeToolCommandStatus;
use codex_app_server_protocol::HcodeToolKind;
use codex_app_server_protocol::JSONRPCResponse;
use codex_app_server_protocol::RequestId;
use pretty_assertions::assert_eq;
use tempfile::TempDir;
use tokio::time::timeout;

const DEFAULT_TIMEOUT: Duration = Duration::from_secs(30);

#[tokio::test]
async fn analyze_hcode_project_returns_structure_counts_and_summary() -> Result<()> {
    let codex_home = TempDir::new()?;
    let mut mcp = TestAppServer::new(codex_home.path()).await?;
    timeout(DEFAULT_TIMEOUT, mcp.initialize()).await??;
    let project = harmony_project_fixture()?;

    let request_id = mcp
        .send_hcode_project_analyze_request(HcodeProjectAnalyzeParams {
            project_root: project.path().to_path_buf(),
        })
        .await?;
    let response: JSONRPCResponse = timeout(
        DEFAULT_TIMEOUT,
        mcp.read_stream_until_response_message(RequestId::Integer(request_id)),
    )
    .await??;
    let received: HcodeProjectAnalyzeResponse = to_response(response)?;

    assert!(received.is_harmony_project);
    assert_eq!(received.project_type, "harmonyApp");
    assert_eq!(received.module_count, 1);
    assert_eq!(received.page_count, 1);
    assert_eq!(received.component_count, 1);
    assert_eq!(received.api_file_count, 1);
    assert_eq!(received.state_file_count, 1);
    assert!(received.summary.contains("# HCode Harmony 项目分析报告"));
    Ok(())
}

#[tokio::test]
async fn summarize_hcode_diagnostics_returns_structured_issue_without_running_tools() -> Result<()>
{
    let codex_home = TempDir::new()?;
    let mut mcp = TestAppServer::new(codex_home.path()).await?;
    timeout(DEFAULT_TIMEOUT, mcp.initialize()).await??;

    let request_id = mcp
        .send_hcode_diagnostics_summarize_request(HcodeDiagnosticsSummarizeParams {
            tool: HcodeToolKind::Hvigor,
            status: HcodeToolCommandStatus::Failed,
            exit_code: Some(1),
            stdout: String::new(),
            stderr: "ArkTS:ERROR File: entry/src/main/ets/pages/Index.ets:12:5\nCannot find name 'routeInfo'.".to_owned(),
        })
        .await?;
    let response: JSONRPCResponse = timeout(
        DEFAULT_TIMEOUT,
        mcp.read_stream_until_response_message(RequestId::Integer(request_id)),
    )
    .await??;
    let received: HcodeDiagnosticsSummarizeResponse = to_response(response)?;

    assert_eq!(received.diagnostics.len(), 1);
    let diagnostic = &received.diagnostics[0];
    assert_eq!(diagnostic.tool, HcodeToolKind::Hvigor);
    assert_eq!(diagnostic.kind, "arkTsCompileError");
    assert_eq!(
        diagnostic.location.as_deref(),
        Some("entry/src/main/ets/pages/Index.ets:12:5")
    );
    assert_eq!(diagnostic.message, "Cannot find name 'routeInfo'.");
    assert!(received.summary.contains("# HCode Harmony 命令诊断摘要"));
    Ok(())
}

#[tokio::test]
async fn plan_hcode_migration_returns_mapping_counts_and_risks() -> Result<()> {
    let codex_home = TempDir::new()?;
    let mut mcp = TestAppServer::new(codex_home.path()).await?;
    timeout(DEFAULT_TIMEOUT, mcp.initialize()).await??;
    let source = mini_program_fixture()?;
    let target = source.path().join("harmony-target");

    let request_id = mcp
        .send_hcode_migration_plan_request(HcodeMigrationPlanParams {
            source_root: source.path().to_path_buf(),
            target_project: target,
        })
        .await?;
    let response: JSONRPCResponse = timeout(
        DEFAULT_TIMEOUT,
        mcp.read_stream_until_response_message(RequestId::Integer(request_id)),
    )
    .await??;
    let received: HcodeMigrationPlanResponse = to_response(response)?;

    assert_eq!(received.source_stack, "miniProgram");
    assert_eq!(received.risk_level, "medium");
    assert_eq!(received.page_mapping_count, 2);
    assert_eq!(received.route_mapping_count, 1);
    assert_eq!(received.task_count, 4);
    assert!(received.risks.contains(&"manualResourceReview".to_owned()));
    assert!(received.summary.contains("# HCode 迁移复刻报告"));
    Ok(())
}

#[tokio::test]
async fn generate_hcode_migration_returns_skeleton_files_for_approval() -> Result<()> {
    let codex_home = TempDir::new()?;
    let mut mcp = TestAppServer::new(codex_home.path()).await?;
    timeout(DEFAULT_TIMEOUT, mcp.initialize()).await??;
    let source = mini_program_fixture()?;
    let target = source.path().join("harmony-target");

    let request_id = mcp
        .send_hcode_migration_generate_request(HcodeMigrationGenerateParams {
            source_root: source.path().to_path_buf(),
            target_project: target,
        })
        .await?;
    let response: JSONRPCResponse = timeout(
        DEFAULT_TIMEOUT,
        mcp.read_stream_until_response_message(RequestId::Integer(request_id)),
    )
    .await??;
    let received: HcodeMigrationGenerateResponse = to_response(response)?;

    assert_eq!(received.file_count, received.files.len());
    assert!(received.file_count >= 2);

    let page_file = received
        .files
        .iter()
        .find(|f| f.target_path.ends_with("pages/index.ets"))
        .expect("page skeleton should be generated");
    assert!(page_file.content.contains("@Entry"));
    assert!(page_file.content.contains("struct index"));

    let route_file = received
        .files
        .iter()
        .find(|f| f.target_path.ends_with("main_pages.json"))
        .expect("route skeleton should be generated");
    // Regression guard: the route list must reflect the actual migrated page
    // stems ("index"), not the route mapping's own literal "main_pages" stem.
    assert!(route_file.content.contains("\"pages/index\""));
    assert!(!route_file.content.contains("\"pages/main_pages\""));

    Ok(())
}

#[tokio::test]
async fn migration_build_feedback_returns_patch_candidates_without_execution_or_writes()
-> Result<()> {
    let codex_home = TempDir::new()?;
    let mut mcp = TestAppServer::new(codex_home.path()).await?;
    timeout(DEFAULT_TIMEOUT, mcp.initialize()).await??;
    let source = mini_program_fixture()?;
    let target = source.path().join("harmony-target");
    let stale_page = target.join("entry/src/main/ets/pages/index.ets");
    fs::create_dir_all(stale_page.parent().expect("fixture path has parent"))?;
    fs::write(&stale_page, "stale")?;

    let request_id = mcp
        .send_hcode_migration_build_feedback_request(HcodeMigrationBuildFeedbackParams {
            source_root: source.path().to_path_buf(),
            target_project: target,
            stage: HcodeMigrationBuildStage::Compile,
            exit_code: Some(1),
            stdout: String::new(),
            stderr: "ArkTS ERROR entry/src/main/ets/pages/index.ets:4: unknown symbol".to_owned(),
        })
        .await?;
    let response: JSONRPCResponse = timeout(
        DEFAULT_TIMEOUT,
        mcp.read_stream_until_response_message(RequestId::Integer(request_id)),
    )
    .await??;
    let received: HcodeMigrationBuildFeedbackResponse = to_response(response)?;

    assert!(!received.succeeded);
    assert!(!received.commands_executed);
    assert!(!received.writes_applied);
    assert_eq!(received.patch_candidates.len(), 1);
    assert_eq!(fs::read_to_string(stale_page)?, "stale");
    Ok(())
}

fn harmony_project_fixture() -> Result<TempDir> {
    let fixture = TempDir::new()?;
    let root = fixture.path();
    fs::write(root.join("build-profile.json5"), "{}")?;
    fs::write(root.join("hvigorfile.ts"), "export default {}")?;
    fs::create_dir_all(root.join("entry/src/main/ets/pages"))?;
    fs::create_dir_all(root.join("entry/src/main/ets/components"))?;
    fs::create_dir_all(root.join("entry/src/main/ets/api"))?;
    fs::create_dir_all(root.join("entry/src/main/ets/state"))?;
    fs::create_dir_all(root.join("entry/src/main/resources/base/profile"))?;
    fs::write(
        root.join("entry/src/main/module.json5"),
        r#"{"module":{"type":"entry"}}"#,
    )?;
    fs::write(root.join("entry/src/main/ets/pages/Index.ets"), "@Entry")?;
    fs::write(
        root.join("entry/src/main/ets/components/UserCard.ets"),
        "@Component",
    )?;
    fs::write(root.join("entry/src/main/ets/api/userApi.ets"), "export {}")?;
    fs::write(
        root.join("entry/src/main/ets/state/appState.ets"),
        "export {}",
    )?;
    fs::write(
        root.join("entry/src/main/resources/base/profile/main_pages.json"),
        "{}",
    )?;
    Ok(fixture)
}

fn mini_program_fixture() -> Result<TempDir> {
    let fixture = TempDir::new()?;
    let root = fixture.path();
    fs::write(root.join("app.json"), r#"{"pages":["pages/index/index"]}"#)?;
    fs::create_dir_all(root.join("pages/index"))?;
    fs::create_dir_all(root.join("assets"))?;
    fs::write(root.join("pages/index/index.wxml"), "<view />")?;
    fs::write(root.join("pages/index/index.js"), "Page({})")?;
    fs::write(root.join("assets/logo.png"), "fake image")?;
    Ok(fixture)
}
