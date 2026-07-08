use std::time::Duration;

use anyhow::Result;
use app_test_support::TestAppServer;
use app_test_support::to_response;
use codex_app_server_protocol::HcodeDocsIndexSummaryParams;
use codex_app_server_protocol::HcodeDocsIndexSummaryResponse;
use codex_app_server_protocol::HcodeDocsSearchParams;
use codex_app_server_protocol::HcodeDocsSearchResponse;
use codex_app_server_protocol::JSONRPCResponse;
use codex_app_server_protocol::RequestId;
use pretty_assertions::assert_eq;
use tempfile::TempDir;
use tokio::time::timeout;

const DEFAULT_TIMEOUT: Duration = Duration::from_secs(30);

#[tokio::test]
async fn summarize_hcode_docs_index_reports_source_and_document_count() -> Result<()> {
    let codex_home = TempDir::new()?;
    let mut mcp = TestAppServer::new(codex_home.path()).await?;
    timeout(DEFAULT_TIMEOUT, mcp.initialize()).await??;

    let request_id = mcp
        .send_hcode_docs_index_summary_request(HcodeDocsIndexSummaryParams {
            index_json: sample_index_json(),
        })
        .await?;
    let response: JSONRPCResponse = timeout(
        DEFAULT_TIMEOUT,
        mcp.read_stream_until_response_message(RequestId::Integer(request_id)),
    )
    .await??;
    let received: HcodeDocsIndexSummaryResponse = to_response(response)?;

    assert_eq!(
        received.source_repository,
        "https://gitee.com/openharmony/docs"
    );
    assert_eq!(received.source_commit.as_deref(), Some("abc123"));
    assert_eq!(received.document_count, 2);
    Ok(())
}

#[tokio::test]
async fn search_hcode_docs_index_returns_ranked_matches_without_image_content() -> Result<()> {
    let codex_home = TempDir::new()?;
    let mut mcp = TestAppServer::new(codex_home.path()).await?;
    timeout(DEFAULT_TIMEOUT, mcp.initialize()).await??;

    let request_id = mcp
        .send_hcode_docs_search_request(HcodeDocsSearchParams {
            index_json: sample_index_json(),
            query: "UIAbility Want".to_owned(),
            limit: Some(5),
        })
        .await?;
    let response: JSONRPCResponse = timeout(
        DEFAULT_TIMEOUT,
        mcp.read_stream_until_response_message(RequestId::Integer(request_id)),
    )
    .await??;
    let received: HcodeDocsSearchResponse = to_response(response)?;

    assert_eq!(received.query, "UIAbility Want");
    assert_eq!(received.results.len(), 1);
    let result = &received.results[0];
    assert_eq!(result.title, "UIAbility 生命周期");
    assert_eq!(
        result.relative_path,
        "zh-cn/application-dev/application-models/uiability.md"
    );
    assert_eq!(
        result.source_url,
        "https://gitee.com/openharmony/docs/blob/abc123/zh-cn/application-dev/application-models/uiability.md"
    );
    assert_eq!(
        result.matched_terms,
        vec!["UIAbility".to_owned(), "Want".to_owned()]
    );
    assert!(result.score > 0);
    assert!(!serde_json::to_string(&received)?.contains(".png"));
    assert!(!serde_json::to_string(&received)?.contains("!["));
    Ok(())
}

fn sample_index_json() -> String {
    r#"
{
  "sourceRepository": "https://gitee.com/openharmony/docs",
  "sourceCommit": "abc123",
  "documents": [
    {
      "relativePath": "zh-cn/application-dev/application-models/uiability.md",
      "title": "UIAbility 生命周期",
      "headings": ["UIAbility 生命周期", "Want 参数"],
      "keywords": ["UIAbility", "Want", "AbilityStage"],
      "snippet": "Want 参数用于跨 Ability 传递页面启动信息。",
      "sourceRepository": "https://gitee.com/openharmony/docs",
      "sourceCommit": "abc123",
      "sourceUrl": "https://gitee.com/openharmony/docs/blob/abc123/zh-cn/application-dev/application-models/uiability.md"
    },
    {
      "relativePath": "zh-cn/media/video-playback.md",
      "title": "视频播放",
      "headings": ["视频播放", "AVPlayer"],
      "keywords": ["AVPlayer", "首帧", "视频"],
      "snippet": "AVPlayer 用于媒体播放和首帧控制。",
      "sourceRepository": "https://gitee.com/openharmony/docs",
      "sourceCommit": "abc123",
      "sourceUrl": "https://gitee.com/openharmony/docs/blob/abc123/zh-cn/media/video-playback.md"
    }
  ]
}
"#
    .to_owned()
}
