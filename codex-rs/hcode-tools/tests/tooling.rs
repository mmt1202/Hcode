use std::fs;
use std::path::PathBuf;

use codex_hcode_tools::DetectedTool;
use codex_hcode_tools::DetectionStatus;
use codex_hcode_tools::HarmonyToolAction;
use codex_hcode_tools::HarmonyToolKind;
use codex_hcode_tools::HarmonyToolRegistry;
use codex_hcode_tools::ToolCommandRequest;
use codex_hcode_tools::ToolCommandResult;
use codex_hcode_tools::ToolCommandStatus;
use codex_hcode_tools::ToolDetectionReport;
use codex_hcode_tools::ToolDetectionSummary;
use codex_hcode_tools::ToolDiagnostic;
use codex_hcode_tools::ToolDiagnosticKind;
use codex_hcode_tools::ToolDiagnosticSeverity;
use codex_hcode_tools::ToolExecutionAdapter;
use codex_hcode_tools::ToolExecutionOutcome;
use codex_hcode_tools::ToolExecutionPolicy;
use codex_hcode_tools::ToolRequestValidationError;
use pretty_assertions::assert_eq;

#[test]
fn exposes_expected_harmony_tool_catalog() {
    assert_eq!(
        HarmonyToolRegistry::catalog(),
        vec![
            HarmonyToolKind::Hvigor,
            HarmonyToolKind::Ohpm,
            HarmonyToolKind::Hdc,
            HarmonyToolKind::Hilog,
        ]
    );
}

#[test]
fn builds_structured_detection_report_from_known_paths() {
    let workspace = PathBuf::from("D:/Hcode/demo");
    let report = HarmonyToolRegistry::detect_from_paths(
        &workspace,
        &[
            PathBuf::from("C:/Harmony/bin/hvigorw.bat"),
            PathBuf::from("C:/Harmony/bin/ohpm.cmd"),
            PathBuf::from("C:/Harmony/bin/hdc.exe"),
        ],
    );

    assert_eq!(
        report,
        ToolDetectionSummary {
            workspace_root: workspace,
            reports: vec![
                ToolDetectionReport {
                    tool: HarmonyToolKind::Hvigor,
                    status: DetectionStatus::Available,
                    detected: Some(DetectedTool {
                        command: "hvigorw.bat".to_owned(),
                        resolved_path: PathBuf::from("C:/Harmony/bin/hvigorw.bat"),
                    }),
                    candidate_commands: vec![
                        "hvigorw.bat".to_owned(),
                        "hvigorw".to_owned(),
                        "hvigor.cmd".to_owned(),
                        "hvigor".to_owned(),
                    ],
                },
                ToolDetectionReport {
                    tool: HarmonyToolKind::Ohpm,
                    status: DetectionStatus::Available,
                    detected: Some(DetectedTool {
                        command: "ohpm.cmd".to_owned(),
                        resolved_path: PathBuf::from("C:/Harmony/bin/ohpm.cmd"),
                    }),
                    candidate_commands: vec![
                        "ohpm.cmd".to_owned(),
                        "ohpm.exe".to_owned(),
                        "ohpm".to_owned(),
                    ],
                },
                ToolDetectionReport {
                    tool: HarmonyToolKind::Hdc,
                    status: DetectionStatus::Available,
                    detected: Some(DetectedTool {
                        command: "hdc.exe".to_owned(),
                        resolved_path: PathBuf::from("C:/Harmony/bin/hdc.exe"),
                    }),
                    candidate_commands: vec!["hdc.exe".to_owned(), "hdc".to_owned()],
                },
                ToolDetectionReport {
                    tool: HarmonyToolKind::Hilog,
                    status: DetectionStatus::Missing,
                    detected: None,
                    candidate_commands: vec!["hilog.exe".to_owned(), "hilog".to_owned()],
                },
            ],
        }
    );
}

