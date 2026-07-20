use super::*;

fn failed(tool: HarmonyToolKind, stderr: &str) -> ToolCommandResult {
    ToolCommandResult {
        exit_code: Some(1),
        status: ToolCommandStatus::Failed,
        stderr: stderr.to_owned(),
        stdout: String::new(),
        tool,
    }
}

#[test]
fn extracts_multiple_arkts_locations() {
    let result = failed(
        HarmonyToolKind::Hvigor,
        "ERROR: ArkTS:ERROR File: entry/src/main/ets/pages/Index.ets:12:7\nType 'string' is not assignable to type 'number'\nERROR: ArkTS:ERROR File: entry/src/main/ets/model/User.ets:8:2\nCannot find name 'UserDto'",
    );
    let diagnostics = result.to_diagnostics();
    assert_eq!(diagnostics.len(), 2);
    assert_eq!(
        diagnostics[0].location.as_deref(),
        Some("entry/src/main/ets/pages/Index.ets:12:7")
    );
    assert_eq!(diagnostics[1].message, "Cannot find name 'UserDto'");
}

#[test]
fn recognizes_device_offline_as_hdc_device_error() {
    let diagnostics = failed(HarmonyToolKind::Hdc, "error: device offline").to_diagnostics();
    assert_eq!(diagnostics[0].kind, ToolDiagnosticKind::HdcDeviceError);
}

#[test]
fn recognizes_ohpm_registry_failures() {
    let diagnostics = failed(
        HarmonyToolKind::Ohpm,
        "ERR_PNPM_FETCH_404 package not found",
    )
    .to_diagnostics();
    assert_eq!(diagnostics[0].kind, ToolDiagnosticKind::OhpmDependencyError);
}

#[test]
fn classifies_harmony_specific_arkts_rules() {
    let cases = [
        (
            "arkts-no-untyped-obj-literals: Use an explicitly declared interface",
            ToolDiagnosticKind::ArkTsUntypedObjectLiteral,
        ),
        (
            "@ObjectLink property must reference an observed object",
            ToolDiagnosticKind::ArkUiStateLinkError,
        ),
        (
            "WebViewController.runJavaScript cannot be called before page load",
            ToolDiagnosticKind::WebViewInjectionError,
        ),
        (
            "Cannot find module '../model/User'",
            ToolDiagnosticKind::ArkTsImportPathError,
        ),
    ];
    for (message, expected) in cases {
        assert_eq!(classify_arkts_diagnostic(message), expected);
    }
}
