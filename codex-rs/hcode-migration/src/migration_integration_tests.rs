use std::io;

use pretty_assertions::assert_eq;

use super::MigrationAnalyzer;
use super::MigrationRisk;
use super::MigrationRiskLevel;
use super::SourceFeature;
use super::SourceStack;
use super::generate_migration_patch_candidates;

#[test]
fn analyzes_each_supported_source_stack_and_only_returns_patch_candidates() -> io::Result<()> {
    let fixture = tempfile::tempdir()?;
    let target = fixture.path().join("harmony-target");

    let cases = [
        (
            "android",
            SourceStack::Android,
            MigrationRiskLevel::High,
            MigrationRisk::NativePlatformApis,
            vec![
                ("app/src/main/AndroidManifest.xml", "<manifest />"),
                (
                    "app/src/main/java/demo/activity/MainActivity.kt",
                    "class MainActivity",
                ),
            ],
        ),
        (
            "react-native",
            SourceStack::ReactNative,
            MigrationRiskLevel::Medium,
            MigrationRisk::CrossPlatformBridge,
            vec![
                (
                    "package.json",
                    r#"{\"dependencies\":{\"react-native\":\"0.75\"}}"#,
                ),
                (
                    "src/screens/Home.tsx",
                    "export function Home() { return null; }",
                ),
            ],
        ),
        (
            "flutter",
            SourceStack::Flutter,
            MigrationRiskLevel::Medium,
            MigrationRisk::CrossPlatformBridge,
            vec![
                ("pubspec.yaml", "name: example"),
                ("lib/main.dart", "void main() {}"),
                ("lib/pages/home.dart", "class HomePage {}"),
            ],
        ),
        (
            "mini-program",
            SourceStack::MiniProgram,
            MigrationRiskLevel::Medium,
            MigrationRisk::ManualResourceReview,
            vec![
                ("app.json", r#"{\"pages\":[\"pages/index/index\"]}"#),
                ("pages/index/index.wxml", "<view />"),
                ("assets/logo.png", "not-an-image-fixture"),
            ],
        ),
        (
            "web-h5",
            SourceStack::WebH5,
            MigrationRiskLevel::Medium,
            MigrationRisk::MissingRouteMap,
            vec![
                ("package.json", r#"{\"name\":\"web\"}"#),
                ("index.html", "<div id=\"root\"></div>"),
                (
                    "src/pages/Home.tsx",
                    "export function Home() { return null; }",
                ),
            ],
        ),
    ];

    for (name, expected_stack, expected_level, expected_risk, files) in cases {
        let root = fixture.path().join(name);
        for (relative_path, content) in files {
            let path = root.join(relative_path);
            std::fs::create_dir_all(path.parent().expect("fixture files have parents"))?;
            std::fs::write(path, content)?;
        }

        let report = MigrationAnalyzer::new(&root, &target).analyze()?;
        let candidates = generate_migration_patch_candidates(&report)?;

        assert_eq!(report.source_project.source_stack, expected_stack);
        assert_eq!(report.risk_level, expected_level);
        assert!(report.risks.contains(&expected_risk));
        assert!(
            candidates
                .iter()
                .all(|candidate| !candidate.content.is_empty())
        );
        assert!(
            !target.exists(),
            "{name} generation must not write the target"
        );
        let generation = super::generate_semantic_migration(&report)?;
        assert_eq!(generation.coverage.len(), 20);
        assert!(
            generation
                .coverage
                .iter()
                .all(|coverage| { coverage.requirement_id.starts_with("MIG-") })
        );
    }

    Ok(())
}

#[test]
fn detects_platform_specific_ui_bridge_plugin_and_style_evidence() -> io::Result<()> {
    let fixture = tempfile::tempdir()?;
    let root = fixture.path();
    std::fs::create_dir_all(root.join("app/src/main/java/demo"))?;
    std::fs::create_dir_all(root.join("app/src/main/res/layout"))?;
    std::fs::write(root.join("settings.gradle.kts"), "pluginManagement {}")?;
    std::fs::write(
        root.join("app/src/main/java/demo/Main.kt"),
        "import androidx.compose.runtime.Composable\n@Composable fun Main() {}",
    )?;
    std::fs::write(
        root.join("app/src/main/res/layout/main.xml"),
        "<LinearLayout />",
    )?;

    let report = MigrationAnalyzer::new(root, root.join("target")).analyze()?;

    assert!(
        report
            .source_project
            .detected_features
            .contains(&SourceFeature::AndroidCompose)
    );
    assert!(
        report
            .source_project
            .detected_features
            .contains(&SourceFeature::AndroidXmlLayout)
    );
    Ok(())
}

#[test]
fn semantic_capability_scan_includes_native_platform_files_outside_ui_buckets() -> io::Result<()> {
    let fixture = tempfile::tempdir()?;
    let root = fixture.path();
    std::fs::create_dir_all(root.join("app/src/main/java/demo/native"))?;
    std::fs::write(root.join("settings.gradle.kts"), "pluginManagement {}")?;
    std::fs::write(
        root.join("app/src/main/java/demo/native/LocationBridge.kt"),
        "class LocationBridge { fun locate() = LocationManager.GPS_PROVIDER }",
    )?;

    let report = MigrationAnalyzer::new(root, root.join("target")).analyze()?;
    let generation = super::generate_semantic_migration(&report)?;

    assert!(
        generation
            .semantic_model
            .capabilities
            .iter()
            .any(|capability| { capability.source_path.ends_with("LocationBridge.kt") })
    );
    Ok(())
}

#[test]
fn keeps_web_h5_with_an_app_entry_out_of_the_react_native_bucket() -> io::Result<()> {
    let fixture = tempfile::tempdir()?;
    std::fs::write(fixture.path().join("package.json"), r#"{\"name\":\"web\"}"#)?;
    std::fs::write(fixture.path().join("index.html"), "<div id=\"root\"></div>")?;
    std::fs::write(
        fixture.path().join("App.tsx"),
        "export default function App() { return null; }",
    )?;

    let report = MigrationAnalyzer::new(fixture.path(), fixture.path().join("target")).analyze()?;

    assert_eq!(report.source_project.source_stack, SourceStack::WebH5);

    Ok(())
}

#[test]
fn gives_same_named_pages_distinct_candidate_paths() -> io::Result<()> {
    let fixture = tempfile::tempdir()?;
    std::fs::write(fixture.path().join("package.json"), r#"{\"name\":\"web\"}"#)?;
    std::fs::write(fixture.path().join("index.html"), "<div id=\"root\"></div>")?;
    for relative_path in [
        "src/pages/account/index.tsx",
        "src/pages/settings/index.tsx",
        "src/api/account/index.ts",
        "src/api/settings/index.ts",
    ] {
        let path = fixture.path().join(relative_path);
        std::fs::create_dir_all(path.parent().expect("fixture files have parents"))?;
        std::fs::write(path, "export function Page() { return null; }")?;
    }

    let report = MigrationAnalyzer::new(fixture.path(), fixture.path().join("target")).analyze()?;
    let candidates = generate_migration_patch_candidates(&report)?;
    let page_paths: Vec<_> = candidates
        .iter()
        .filter(|candidate| {
            candidate
                .target_path
                .starts_with("entry/src/main/ets/pages")
        })
        .map(|candidate| candidate.target_path.clone())
        .collect();

    assert_eq!(page_paths.len(), 2);
    assert_ne!(page_paths[0], page_paths[1]);

    let api_paths: Vec<_> = candidates
        .iter()
        .filter(|candidate| candidate.target_path.starts_with("entry/src/main/ets/api"))
        .map(|candidate| candidate.target_path.clone())
        .collect();
    assert_eq!(api_paths.len(), 2);
    assert_ne!(api_paths[0], api_paths[1]);

    Ok(())
}
