use crate::error_code::invalid_request;
use codex_app_server_protocol::ClientResponsePayload;
use codex_app_server_protocol::HcodeDetectedTool;
use codex_app_server_protocol::HcodeToolAction as ApiToolAction;
use codex_app_server_protocol::HcodeToolDetectionReport;
use codex_app_server_protocol::HcodeToolDetectionStatus;
use codex_app_server_protocol::HcodeToolKind as ApiToolKind;
use codex_app_server_protocol::HcodeToolsBuildCommandParams;
use codex_app_server_protocol::HcodeToolsBuildCommandResponse;
use codex_app_server_protocol::HcodeToolsDetectParams;
use codex_app_server_protocol::HcodeToolsDetectResponse;
use codex_app_server_protocol::JSONRPCErrorError;
use codex_hcode_tools::DetectedTool;
use codex_hcode_tools::DetectionStatus;
use codex_hcode_tools::HarmonyToolAction;
use codex_hcode_tools::HarmonyToolKind;
use codex_hcode_tools::HarmonyToolRegistry;
use std::path::PathBuf;

#[derive(Clone, Default)]
pub(crate) struct HcodeToolsRequestProcessor;

impl HcodeToolsRequestProcessor {
    pub(crate) fn new() -> Self {
        Self
    }

    pub(crate) async fn tools_detect(
        &self,
        params: HcodeToolsDetectParams,
    ) -> Result<Option<ClientResponsePayload>, JSONRPCErrorError> {
        Ok(Some(detect_toolchain(params).into()))
    }

    pub(crate) async fn tools_build_command(
        &self,
        params: HcodeToolsBuildCommandParams,
    ) -> Result<Option<ClientResponsePayload>, JSONRPCErrorError> {
        let action = hcode_action_from_api(params.action);
        let tool_kind = action_tool_kind(&action);
        let available_paths = scan_detection_paths(&params.workspace_root);
        let detected =
            HarmonyToolRegistry::detect_from_paths(&params.workspace_root, &available_paths)
                .reports
                .into_iter()
                .find(|report| report.tool == tool_kind)
                .and_then(|report| report.detected)
                .ok_or_else(|| {
                    invalid_request(format!(
                        "HCode 未检测到 {}，请先在 DevEco Studio 或 PATH 中配置该工具",
                        tool_command_name(tool_kind)
                    ))
                })?;

        let request = action.to_command_request(&detected, &params.workspace_root);

        Ok(Some(
            HcodeToolsBuildCommandResponse {
                tool: api_tool_kind_from_hcode(request.tool),
                program: render_path(&request.program),
                args: request.args,
                working_dir: render_path(&request.working_dir),
                action_description: action_description(&action),
            }
            .into(),
        ))
    }
}

/// Shared toolchain detection used by both `hcodeTools/detect` and
/// `hcodeSettings/read`.
pub(crate) fn detect_toolchain(params: HcodeToolsDetectParams) -> HcodeToolsDetectResponse {
    let available_paths = if let Some(mut candidate_paths) = params.candidate_paths {
        candidate_paths.extend(workspace_tool_candidates(&params.workspace_root));
        candidate_paths
    } else {
        scan_detection_paths(&params.workspace_root)
    };

    let summary = HarmonyToolRegistry::detect_from_paths(&params.workspace_root, &available_paths);
    let chinese_summary = summary.to_chinese_summary();
    let reports: Vec<_> = summary
        .reports
        .into_iter()
        .map(api_detection_report_from_hcode)
        .collect();

    HcodeToolsDetectResponse {
        workspace_root: render_path(&summary.workspace_root),
        reports,
        summary: chinese_summary,
    }
}

fn api_detection_report_from_hcode(
    report: codex_hcode_tools::ToolDetectionReport,
) -> HcodeToolDetectionReport {
    HcodeToolDetectionReport {
        tool: api_tool_kind_from_hcode(report.tool),
        status: api_detection_status_from_hcode(report.status),
        detected: report.detected.map(api_detected_tool_from_hcode),
        candidate_commands: report.candidate_commands,
    }
}

fn api_detected_tool_from_hcode(detected: DetectedTool) -> HcodeDetectedTool {
    HcodeDetectedTool {
        command: detected.command,
        resolved_path: render_path(&detected.resolved_path),
    }
}

fn api_detection_status_from_hcode(status: DetectionStatus) -> HcodeToolDetectionStatus {
    match status {
        DetectionStatus::Available => HcodeToolDetectionStatus::Available,
        DetectionStatus::Missing => HcodeToolDetectionStatus::Missing,
    }
}

