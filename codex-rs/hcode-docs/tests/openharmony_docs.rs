use std::fs;

use codex_hcode_docs::OpenHarmonyDocsIndex;
use codex_hcode_docs::OpenHarmonyDocsIndexRequest;
use codex_hcode_docs::OpenHarmonyDocsSearchRequest;
use codex_hcode_docs::OpenHarmonyDocsSyncAction;
use codex_hcode_docs::OpenHarmonyDocsSyncRequest;
use codex_hcode_docs::index_openharmony_docs;
use codex_hcode_docs::plan_openharmony_docs_sync;
use codex_hcode_docs::search_openharmony_docs;
use pretty_assertions::assert_eq;

#[test]
fn indexes_markdown_docs_without_image_content_and_links() -> std::io::Result<()> {
    let fixture = tempfile::tempdir()?;
    let source = fixture.path().join("openharmony-docs");
    let output = fixture.path().join("openharmony-index");
    let doc = source
        .join("zh-cn")
        .join("application-dev")
        .join("quick-start")
        .join("start-with-ets-stage.md");
    fs::create_dir_all(doc.parent().expect("doc has parent"))?;
    fs::write(
        &doc,
        concat!(
            "# Stage 模型快速入门\n",
            "\n",
            "![pipeline](figures/stage.png)\n",
            "\n",
            "本文介绍 ArkTS 应用入口和 AbilityStage。\n",
            "\n",
            "## UIAbility 生命周期\n",
            "\n",
            "使用 UIAbility 管理页面。\n",
            "\n",
            "![lifecycle](../figures/lifecycle.png)\n",
            "\n",
            "### Want 参数\n",
            "\n",
            "支持 router 与 ability 参数传递。\n",
        ),
    )?;
    fs::write(source.join("README.txt"), "not markdown")?;

    let report = index_openharmony_docs(
        &OpenHarmonyDocsIndexRequest::new(&source, &output)
            .source_repository("https://gitee.com/openharmony/docs")
            .source_commit("abc123"),
    )?;

    assert_eq!(report.documents_indexed, 1);
    assert_eq!(report.image_references_removed, 2);

    let index = OpenHarmonyDocsIndex::load(&output)?;
    assert_eq!(index.documents.len(), 1);
    let entry = &index.documents[0];
    assert_eq!(
        entry.relative_path,
        "zh-cn/application-dev/quick-start/start-with-ets-stage.md"
    );
    assert_eq!(entry.title, "Stage 模型快速入门");
    assert_eq!(
        entry.headings,
        vec!["Stage 模型快速入门", "UIAbility 生命周期", "Want 参数"]
    );
    assert_eq!(entry.source_commit.as_deref(), Some("abc123"));
    assert_eq!(
        entry.source_url,
        "https://gitee.com/openharmony/docs/blob/abc123/zh-cn/application-dev/quick-start/start-with-ets-stage.md"
    );
    assert!(entry.keywords.contains(&"ArkTS".to_owned()));
    assert!(entry.keywords.contains(&"UIAbility".to_owned()));
    assert!(entry.snippet.contains("AbilityStage"));
    assert!(!entry.snippet.contains("!["));
    assert!(!entry.snippet.contains(".png"));

    Ok(())
}

#[test]
fn search_ranks_matching_docs_from_index() -> std::io::Result<()> {
    let fixture = tempfile::tempdir()?;
    let source = fixture.path().join("openharmony-docs");
    let output = fixture.path().join("openharmony-index");
    let ability_doc = source.join("zh-cn/application-dev/application-models/uiability.md");
    let media_doc = source.join("zh-cn/media/video-playback.md");
    fs::create_dir_all(ability_doc.parent().expect("doc has parent"))?;
    fs::create_dir_all(media_doc.parent().expect("doc has parent"))?;
    fs::write(
        &ability_doc,
        "# UIAbility 生命周期\n\nWant 参数用于跨 Ability 传递页面启动信息。\n",
    )?;
    fs::write(
        &media_doc,
        "# 视频播放\n\nAVPlayer 用于媒体播放和首帧控制。\n",
    )?;
    index_openharmony_docs(
        &OpenHarmonyDocsIndexRequest::new(&source, &output)
            .source_repository("https://gitee.com/openharmony/docs"),
    )?;

    let report = search_openharmony_docs(
        &OpenHarmonyDocsSearchRequest::new(&output, "UIAbility Want").limit(5),
    )?;

    assert_eq!(report.query, "UIAbility Want");
    assert_eq!(report.results.len(), 1);
    assert_eq!(report.results[0].entry.title, "UIAbility 生命周期");
    assert_eq!(
        report.results[0].entry.relative_path,
        "zh-cn/application-dev/application-models/uiability.md"
    );
    assert!(report.results[0].score > 0);
    assert_eq!(
        report.results[0].matched_terms,
        vec!["UIAbility".to_owned(), "Want".to_owned()]
    );

    Ok(())
}

#[test]
fn sync_plan_clones_missing_target_and_pulls_existing_repo() -> std::io::Result<()> {
    let fixture = tempfile::tempdir()?;
    let target = fixture.path().join("external").join("openharmony-docs");

    let clone_plan = plan_openharmony_docs_sync(
        &OpenHarmonyDocsSyncRequest::new(&target)
            .repository("https://gitee.com/openharmony/docs")
            .branch("master"),
    );

    assert_eq!(clone_plan.action, OpenHarmonyDocsSyncAction::Clone);
    assert_eq!(
        clone_plan.command,
        vec![
            "git",
            "clone",
            "--depth",
            "1",
            "--branch",
            "master",
            "https://gitee.com/openharmony/docs",
            &target.display().to_string(),
        ]
    );

    fs::create_dir_all(target.join(".git"))?;
    let pull_plan = plan_openharmony_docs_sync(
        &OpenHarmonyDocsSyncRequest::new(&target)
            .repository("https://gitee.com/openharmony/docs")
            .branch("master"),
    );

    assert_eq!(pull_plan.action, OpenHarmonyDocsSyncAction::Pull);
    assert_eq!(
        pull_plan.command,
        vec![
            "git",
            "-C",
            &target.display().to_string(),
            "pull",
            "--ff-only",
            "origin",
            "master",
        ]
    );

    Ok(())
}