#[test]
fn renders_stable_chinese_summary_for_detection_report() {
    let summary = ToolDetectionSummary {
        workspace_root: PathBuf::from("D:/Hcode/demo"),
        reports: vec![
            ToolDetectionReport {
                tool: HarmonyToolKind::Hvigor,
                status: DetectionStatus::Available,
                detected: Some(DetectedTool {
                    command: "hvigorw.bat".to_owned(),
                    resolved_path: PathBuf::from("C:/Harmony/bin/hvigorw.bat"),
                }),
                candidate_commands: vec!["hvigorw.bat".to_owned(), "hvigor".to_owned()],
            },
            ToolDetectionReport {
                tool: HarmonyToolKind::Hilog,
                status: DetectionStatus::Missing,
                detected: None,
                candidate_commands: vec!["hilog.exe".to_owned(), "hilog".to_owned()],
            },
        ],
    };

    assert_eq!(
        summary.to_chinese_summary(),
        concat!(
            "# HCode Harmony 工具链检测报告\n",
            "\n",
            "- 工作区: D:/Hcode/demo\n",
            "- 工具总数: 2\n",
            "- 已发现: 1\n",
            "- 缺失: 1\n",
            "\n",
            "## 检测结果\n",
            "- hvigor: 已发现\n",
            "  - 命令: hvigorw.bat\n",
            "  - 路径: C:/Harmony/bin/hvigorw.bat\n",
            "  - 候选命令: hvigorw.bat、hvigor\n",
            "- hilog: 未发现\n",
            "  - 命令: 未发现\n",
            "  - 路径: 未发现\n",
            "  - 候选命令: hilog.exe、hilog\n",
        )
    );
}