fn api_tool_kind_from_hcode(tool: HarmonyToolKind) -> ApiToolKind {
    match tool {
        HarmonyToolKind::Hvigor => ApiToolKind::Hvigor,
        HarmonyToolKind::Ohpm => ApiToolKind::Ohpm,
        HarmonyToolKind::Hdc => ApiToolKind::Hdc,
        HarmonyToolKind::Hilog => ApiToolKind::Hilog,
    }
}

fn hcode_action_from_api(action: ApiToolAction) -> HarmonyToolAction {
    match action {
        ApiToolAction::HvigorBuild { task } => HarmonyToolAction::HvigorBuild { task },
        ApiToolAction::OhpmInstall => HarmonyToolAction::OhpmInstall,
        ApiToolAction::HdcListTargets => HarmonyToolAction::HdcListTargets,
        ApiToolAction::HdcInstall { package_path } => {
            HarmonyToolAction::HdcInstall { package_path }
        }
        ApiToolAction::HdcLaunch {
            bundle_name,
            ability_name,
        } => HarmonyToolAction::HdcLaunch {
            bundle_name,
            ability_name,
        },
        ApiToolAction::HilogRead { lines } => HarmonyToolAction::HilogRead { lines },
    }
}

fn tool_command_name(tool: HarmonyToolKind) -> &'static str {
    match tool {
        HarmonyToolKind::Hvigor => "hvigor",
        HarmonyToolKind::Ohpm => "ohpm",
        HarmonyToolKind::Hdc => "hdc",
        HarmonyToolKind::Hilog => "hilog",
    }
}

fn action_description(action: &HarmonyToolAction) -> String {
    match action {
        HarmonyToolAction::HvigorBuild { task } => format!("构建 Harmony 项目 ({task})"),
        HarmonyToolAction::OhpmInstall => "安装 Harmony 依赖".to_owned(),
        HarmonyToolAction::HdcListTargets => "列出 Harmony 设备".to_owned(),
        HarmonyToolAction::HdcInstall { package_path } => {
            format!("安装 Harmony 应用 ({package_path})")
        }
        HarmonyToolAction::HdcLaunch {
            bundle_name,
            ability_name,
        } => format!("启动 Harmony 应用 ({bundle_name}/{ability_name})"),
        HarmonyToolAction::HilogRead { lines } => match lines {
            Some(n) => format!("读取 Harmony 日志 ({n} 行)"),
            None => "读取 Harmony 日志".to_owned(),
        },
    }
}

fn action_tool_kind(action: &HarmonyToolAction) -> HarmonyToolKind {
    match action {
        HarmonyToolAction::HvigorBuild { .. } => HarmonyToolKind::Hvigor,
        HarmonyToolAction::OhpmInstall => HarmonyToolKind::Ohpm,
        HarmonyToolAction::HdcListTargets
        | HarmonyToolAction::HdcInstall { .. }
        | HarmonyToolAction::HdcLaunch { .. } => HarmonyToolKind::Hdc,
        HarmonyToolAction::HilogRead { .. } => HarmonyToolKind::Hilog,
    }
}

fn render_path(path: &std::path::Path) -> String {
    path.display().to_string().replace('\\', "/")
}

fn scan_path_env() -> Vec<PathBuf> {
    std::env::var_os("PATH")
        .map(|paths| {
            std::env::split_paths(&paths)
                .flat_map(|dir| {
                    std::fs::read_dir(dir)
                        .ok()
                        .into_iter()
                        .flatten()
                        .filter_map(std::result::Result::ok)
                        .map(|entry| entry.path())
                })
                .collect()
        })
        .unwrap_or_default()
}

fn scan_detection_paths(workspace_root: &std::path::Path) -> Vec<PathBuf> {
    let mut paths = scan_path_env();
    paths.extend(workspace_tool_candidates(workspace_root));
    paths
}

fn workspace_tool_candidates(workspace_root: &std::path::Path) -> Vec<PathBuf> {
    [
        "hvigorw",
        "hvigorw.bat",
        "hvigor/hvigorw",
        "hvigor/hvigorw.bat",
        "node_modules/.bin/hvigor",
        "node_modules/.bin/hvigor.cmd",
    ]
    .into_iter()
    .map(|relative| workspace_root.join(relative))
    .filter(|path| path.is_file())
    .collect()
}
