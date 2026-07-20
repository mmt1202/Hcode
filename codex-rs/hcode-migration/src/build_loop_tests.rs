use std::fs;
use std::io;
use std::path::PathBuf;

use pretty_assertions::assert_eq;

use super::MigrationBuildFeedbackAnalyzer;
use crate::MigrationBuildStage;
use crate::MigrationContentEncoding;
use crate::MigrationPatchCandidate;
use crate::MigrationPatchKind;

#[test]
fn external_build_feedback_returns_changed_generated_file_as_patch_candidate() -> io::Result<()> {
    let target = tempfile::tempdir()?;
    let relative = PathBuf::from("entry/src/main/ets/pages/Index.ets");
    let current = target.path().join(&relative);
    fs::create_dir_all(current.parent().expect("fixture path has parent"))?;
    fs::write(&current, "stale")?;
    let generated = vec![MigrationPatchCandidate {
        target_path: relative.clone(),
        source_path: None,
        kind: MigrationPatchKind::CreateText,
        encoding: MigrationContentEncoding::Utf8,
        content: "canonical".to_owned(),
        requirement_ids: vec!["MIG-011".to_owned()],
    }];
    let feedback = MigrationBuildFeedbackAnalyzer::analyze(
        MigrationBuildStage::Compile,
        Some(1),
        "",
        "ArkTS ERROR entry/src/main/ets/pages/Index.ets:12: unknown name",
    );

    let candidates = MigrationBuildFeedbackAnalyzer::repair_patch_candidates(
        target.path(),
        &generated,
        &feedback,
    )?;

    assert_eq!(candidates.len(), 1);
    assert_eq!(candidates[0].target_path, relative);
    assert_eq!(candidates[0].content, "canonical");
    assert!(
        candidates[0]
            .requirement_ids
            .contains(&"MIG-018".to_owned())
    );
    assert_eq!(fs::read_to_string(current)?, "stale");
    Ok(())
}
