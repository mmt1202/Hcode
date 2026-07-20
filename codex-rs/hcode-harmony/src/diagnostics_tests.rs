use super::HarmonyAdvancedAnalyzer;
use super::HarmonyDiagnostic;
use pretty_assertions::assert_eq;

#[test]
fn diagnoses_arkui_state_contracts_without_treating_comparisons_as_mutations() {
    let source = r#"
class PlainModel {
  value: string = ''
}

@Component
struct Child {
  @Prop title: string
  @ObjectLink model: PlainModel

  update(): void {
    if (this.title === 'ready') {
      this.title = 'done'
    }
  }
}
"#;

    let diagnostics = HarmonyAdvancedAnalyzer::analyze_arkts_source("Child.ets", source);

    assert_eq!(
        rule_ids(&diagnostics),
        vec!["HMY-018-PROP-MUTATION", "HMY-018-OBJECTLINK-OBSERVED"]
    );
}

#[test]
fn diagnoses_lifecycle_webview_and_video_source_conflicts() {
    let source = r#"
@Entry
@Component
struct FeedPage {
  aboutToAppear(): void {
    this.player.on('stateChange', this.onState)
  }

  build() {
    List() {
      Video({ src: this.url })
    }
    Web({ src: 'http://example.test', controller: this.controller })
      .javaScriptAccess(true)
      .javaScriptProxy({ object: this.bridge, name: 'bridge', methodList: ['send'] })
    this.controller.runJavaScript('start()')
  }
}
"#;

    let diagnostics = HarmonyAdvancedAnalyzer::analyze_arkts_source("FeedPage.ets", source);

    assert_eq!(
        rule_ids(&diagnostics),
        vec![
            "HMY-019-BUILD-SIDE-EFFECT",
            "HMY-019-UNPAIRED-RESOURCE",
            "HMY-025-INJECTION-TIMING",
            "HMY-025-INSECURE-CONTENT",
            "HMY-025-BRIDGE-LIFECYCLE",
            "HMY-026-VISIBILITY-PLAYBACK",
        ]
    );
}

#[test]
fn turns_hilog_failures_into_approved_repair_and_verification_work() {
    let log = r#"
07-16 10:00:00.000 100 100 E JsApp: JSCRASH TypeError at FeedPage.ets:42
07-16 10:00:01.000 100 100 E WebView: net::ERR_CERT_AUTHORITY_INVALID
07-16 10:00:02.000 100 100 E AVPlayer: first frame timeout after 3000ms
"#;

    let diagnostics = HarmonyAdvancedAnalyzer::analyze_runtime_log(log);

    assert_eq!(
        rule_ids(&diagnostics),
        vec![
            "HMY-024-JS-CRASH",
            "HMY-025-WEBVIEW-RUNTIME",
            "HMY-026-FIRST-FRAME",
        ]
    );
    assert!(diagnostics.iter().all(|diagnostic| {
        diagnostic.repair.requires_patch_approval
            && !diagnostic.repair.patch_guidance.is_empty()
            && !diagnostic.repair.verification.is_empty()
    }));
}

fn rule_ids(diagnostics: &[HarmonyDiagnostic]) -> Vec<&'static str> {
    diagnostics
        .iter()
        .map(|diagnostic| diagnostic.rule_id)
        .collect()
}
