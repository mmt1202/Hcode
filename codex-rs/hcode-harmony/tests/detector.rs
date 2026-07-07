use std::io;

use codex_hcode_harmony::DetectedFeature;
use codex_hcode_harmony::DetectionWarning;
use codex_hcode_harmony::HarmonyModuleInfo;
use codex_hcode_harmony::ProjectDetector;
use codex_hcode_harmony::ProjectInfo;
use codex_hcode_harmony::ProjectType;
use codex_utils_cargo_bin::find_resource;
use pretty_assertions::assert_eq;

#[test]
fn detects_non_harmony_project() -> io::Result<()> {
    let info = detect_fixture("non_harmony")?;

    assert_eq!(
        info,
        ProjectInfo {
            is_harmony_project: false,
            project_root: fixture_path("non_harmony")?,
            project_type: ProjectType::Unknown,
            modules: vec![],
            entry_module: None,
            arkts_roots: vec![],
            build_files: vec![],
            manifest_files: vec![],
            package_files: vec![],
            detected_features: vec![],
            warnings: vec![],
        }
    );
    Ok(())
}

#[test]
fn detects_standard_entry_harmony_app() -> io::Result<()> {
    let root = fixture_path("standard_entry")?;
    let info = ProjectDetector::new(&root).detect()?;

    assert_eq!(
        info,
        ProjectInfo {
            is_harmony_project: true,
            project_root: root.clone(),
            project_type: ProjectType::HarmonyApp,
            modules: vec![HarmonyModuleInfo {
                name: "entry".to_owned(),
                path: root.join("entry"),
                module_type: ProjectType::HarmonyApp,
                module_json: Some(root.join("entry/src/main/module.json5")),
                arkts_root: Some(root.join("entry/src/main/ets")),
            }],
            entry_module: Some("entry".to_owned()),
            arkts_roots: vec![root.join("entry/src/main/ets")],
            build_files: vec![root.join("build-profile.json5"), root.join("hvigorfile.ts"),],
            manifest_files: vec![root.join("entry/src/main/module.json5")],
            package_files: vec![],
            detected_features: vec![
                DetectedFeature::BuildProfile,
                DetectedFeature::HvigorFile,
                DetectedFeature::EntryModule,
                DetectedFeature::ModuleManifest,
                DetectedFeature::ArkTsRoot,
            ],
            warnings: vec![],
        }
    );
    Ok(())
}

#[test]
fn detects_app_scope_manifest() -> io::Result<()> {
    let info = detect_fixture("app_scope")?;

    assert_eq!(info.project_type, ProjectType::HarmonyApp);
    assert_eq!(info.entry_module.as_deref(), Some("entry"));
    assert_eq!(
        info.package_files,
        vec![fixture_path("app_scope")?.join("AppScope/app.json5")]
    );
    assert!(
        info.detected_features
            .contains(&DetectedFeature::AppScopeManifest)
    );
    Ok(())
}

#[test]
fn detects_oh_package_file() -> io::Result<()> {
    let info = detect_fixture("oh_package")?;

    assert_eq!(info.project_type, ProjectType::HarmonyApp);
    assert_eq!(
        info.package_files,
        vec![fixture_path("oh_package")?.join("oh-package.json5")]
    );
    assert!(info.detected_features.contains(&DetectedFeature::OhPackage));

    Ok(())
}