#[test]
fn builds_command_requests_for_harmony_tool_actions() {
    let workspace = PathBuf::from("D:/Hcode/demo");
    let hvigor = detected_tool("hvigorw.bat", "C:/Harmony/bin/hvigorw.bat");
    let ohpm = detected_tool("ohpm.cmd", "C:/Harmony/bin/ohpm.cmd");
    let hdc = detected_tool("hdc.exe", "C:/Harmony/bin/hdc.exe");
    let hilog = detected_tool("hilog.exe", "C:/Harmony/bin/hilog.exe");

    assert_eq!(
        HarmonyToolAction::HvigorBuild {
            task: "assembleHap".to_owned(),
        }
        .to_command_request(&hvigor, &workspace),
        ToolCommandRequest {
            tool: HarmonyToolKind::Hvigor,
            action: HarmonyToolAction::HvigorBuild {
                task: "assembleHap".to_owned(),
            },
            program: PathBuf::from("C:/Harmony/bin/hvigorw.bat"),
            working_dir: workspace.clone(),
            args: vec!["assembleHap".to_owned()],
            execution_policy: ToolExecutionPolicy::RequiresCodexExecPolicyApproval,
        }
    );

    assert_eq!(
        HarmonyToolAction::OhpmInstall.to_command_request(&ohpm, &workspace),
        ToolCommandRequest {
            tool: HarmonyToolKind::Ohpm,
            action: HarmonyToolAction::OhpmInstall,
            program: PathBuf::from("C:/Harmony/bin/ohpm.cmd"),
            working_dir: workspace.clone(),
            args: vec!["install".to_owned()],
            execution_policy: ToolExecutionPolicy::RequiresCodexExecPolicyApproval,
        }
    );

    assert_eq!(
        HarmonyToolAction::HdcListTargets.to_command_request(&hdc, &workspace),
        ToolCommandRequest {
            tool: HarmonyToolKind::Hdc,
            action: HarmonyToolAction::HdcListTargets,
            program: PathBuf::from("C:/Harmony/bin/hdc.exe"),
            working_dir: workspace.clone(),
            args: vec!["list".to_owned(), "targets".to_owned()],
            execution_policy: ToolExecutionPolicy::RequiresCodexExecPolicyApproval,
        }
    );

    assert_eq!(
        HarmonyToolAction::HdcInstall {
            package_path: "entry/build/default/outputs/default/entry-default-signed.hap".to_owned(),
        }
        .to_command_request(&hdc, &workspace),
        ToolCommandRequest {
            tool: HarmonyToolKind::Hdc,
            action: HarmonyToolAction::HdcInstall {
                package_path: "entry/build/default/outputs/default/entry-default-signed.hap"
                    .to_owned(),
            },
            program: PathBuf::from("C:/Harmony/bin/hdc.exe"),
            working_dir: workspace.clone(),
            args: vec![
                "install".to_owned(),
                "entry/build/default/outputs/default/entry-default-signed.hap".to_owned(),
            ],
            execution_policy: ToolExecutionPolicy::RequiresCodexExecPolicyApproval,
        }
    );

    assert_eq!(
        HarmonyToolAction::HdcLaunch {
            bundle_name: "com.example.hcode".to_owned(),
            ability_name: "EntryAbility".to_owned(),
        }
        .to_command_request(&hdc, &workspace),
        ToolCommandRequest {
            tool: HarmonyToolKind::Hdc,
            action: HarmonyToolAction::HdcLaunch {
                bundle_name: "com.example.hcode".to_owned(),
                ability_name: "EntryAbility".to_owned(),
            },
            program: PathBuf::from("C:/Harmony/bin/hdc.exe"),
            working_dir: workspace.clone(),
            args: vec![
                "shell".to_owned(),
                "aa".to_owned(),
                "start".to_owned(),
                "-b".to_owned(),
                "com.example.hcode".to_owned(),
                "-a".to_owned(),
                "EntryAbility".to_owned(),
            ],
            execution_policy: ToolExecutionPolicy::RequiresCodexExecPolicyApproval,
        }
    );

    assert_eq!(
        HarmonyToolAction::HilogRead { lines: Some(200) }.to_command_request(&hilog, &workspace),
        ToolCommandRequest {
            tool: HarmonyToolKind::Hilog,
            action: HarmonyToolAction::HilogRead { lines: Some(200) },
            program: PathBuf::from("C:/Harmony/bin/hilog.exe"),
            working_dir: workspace,
            args: vec!["-n".to_owned(), "200".to_owned()],
            execution_policy: ToolExecutionPolicy::RequiresCodexExecPolicyApproval,
        }
    );
}

#[test]
fn captures_command_result_stdout_stderr_exit_code_and_status() {
    let request = HarmonyToolAction::OhpmInstall.to_command_request(
        &detected_tool("ohpm.cmd", "C:/Harmony/bin/ohpm.cmd"),
        PathBuf::from("D:/Hcode/demo"),
    );

    assert_eq!(
        ToolCommandResult::from_exit(request, 1, "resolved 2 packages", "network timeout"),
        ToolCommandResult {
            tool: HarmonyToolKind::Ohpm,
            status: ToolCommandStatus::Failed,
            exit_code: Some(1),
            stdout: "resolved 2 packages".to_owned(),
            stderr: "network timeout".to_owned(),
        }
    );
}

#[test]
fn parses_hvigor_failure_result_into_structured_diagnostics() {
    let request = HarmonyToolAction::HvigorBuild {
        task: "assembleHap".to_owned(),
    }
    .to_command_request(
        &detected_tool("hvigorw.bat", "C:/Harmony/bin/hvigorw.bat"),
        PathBuf::from("D:/Hcode/demo"),
    );
    let result = ToolCommandResult::from_exit(
        request,
        1,
        "",
        "ArkTS:ERROR File: entry/src/main/ets/pages/Index.ets:12:5\nCannot find name 'routeInfo'.",
    );

    assert_eq!(
        result.to_diagnostics(),
        vec![ToolDiagnostic {
            tool: HarmonyToolKind::Hvigor,
            kind: ToolDiagnosticKind::ArkTsCompileError,
            severity: ToolDiagnosticSeverity::Error,
            location: Some("entry/src/main/ets/pages/Index.ets:12:5".to_owned()),
            message: "Cannot find name 'routeInfo'.".to_owned(),
            raw: "ArkTS:ERROR File: entry/src/main/ets/pages/Index.ets:12:5\nCannot find name 'routeInfo'.".to_owned(),
        }]
    );
}

