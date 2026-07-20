use std::fs;
use std::path::PathBuf;

use codex_hcode_docs::DocsIndexOutcome;
use codex_hcode_docs::DocsSource;
use codex_hcode_docs::DocsUnavailableReason;
use codex_hcode_docs::LicenseMetadata;
use codex_hcode_docs::LocalDocsSearchOutcome;
use codex_hcode_docs::LocalDocsSearchRequest;
use codex_hcode_docs::load_local_docs_index;
use codex_hcode_docs::register_docs_source;
use codex_hcode_docs::search_local_docs;
use codex_hcode_docs::update_docs_source;
use pretty_assertions::assert_eq;

fn source(root: PathBuf) -> DocsSource {
    DocsSource {
        id: "local-sdk".to_owned(),
        root,
        label: "Local SDK".to_owned(),
        license: LicenseMetadata {
            identifier: "Apache-2.0".to_owned(),
            notice: Some("Copyright Example".to_owned()),
            source_url: Some("https://example.invalid/sdk".to_owned()),
        },
    }
}

#[test]
fn indexes_markdown_html_and_json_and_reuses_unchanged_documents() -> std::io::Result<()> {
    let fixture = tempfile::tempdir()?;
    let root = fixture.path().join("docs");
    let index = fixture.path().join("index");
    fs::create_dir_all(&root)?;
    fs::write(
        root.join("guide.md"),
        "# Ability Guide\n\nUse UIAbility lifecycle.",
    )?;
    fs::write(
        root.join("api.html"),
        "<html><title>ArkUI API</title><h1>Components</h1><p>Button component</p></html>",
    )?;
    fs::write(
        root.join("metadata.json"),
        r#"{"title":"SDK metadata","api":"router.pushUrl"}"#,
    )?;
    let DocsIndexOutcome::Available(first) = register_docs_source(&index, source(root.clone()))?
    else {
        panic!("index should be available")
    };
    assert_eq!(
        (first.indexed, first.reused, first.document_count),
        (3, 0, 3)
    );
    let DocsIndexOutcome::Available(second) = update_docs_source(&index, "local-sdk")? else {
        panic!("update should be available")
    };
    assert_eq!((second.indexed, second.reused, second.removed), (0, 3, 0));
    assert_eq!(
        load_local_docs_index(&index)?
            .expect("index exists")
            .documents
            .len(),
        3
    );
    Ok(())
}

#[test]
fn incremental_update_removes_deleted_documents_and_reports_match_location_and_license()
-> std::io::Result<()> {
    let fixture = tempfile::tempdir()?;
    let root = fixture.path().join("docs");
    let index = fixture.path().join("index");
    fs::create_dir_all(&root)?;
    fs::write(
        root.join("ability.md"),
        "# Ability\n\nfirst line\nUIAbility lifecycle details",
    )?;
    fs::write(root.join("old.md"), "# Old")?;
    register_docs_source(&index, source(root.clone()))?;
    fs::remove_file(root.join("old.md"))?;
    let DocsIndexOutcome::Available(report) = update_docs_source(&index, "local-sdk")? else {
        panic!("update should be available")
    };
    assert_eq!(report.removed, 1);
    let LocalDocsSearchOutcome::Available(results) =
        search_local_docs(&LocalDocsSearchRequest::new(&index, "UIAbility lifecycle").limit(5))?
    else {
        panic!("search should be available")
    };
    assert_eq!(results.len(), 1);
    assert_eq!(results[0].relative_path, "ability.md");
    assert_eq!(results[0].line, 1);
    assert!(results[0].column > 1);
    assert_eq!(results[0].license.identifier, "Apache-2.0");
    assert_eq!(
        results[0].license.notice.as_deref(),
        Some("Copyright Example")
    );
    Ok(())
}

#[test]
fn remote_missing_and_unindexed_sources_are_unavailable_without_network_access()
-> std::io::Result<()> {
    let fixture = tempfile::tempdir()?;
    let index = fixture.path().join("index");
    assert_eq!(
        register_docs_source(
            &index,
            source(PathBuf::from("https://example.invalid/docs"))
        )?,
        DocsIndexOutcome::Unavailable(DocsUnavailableReason::RemoteAccessUnsupported)
    );
    assert_eq!(
        register_docs_source(&index, source(fixture.path().join("missing")))?,
        DocsIndexOutcome::Unavailable(DocsUnavailableReason::SourceMissing)
    );
    assert_eq!(
        search_local_docs(&LocalDocsSearchRequest::new(&index, "Ability"))?,
        LocalDocsSearchOutcome::Unavailable(DocsUnavailableReason::IndexMissing)
    );
    Ok(())
}
