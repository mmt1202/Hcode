use std::io;

use codex_utils_cargo_bin::find_resource;
use pretty_assertions::assert_eq;

use crate::AppGalleryCheckStatus;
use crate::AppGalleryPreflight;
use crate::DeviceWorkflowAction;
use crate::DeviceWorkflowPlanner;

#[test]
fn audits_release_prerequisites_without_claiming_release_readiness() -> io::Result<()> {
    let root = fixture_path("analyzer_rich")?;

    let report = AppGalleryPreflight::new(&root).inspect()?;

    assert_eq!(report.release_ready, false);
    assert!(report.checks.iter().any(|check| {
        check.id == "app.identity" && check.status == AppGalleryCheckStatus::Passed
    }));
    assert!(report.checks.iter().any(|check| {
        check.id == "signing" && check.status == AppGalleryCheckStatus::NeedsExecution
    }));
    assert!(report.checks.iter().any(|check| {
        check.id == "package.artifact" && check.status == AppGalleryCheckStatus::NeedsExecution
    }));

    Ok(())
}

#[test]
fn creates_only_approval_bound_device_actions() -> io::Result<()> {
    let root = fixture_path("analyzer_rich")?;

    let workflow = DeviceWorkflowPlanner::new(&root).plan()?;

    assert_eq!(workflow.tool_status, "notChecked");
    assert_eq!(
        workflow.actions,
        vec![
            DeviceWorkflowAction::DiscoverTargets,
            DeviceWorkflowAction::StreamHilog,
        ]
    );
    assert!(workflow.artifact_path.is_none());
    assert_eq!(
        workflow.bundle_name.as_deref(),
        Some("com.example.analyzer")
    );
    assert_eq!(workflow.ability_name, None);

    Ok(())
}

fn fixture_path(name: &str) -> io::Result<std::path::PathBuf> {
    find_resource!("tests/fixtures").map(|path| path.join(name))
}