#[test]
fn emits_generic_diagnostic_for_non_arkts_failure() {
    let result = ToolCommandResult::from_exit(
        HarmonyToolAction::OhpmInstall.to_command_request(
            &detected_tool("ohpm.cmd", "C:/Harmony/bin/ohpm.cmd"),
            PathBuf::from("D:/Hcode/demo"),
        ),
        1,
        "resolved 2 packages",
        "network timeout",
    );

    assert_eq!(
        result.to_diagnostics(),
        vec![ToolDiagnostic {
            tool: HarmonyToolKind::Ohpm,
            kind: ToolDiagnosticKind::CommandFailure,
            severity: ToolDiagnosticSeverity::Error,
            location: None,
            message: "network timeout".to_owned(),
            raw: "network timeout".to_owned(),
        }]
    );
}

#[test]
fn command_result_retains_source_tool_for_later_diagnostics() {
    let result = ToolCommandResult::from_exit(
        HarmonyToolAction::HdcListTargets.to_command_request(
            &detected_tool("hdc.exe", "C:/Harmony/bin/hdc.exe"),
            PathBuf::from("D:/Hcode/demo"),
        ),
        0,
        "emulator-5554\n",
        "",
    );

    assert_eq!(result.tool, HarmonyToolKind::Hdc);
}

#[test]
fn probes_deveco_and_workspace_tool_locations_without_executing_tools() -> std::io::Result<()> {
    let root = std::env::temp_dir().join(format!(
        "codex-hcode-tools-detection-{}",
        std::process::id()
    ));
    let workspace = root.join("workspace");
    let deveco = root.join("DevEcoStudio");
    let hvigor = workspace.join("hvigorw.bat");
    let ohpm = deveco.join("tools/ohpm/bin/ohpm.cmd");
    let hdc = deveco.join("sdk/default/toolchains/hdc.exe");
    let hilog = deveco.join("sdk/default/toolchains/hilog.exe");

    fs::create_dir_all(hvigor.parent().expect("workspace parent"))?;
    fs::create_dir_all(ohpm.parent().expect("ohpm parent"))?;
    fs::create_dir_all(hdc.parent().expect("toolchains parent"))?;
    fs::write(&hvigor, [])?;
    fs::write(&ohpm, [])?;
    fs::write(&hdc, [])?;
    fs::write(&hilog, [])?;

    let report =
        HarmonyToolRegistry::detect_from_search_paths(&workspace, &[workspace.clone(), deveco]);

    assert_eq!(
        report
            .reports
            .into_iter()
            .map(|report| report.detected)
            .collect::<Vec<_>>(),
        vec![
            Some(detected_tool("hvigorw.bat", &hvigor.display().to_string())),
            Some(detected_tool("ohpm.cmd", &ohpm.display().to_string())),
            Some(detected_tool("hdc.exe", &hdc.display().to_string())),
            Some(detected_tool("hilog.exe", &hilog.display().to_string())),
        ]
    );

    fs::remove_dir_all(root)?;
    Ok(())
}