#[test]
fn detects_multi_module_workspace() -> io::Result<()> {
    let root = fixture_path("multi_module")?;
    let info = ProjectDetector::new(&root).detect()?;

    assert_eq!(info.project_type, ProjectType::MixedHarmonyWorkspace);
    assert_eq!(info.entry_module.as_deref(), Some("entry"));
    assert_eq!(info.modules.len(), 3);
    assert!(
        info.detected_features
            .contains(&DetectedFeature::MultiModule)
    );
    assert_eq!(
        info.modules,
        vec![
            HarmonyModuleInfo {
                name: "entry".to_owned(),
                path: root.join("entry"),
                module_type: ProjectType::HarmonyApp,
                module_json: Some(root.join("entry/src/main/module.json5")),
                arkts_root: Some(root.join("entry/src/main/ets")),
            },
            HarmonyModuleInfo {
                name: "feature".to_owned(),
                path: root.join("feature"),
                module_type: ProjectType::HarmonyApp,
                module_json: Some(root.join("feature/src/main/module.json5")),
                arkts_root: Some(root.join("feature/src/main/ets")),
            },
            HarmonyModuleInfo {
                name: "shared".to_owned(),
                path: root.join("shared"),
                module_type: ProjectType::HspModule,
                module_json: Some(root.join("shared/src/main/module.json5")),
                arkts_root: Some(root.join("shared/src/main/ets")),
            },
        ]
    );
    Ok(())
}

#[test]
fn flags_missing_key_files_for_suspicious_project() -> io::Result<()> {
    let root = fixture_path("suspicious_missing_key")?;
    let info = ProjectDetector::new(&root).detect()?;

    assert_eq!(info.project_type, ProjectType::HarmonyApp);
    assert_eq!(info.entry_module.as_deref(), Some("entry"));
    assert_eq!(
        info.warnings,
        vec![
            DetectionWarning::MissingProjectBuildFile,
            DetectionWarning::MissingModuleManifest,
        ]
    );
    Ok(())
}

#[test]
fn detects_openharmony_style_layout() -> io::Result<()> {
    let root = fixture_path("openharmony")?;
    let info = ProjectDetector::new(&root).detect()?;

    assert_eq!(info.project_type, ProjectType::OpenHarmonyApp);
    assert!(info.modules.is_empty());
    assert!(
        info.detected_features
            .contains(&DetectedFeature::OpenHarmonyLayout)
    );
    assert!(info.detected_features.contains(&DetectedFeature::OhPackage));
    assert_eq!(info.package_files, vec![root.join("oh-package.json5")]);
    Ok(())
}

#[test]
fn detects_har_library_project() -> io::Result<()> {
    let root = fixture_path("har_library")?;
    let info = ProjectDetector::new(&root).detect()?;

    assert_eq!(info.project_type, ProjectType::HarLibrary);
    assert_eq!(
        info.modules,
        vec![HarmonyModuleInfo {
            name: "har_library".to_owned(),
            path: root.clone(),
            module_type: ProjectType::HarLibrary,
            module_json: Some(root.join("src/main/module.json5")),
            arkts_root: Some(root.join("src/main/ets")),
        }]
    );
    assert!(info.detected_features.contains(&DetectedFeature::HarModule));
    Ok(())
}

#[test]
fn detects_hsp_module_project() -> io::Result<()> {
    let root = fixture_path("hsp_module")?;
    let info = ProjectDetector::new(&root).detect()?;

    assert_eq!(info.project_type, ProjectType::HspModule);
    assert_eq!(
        info.modules,
        vec![HarmonyModuleInfo {
            name: "hsp_module".to_owned(),
            path: root.clone(),
            module_type: ProjectType::HspModule,
            module_json: Some(root.join("src/main/module.json5")),
            arkts_root: Some(root.join("src/main/ets")),
        }]
    );
    assert!(info.detected_features.contains(&DetectedFeature::HspModule));
    Ok(())
}

#[test]
fn supports_windows_style_root_paths() -> io::Result<()> {
    let root = fixture_path("windows_path_compat")?;
    let raw = root.display().to_string().replace('/', r"\");
    let info = ProjectDetector::new(raw).detect()?;

    assert_eq!(info.project_type, ProjectType::HarmonyApp);
    assert_eq!(info.entry_module.as_deref(), Some("entry"));
    Ok(())
}

fn detect_fixture(name: &str) -> io::Result<ProjectInfo> {
    let root = fixture_path(name)?;
    ProjectDetector::new(root).detect()
}

fn fixture_path(name: &str) -> io::Result<std::path::PathBuf> {
    find_resource!("tests/fixtures").map(|path| path.join(name))
}