#[test]
fn rejects_command_requests_with_unsafe_action_arguments() {
    let workspace = PathBuf::from("D:/Hcode/demo");
    let hvigor = detected_tool("hvigorw.bat", "C:/Harmony/bin/hvigorw.bat");
    let hdc = detected_tool("hdc.exe", "C:/Harmony/bin/hdc.exe");

    assert_eq!(
        HarmonyToolAction::HvigorBuild {
            task: "assembleHap --info".to_owned(),
        }
        .to_command_request(&hvigor, &workspace)
        .validate(),
        Err(ToolRequestValidationError::UnsafeArgument {
            field: "hvigor task".to_owned(),
            value: "assembleHap --info".to_owned(),
        })
    );
    assert_eq!(
        HarmonyToolAction::HdcInstall {
            package_path: "../outside.hap".to_owned(),
        }
        .to_command_request(&hdc, &workspace)
        .validate(),
        Err(ToolRequestValidationError::UnsafeArgument {
            field: "package path".to_owned(),
            value: "../outside.hap".to_owned(),
        })
    );
}

#[test]
fn classifies_ohpm_dependency_resolution_failures() {
    let result = ToolCommandResult::from_exit(
        HarmonyToolAction::OhpmInstall.to_command_request(
            &detected_tool("ohpm.cmd", "C:/Harmony/bin/ohpm.cmd"),
            PathBuf::from("D:/Hcode/demo"),
        ),
        1,
        "",
        "ERROR: Failed to resolve dependency @ohos/axios@^2.0.0\nFetchError: request timeout",
    );

    assert_eq!(
        result.to_diagnostics(),
        vec![ToolDiagnostic {
            tool: HarmonyToolKind::Ohpm,
            kind: ToolDiagnosticKind::OhpmDependencyError,
            severity: ToolDiagnosticSeverity::Error,
            location: Some("oh-package.json5".to_owned()),
            message: "Failed to resolve dependency @ohos/axios@^2.0.0".to_owned(),
            raw: "ERROR: Failed to resolve dependency @ohos/axios@^2.0.0\nFetchError: request timeout".to_owned(),
        }]
    );
}

#[test]
fn classifies_hdc_device_and_install_failures() {
    let missing_device = ToolCommandResult::from_exit(
        HarmonyToolAction::HdcListTargets.to_command_request(
            &detected_tool("hdc.exe", "C:/Harmony/bin/hdc.exe"),
            PathBuf::from("D:/Hcode/demo"),
        ),
        1,
        "",
        "[Fail]No any connected target",
    );
    let install_failed = ToolCommandResult::from_exit(
        HarmonyToolAction::HdcInstall {
            package_path: "entry/build/default/outputs/default/entry-default-signed.hap".to_owned(),
        }
        .to_command_request(
            &detected_tool("hdc.exe", "C:/Harmony/bin/hdc.exe"),
            PathBuf::from("D:/Hcode/demo"),
        ),
        1,
        "Failure [INSTALL_FAILED_BUNDLE_ALREADY_EXISTS]",
        "",
    );

    assert_eq!(
        missing_device.to_diagnostics(),
        vec![ToolDiagnostic {
            tool: HarmonyToolKind::Hdc,
            kind: ToolDiagnosticKind::HdcDeviceError,
            severity: ToolDiagnosticSeverity::Error,
            location: None,
            message: "[Fail]No any connected target".to_owned(),
            raw: "[Fail]No any connected target".to_owned(),
        }]
    );
    assert_eq!(
        install_failed.to_diagnostics(),
        vec![ToolDiagnostic {
            tool: HarmonyToolKind::Hdc,
            kind: ToolDiagnosticKind::HdcInstallError,
            severity: ToolDiagnosticSeverity::Error,
            location: None,
            message: "Failure [INSTALL_FAILED_BUNDLE_ALREADY_EXISTS]".to_owned(),
            raw: "Failure [INSTALL_FAILED_BUNDLE_ALREADY_EXISTS]".to_owned(),
        }]
    );
}

#[test]
fn extracts_hilog_error_lines_from_successful_log_reads() {
    let result = ToolCommandResult::from_exit(
        HarmonyToolAction::HilogRead { lines: Some(200) }.to_command_request(
            &detected_tool("hilog.exe", "C:/Harmony/bin/hilog.exe"),
            PathBuf::from("D:/Hcode/demo"),
        ),
        0,
        "07-07 12:00:00.001 100 200 I HCode: page loaded\n07-07 12:00:01.234 100 200 E HCode: WebView load failed",
        "",
    );

    assert_eq!(
        result.to_diagnostics(),
        vec![ToolDiagnostic {
            tool: HarmonyToolKind::Hilog,
            kind: ToolDiagnosticKind::HilogErrorLog,
            severity: ToolDiagnosticSeverity::Error,
            location: None,
            message: "HCode: WebView load failed".to_owned(),
            raw: "07-07 12:00:01.234 100 200 E HCode: WebView load failed".to_owned(),
        }]
    );
}

#[test]
fn classifies_hvigor_configuration_failures() {
    let result = ToolCommandResult::from_exit(
        HarmonyToolAction::HvigorBuild {
            task: "assembleHap".to_owned(),
        }
        .to_command_request(
            &detected_tool("hvigorw.bat", "C:/Harmony/bin/hvigorw.bat"),
            PathBuf::from("D:/Hcode/demo"),
        ),
        1,
        "",
        "ERROR: Cannot find module '@ohos/hvigor-ohos-plugin' in hvigorfile.ts",
    );

    assert_eq!(
        result.to_diagnostics(),
        vec![ToolDiagnostic {
            tool: HarmonyToolKind::Hvigor,
            kind: ToolDiagnosticKind::HvigorConfigError,
            severity: ToolDiagnosticSeverity::Error,
            location: Some("hvigorfile.ts".to_owned()),
            message: "Cannot find module '@ohos/hvigor-ohos-plugin' in hvigorfile.ts".to_owned(),
            raw: "ERROR: Cannot find module '@ohos/hvigor-ohos-plugin' in hvigorfile.ts".to_owned(),
        }]
    );
}

#[test]
fn delegates_execution_through_adapter_boundary() {
    let request = HarmonyToolAction::HdcListTargets.to_command_request(
        &detected_tool("hdc.exe", "C:/Harmony/bin/hdc.exe"),
        PathBuf::from("D:/Hcode/demo"),
    );
    let adapter = FakeAdapter;

    assert_eq!(
        adapter.execute(&request),
        ToolExecutionOutcome::BlockedByPolicy {
            request: request.clone(),
            reason: "approval required".to_owned(),
        }
    );
}

#[test]
fn renders_chinese_summary_for_command_result_with_diagnostics() {
    let result = ToolCommandResult::from_exit(
        HarmonyToolAction::HvigorBuild {
            task: "assembleHap".to_owned(),
        }
        .to_command_request(
            &detected_tool("hvigorw.bat", "C:/Harmony/bin/hvigorw.bat"),
            PathBuf::from("D:/Hcode/demo"),
        ),
        1,
        "",
        "ArkTS:ERROR File: entry/src/main/ets/pages/Index.ets:12:5\nCannot find name 'routeInfo'.",
    );

    assert_eq!(
        result.to_chinese_summary(),
        concat!(
            "# HCode Harmony 命令诊断摘要\n",
            "\n",
            "- 工具: hvigor\n",
            "- 状态: failed\n",
            "- 退出码: 1\n",
            "- 诊断数: 1\n",
            "\n",
            "## Diagnostics\n",
            "- error / arkTsCompileError @ entry/src/main/ets/pages/Index.ets:12:5\n",
            "  - Cannot find name 'routeInfo'.\n",
        )
    );
}

#[derive(Default)]
struct FakeAdapter;

impl ToolExecutionAdapter for FakeAdapter {
    fn execute(&self, request: &ToolCommandRequest) -> ToolExecutionOutcome {
        ToolExecutionOutcome::BlockedByPolicy {
            request: request.clone(),
            reason: "approval required".to_owned(),
        }
    }
}

fn detected_tool(command: &str, resolved_path: &str) -> DetectedTool {
    DetectedTool {
        command: command.to_owned(),
        resolved_path: PathBuf::from(resolved_path),
    }
}
