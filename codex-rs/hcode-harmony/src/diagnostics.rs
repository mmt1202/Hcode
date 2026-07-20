mod source;

use self::source::class_names;
use self::source::collect_arkts_files;
use self::source::decorated_class_names;
use self::source::decorated_field_types;
use self::source::decorated_fields;
use self::source::mutates_field;
use self::source::strip_comments_preserving_lines;
use std::collections::BTreeSet;
use std::fs;
use std::io;
use std::path::Path;

const MAX_ARKTS_FILE_BYTES: u64 = 2 * 1024 * 1024;
const MAX_RUNTIME_LOG_LINES: usize = 20_000;
const MAX_DIAGNOSTICS: usize = 500;
const MAX_EVIDENCE_CHARS: usize = 2_000;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum HarmonyDiagnosticDomain {
    ArkUiState,
    Lifecycle,
    Hilog,
    WebView,
    VideoPerformance,
}

impl HarmonyDiagnosticDomain {
    pub fn as_str(self) -> &'static str {
        match self {
            Self::ArkUiState => "arkUiState",
            Self::Lifecycle => "lifecycle",
            Self::Hilog => "hilog",
            Self::WebView => "webView",
            Self::VideoPerformance => "videoPerformance",
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum HarmonyDiagnosticSeverity {
    Warning,
    Error,
    Critical,
}

impl HarmonyDiagnosticSeverity {
    pub fn as_str(self) -> &'static str {
        match self {
            Self::Warning => "warning",
            Self::Error => "error",
            Self::Critical => "critical",
        }
    }
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct HarmonyDiagnosticLocation {
    pub path: Option<String>,
    pub line: Option<usize>,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct HarmonyRepairSuggestion {
    pub summary: String,
    pub steps: Vec<String>,
    pub patch_guidance: Vec<String>,
    pub verification: Vec<String>,
    pub requires_patch_approval: bool,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct HarmonyDiagnostic {
    pub rule_id: &'static str,
    pub domain: HarmonyDiagnosticDomain,
    pub severity: HarmonyDiagnosticSeverity,
    pub location: HarmonyDiagnosticLocation,
    pub title: String,
    pub message: String,
    pub evidence: Vec<String>,
    pub repair: HarmonyRepairSuggestion,
}

/// Performs deterministic source and runtime-log diagnostics without executing tools.
///
/// Callers must route any suggested source edit through the existing Codex Patch approval
/// flow and any verification command through the existing Codex exec approval flow.
#[derive(Debug, Clone, Copy, Default)]
pub struct HarmonyAdvancedAnalyzer;

impl HarmonyAdvancedAnalyzer {
    pub fn analyze_project(root: impl AsRef<Path>) -> io::Result<Vec<HarmonyDiagnostic>> {
        let mut files = Vec::new();
        collect_arkts_files(root.as_ref(), &mut files)?;
        files.sort();

        let mut sources = Vec::new();
        let mut declared_types = BTreeSet::new();
        let mut observed_types = BTreeSet::new();
        for path in files {
            let metadata = fs::metadata(&path)?;
            if metadata.len() > MAX_ARKTS_FILE_BYTES {
                continue;
            }
            let source = fs::read_to_string(&path)?;
            let source_without_comments = strip_comments_preserving_lines(&source);
            declared_types.extend(class_names(&source_without_comments));
            observed_types.extend(decorated_class_names(
                &source_without_comments,
                &["@Observed", "@ObservedV2"],
            ));
            sources.push((path, source));
        }

        let mut diagnostics = Vec::new();
        for (path, source) in sources {
            diagnostics.extend(analyze_arkts_source_with_context(
                &render_path(&path),
                &source,
                &declared_types,
                &observed_types,
            ));
        }
        Ok(deduplicate(diagnostics))
    }

    pub fn analyze_arkts_source(path: impl AsRef<Path>, source: &str) -> Vec<HarmonyDiagnostic> {
        let path = render_path(path.as_ref());
        let declared_types = class_names(source);
        let observed_types = decorated_class_names(source, &["@Observed", "@ObservedV2"]);
        analyze_arkts_source_with_context(&path, source, &declared_types, &observed_types)
    }

    pub fn analyze_runtime_log(log: &str) -> Vec<HarmonyDiagnostic> {
        let mut diagnostics = Vec::new();
        for (index, line) in log.lines().take(MAX_RUNTIME_LOG_LINES).enumerate() {
            let line = line.trim();
            if line.is_empty() {
                continue;
            }
            analyze_hilog_line(index + 1, line, &mut diagnostics);
            analyze_webview_log(index + 1, line, &mut diagnostics);
            analyze_video_log(index + 1, line, &mut diagnostics);
        }
        deduplicate(diagnostics)
    }
}

fn analyze_arkts_source_with_context(
    path: &str,
    source: &str,
    declared_types: &BTreeSet<String>,
    observed_types: &BTreeSet<String>,
) -> Vec<HarmonyDiagnostic> {
    let source = strip_comments_preserving_lines(source);
    let mut diagnostics = Vec::new();
    analyze_arkui_state(
        path,
        &source,
        declared_types,
        observed_types,
        &mut diagnostics,
    );
    analyze_lifecycle(path, &source, &mut diagnostics);
    analyze_webview_source(path, &source, &mut diagnostics);
    analyze_video_source(path, &source, &mut diagnostics);
    deduplicate(diagnostics)
}

fn analyze_arkui_state(
    path: &str,
    source: &str,
    declared_types: &BTreeSet<String>,
    observed_types: &BTreeSet<String>,
    diagnostics: &mut Vec<HarmonyDiagnostic>,
) {
    let props = decorated_fields(source, "@Prop");
    for (line_index, line) in source.lines().enumerate() {
        let compact = line.trim();
        for prop in &props {
            if mutates_field(compact, prop) {
                diagnostics.push(source_diagnostic(
                    "HMY-018-PROP-MUTATION",
                    HarmonyDiagnosticDomain::ArkUiState,
                    HarmonyDiagnosticSeverity::Error,
                    path,
                    line_index + 1,
                    "子组件直接修改 @Prop",
                    format!("@Prop `{prop}` 是父组件下发的单向数据，不应在子组件中直接修改。"),
                    compact,
                    "将修改意图通过回调上抛，由状态所有者更新数据",
                    vec![
                        format!("确认 `{prop}` 的状态所有者和父子数据流"),
                        "为子组件增加显式事件回调，或在需要双向绑定时改用匹配的 Link 方案"
                            .to_owned(),
                    ],
                    vec![format!(
                        "把 `this.{prop} = ...` 替换为回调调用，不直接写入 @Prop"
                    )],
                ));
            }
        }
    }

    for object_link in decorated_field_types(source, "@ObjectLink") {
        if declared_types.contains(&object_link.field_type)
            && !observed_types.contains(&object_link.field_type)
        {
            diagnostics.push(source_diagnostic(
                "HMY-018-OBJECTLINK-OBSERVED",
                HarmonyDiagnosticDomain::ArkUiState,
                HarmonyDiagnosticSeverity::Error,
                path,
                object_link.line,
                "@ObjectLink 缺少可观察对象契约",
                format!(
                    "@ObjectLink `{}` 的类型 `{}` 在工程内有声明，但没有 @Observed/@ObservedV2 契约。",
                    object_link.field, object_link.field_type
                ),
                object_link.declaration,
                "让 ObjectLink 指向由 @Observed 修饰的 class 实例",
                vec![
                    format!("定位 `{}` 的数据模型 `{}`", object_link.field, object_link.field_type),
                    "在模型所有者文件增加观察装饰器，并保持实例引用稳定".to_owned(),
                ],
                vec!["不要用普通对象字面量替代可观察 class；经 Patch 审批修改模型声明".to_owned()],
            ));
        }
    }

    if source.contains("@ObservedV2")
        && ["@State ", "@Prop ", "@Link ", "@ObjectLink "]
            .iter()
            .any(|decorator| source.contains(decorator))
    {
        diagnostics.push(source_diagnostic(
            "HMY-018-V1-V2-MIXED",
            HarmonyDiagnosticDomain::ArkUiState,
            HarmonyDiagnosticSeverity::Warning,
            path,
            line_of(source, "@ObservedV2"),
            "同一数据链混用新旧状态管理装饰器",
            "检测到 @ObservedV2 与 V1 状态装饰器并存，跨代对象传递可能造成更新边界不一致。"
                .to_owned(),
            "@ObservedV2 mixed with V1 decorators",
            "按组件数据链统一状态管理版本",
            vec!["追踪对象从创建者到消费组件的完整传递路径".to_owned()],
            vec!["一次只迁移一条状态链，并在真机验证深层属性刷新".to_owned()],
        ));
    }
}

fn analyze_lifecycle(path: &str, source: &str, diagnostics: &mut Vec<HarmonyDiagnostic>) {
    let build_body = function_body(source, "build()");
    if let Some(body) = build_body
        && [
            "new WebviewController",
            "new AVPlayer",
            "createAVPlayer",
            "runJavaScript(",
            ".on(",
            "setInterval(",
        ]
        .iter()
        .any(|pattern| body.contains(pattern))
    {
        diagnostics.push(source_diagnostic(
            "HMY-019-BUILD-SIDE-EFFECT",
            HarmonyDiagnosticDomain::Lifecycle,
            HarmonyDiagnosticSeverity::Error,
            path,
            line_of(source, "build()"),
            "build() 中创建资源或注册副作用",
            "ArkUI build() 可能重复执行；在其中创建控制器、播放器、监听器或定时器会导致重复注册和资源泄漏。".to_owned(),
            first_matching_line(
                &body,
                &[
                    "new ",
                    "createAVPlayer",
                    "runJavaScript(",
                    ".on(",
                    "setInterval(",
                ],
            ),
            "把资源初始化移至 aboutToAppear，并在 aboutToDisappear 成对释放",
            vec![
                "将资源句柄保存为组件字段".to_owned(),
                "让初始化和释放具备幂等保护".to_owned(),
            ],
            vec!["Patch 后重复进入/退出页面并检查监听器数量和内存曲线".to_owned()],
        ));
    }

    let registers = source.matches(".on(").count() + source.matches("setInterval(").count();
    let releases = source.matches(".off(").count()
        + source.matches("clearInterval(").count()
        + source.matches(".release(").count();
    if registers > releases
        && source.contains("aboutToAppear")
        && !source.contains("aboutToDisappear")
    {
        diagnostics.push(source_diagnostic(
            "HMY-019-UNPAIRED-RESOURCE",
            HarmonyDiagnosticDomain::Lifecycle,
            HarmonyDiagnosticSeverity::Error,
            path,
            line_of(source, "aboutToAppear"),
            "生命周期资源未成对释放",
            format!("检测到 {registers} 个注册/创建操作，但没有 aboutToDisappear 释放入口。"),
            "aboutToAppear registers resources without aboutToDisappear",
            "增加 aboutToDisappear 并按注册顺序逆序注销",
            vec!["为事件监听、定时器、WebView 回调和媒体资源逐项建立释放动作".to_owned()],
            vec!["通过现有 Codex exec 审批运行复建，再在 hilog 中确认无重复回调".to_owned()],
        ));
    }
}

fn analyze_webview_source(path: &str, source: &str, diagnostics: &mut Vec<HarmonyDiagnostic>) {
    if source.contains("runJavaScript(")
        && !source.contains("onPageEnd")
        && !source.contains("onPageFinish")
    {
        diagnostics.push(source_diagnostic(
            "HMY-025-INJECTION-TIMING",
            HarmonyDiagnosticDomain::WebView,
            HarmonyDiagnosticSeverity::Error,
            path,
            line_of(source, "runJavaScript("),
            "JavaScript 注入时机早于页面就绪",
            "调用 runJavaScript，但未发现页面加载完成门禁，容易出现脚本丢失或 controller not ready。".to_owned(),
            "runJavaScript without page-ready callback",
            "仅在页面完成回调后注入，并对导航切换重置 ready 状态",
            vec!["记录当前 URL 与页面 ready 状态，避免旧页面回调注入新页面".to_owned()],
            vec!["Patch 应为注入增加 ready 判断和失败日志，不绕过 Web 安全策略".to_owned()],
        ));
    }

    if source.contains("javaScriptAccess(true)") && source.contains("http://") {
        diagnostics.push(source_diagnostic(
            "HMY-025-INSECURE-CONTENT",
            HarmonyDiagnosticDomain::WebView,
            HarmonyDiagnosticSeverity::Critical,
            path,
            line_of(source, "http://"),
            "启用 JavaScript 的 WebView 加载明文内容",
            "明文 HTTP 内容与 JavaScript 桥接组合会扩大注入和中间人攻击面。".to_owned(),
            first_matching_line(source, &["http://"]),
            "改用 HTTPS 并限制可导航域名和桥接方法",
            vec!["核对 module 权限、证书策略、域名白名单及跳转拦截".to_owned()],
            vec!["安全变更必须经 Patch 审批；复建后验证受信与非受信域名".to_owned()],
        ));
    }

    if source.contains("javaScriptProxy") && !source.contains("onControllerAttached") {
        diagnostics.push(source_diagnostic(
            "HMY-025-BRIDGE-LIFECYCLE",
            HarmonyDiagnosticDomain::WebView,
            HarmonyDiagnosticSeverity::Warning,
            path,
            line_of(source, "javaScriptProxy"),
            "JavaScript bridge 未与 Controller 生命周期对齐",
            "发现 JavaScript proxy，但未发现 controller attached 门禁；桥接对象可能在控制器未就绪时注册。".to_owned(),
            "javaScriptProxy without onControllerAttached",
            "在 controller attached 后注册桥接，并在页面销毁时清理引用",
            vec!["桥接只暴露最小方法集合，并校验来自页面的数据".to_owned()],
            vec!["在 hilog 中记录注册、调用和销毁阶段，避免输出敏感参数".to_owned()],
        ));
    }
}

fn analyze_video_source(path: &str, source: &str, diagnostics: &mut Vec<HarmonyDiagnostic>) {
    if (source.contains("Swiper(") || source.contains("List("))
        && (source.contains("Video(") || source.contains("AVPlayer"))
        && !source.contains("onVisibleAreaChange")
    {
        diagnostics.push(source_diagnostic(
            "HMY-026-VISIBILITY-PLAYBACK",
            HarmonyDiagnosticDomain::VideoPerformance,
            HarmonyDiagnosticSeverity::Error,
            path,
            line_of_any(source, &["Video(", "AVPlayer"]),
            "列表视频播放未绑定可见性状态",
            "滑动容器内的视频没有可见区域门禁，离屏实例可能继续解码、争抢 Surface 并造成卡顿。"
                .to_owned(),
            "video feed without onVisibleAreaChange",
            "以可见性和当前索引共同驱动唯一活跃播放器",
            vec![
                "离屏时暂停并解绑 Surface".to_owned(),
                "限制预加载窗口并复用有上限的播放器池".to_owned(),
            ],
            vec!["真机快速滑动并观察首帧、掉帧、解码器数量和内存".to_owned()],
        ));
    }

    if source.contains("AVPlayer")
        && source.contains("aboutToAppear")
        && !source.contains("release(")
    {
        diagnostics.push(source_diagnostic(
            "HMY-026-PLAYER-RELEASE",
            HarmonyDiagnosticDomain::VideoPerformance,
            HarmonyDiagnosticSeverity::Error,
            path,
            line_of(source, "AVPlayer"),
            "播放器生命周期缺少 release",
            "组件创建或持有 AVPlayer，但未发现 release；反复进入页面会累积解码器和 Surface。"
                .to_owned(),
            "AVPlayer created without release",
            "在 aboutToDisappear 或明确状态机终态中停止、解绑并释放播放器",
            vec!["清空事件回调和 Surface 引用，避免旧实例回调新页面".to_owned()],
            vec!["连续进入退出页面并通过 hilog 确认实例数恢复基线".to_owned()],
        ));
    }
}

fn analyze_hilog_line(line_number: usize, line: &str, diagnostics: &mut Vec<HarmonyDiagnostic>) {
    let upper = line.to_ascii_uppercase();
    let (rule, severity, title, summary, steps) = if upper.contains("JSCRASH")
        || upper.contains("FATAL EXCEPTION")
        || upper.contains("UNCAUGHT EXCEPTION")
    {
        (
            "HMY-024-JS-CRASH",
            HarmonyDiagnosticSeverity::Critical,
            "ArkTS/JS 运行时崩溃",
            "按首个业务栈帧定位异常源并生成最小修复 Patch",
            vec!["保留异常类型、message 与首个业务栈帧".to_owned()],
        )
    } else if upper.contains("APPFREEZE")
        || upper.contains("WATCHDOG")
        || upper.contains("THREAD BLOCK")
    {
        (
            "HMY-024-APP-FREEZE",
            HarmonyDiagnosticSeverity::Critical,
            "应用冻结或主线程阻塞",
            "定位主线程长任务，将 I/O、解码或重计算移出 UI 临界路径",
            vec!["关联 freeze 时间点前后的任务、GC、网络和媒体日志".to_owned()],
        )
    } else if upper.contains("OUTOFMEMORY")
        || upper.contains("OUT OF MEMORY")
        || upper.contains("OOM")
    {
        (
            "HMY-024-OOM",
            HarmonyDiagnosticSeverity::Critical,
            "应用发生内存耗尽",
            "检查未释放的 PixelMap、WebView、播放器、Surface 和无界缓存",
            vec!["对比页面进入退出前后的资源实例和内存基线".to_owned()],
        )
    } else if upper.contains("SIGSEGV")
        || upper.contains("SIGABRT")
        || upper.contains("NATIVE CRASH")
    {
        (
            "HMY-024-NATIVE-CRASH",
            HarmonyDiagnosticSeverity::Critical,
            "Native 运行时崩溃",
            "保留信号、崩溃线程和首个业务 native 栈帧，关联 NAPI 或媒体资源生命周期",
            vec!["使用匹配版本的符号文件还原业务栈，不把系统栈末端当作根因".to_owned()],
        )
    } else {
        return;
    };
    diagnostics.push(runtime_diagnostic(
        rule,
        HarmonyDiagnosticDomain::Hilog,
        severity,
        line_number,
        title,
        line,
        summary,
        steps,
    ));
}

fn analyze_webview_log(line_number: usize, line: &str, diagnostics: &mut Vec<HarmonyDiagnostic>) {
    let lower = line.to_ascii_lowercase();
    let explicit_web_failure = [
        "webviewcontroller is not initialized",
        "controller not attached",
        "javascript proxy",
        "runjavascript failed",
        "ssl error",
        "net::err_",
    ]
    .iter()
    .any(|pattern| lower.contains(pattern));
    let web_permission_failure = lower.contains("permission denied")
        && ["web", "chromium", "camera", "microphone", "geolocation"]
            .iter()
            .any(|pattern| lower.contains(pattern));
    if explicit_web_failure || web_permission_failure {
        diagnostics.push(runtime_diagnostic(
            "HMY-025-WEBVIEW-RUNTIME",
            HarmonyDiagnosticDomain::WebView,
            HarmonyDiagnosticSeverity::Error,
            line_number,
            "WebView 加载、桥接或权限失败",
            line,
            "关联 URL、controller attached、page ready、权限与证书阶段定位失败边界",
            vec![
                "先修复生命周期和权限根因，不通过关闭证书校验规避错误".to_owned(),
                "对注入脚本和桥接输入做最小权限与数据校验".to_owned(),
            ],
        ));
    }
}

fn analyze_video_log(line_number: usize, line: &str, diagnostics: &mut Vec<HarmonyDiagnostic>) {
    let lower = line.to_ascii_lowercase();
    let (rule, title, summary) =
        if lower.contains("first frame") && (lower.contains("timeout") || lower.contains("slow")) {
            (
                "HMY-026-FIRST-FRAME",
                "视频首帧超时",
                "分解数据准备、解码器准备、Surface 绑定和首帧渲染耗时",
            )
        } else if lower.contains("surface")
            && (lower.contains("invalid") || lower.contains("lost") || lower.contains("released"))
        {
            (
                "HMY-026-SURFACE-LIFECYCLE",
                "视频 Surface 生命周期冲突",
                "让 Surface 绑定/解绑与可见性及播放器状态机严格串行",
            )
        } else if (lower.contains("decoder") || lower.contains("avplayer"))
            && (lower.contains("resource") || lower.contains("limit") || lower.contains("failed"))
        {
            (
                "HMY-026-DECODER-POOL",
                "播放器或解码器资源耗尽",
                "限制播放器池和预加载窗口，离屏实例立即暂停并释放资源",
            )
        } else if lower.contains("dropped frame")
            || lower.contains("frame drop")
            || lower.contains("jank")
        {
            (
                "HMY-026-FRAME-DROP",
                "视频播放或滑动掉帧",
                "关联 UI 线程长任务、解码、Surface 切换和列表复用时序",
            )
        } else {
            return;
        };
    diagnostics.push(runtime_diagnostic(
        rule,
        HarmonyDiagnosticDomain::VideoPerformance,
        HarmonyDiagnosticSeverity::Error,
        line_number,
        title,
        line,
        summary,
        vec!["修改后通过受控 hilog 采样复测首帧、掉帧、实例数和内存".to_owned()],
    ));
}

#[allow(clippy::too_many_arguments)]
fn source_diagnostic(
    rule_id: &'static str,
    domain: HarmonyDiagnosticDomain,
    severity: HarmonyDiagnosticSeverity,
    path: &str,
    line: usize,
    title: &str,
    message: String,
    evidence: impl Into<String>,
    repair_summary: &str,
    steps: Vec<String>,
    patch_guidance: Vec<String>,
) -> HarmonyDiagnostic {
    let evidence = bounded_text(&evidence.into());
    HarmonyDiagnostic {
        rule_id,
        domain,
        severity,
        location: HarmonyDiagnosticLocation {
            path: Some(path.to_owned()),
            line: Some(line),
        },
        title: title.to_owned(),
        message,
        evidence: vec![evidence],
        repair: HarmonyRepairSuggestion {
            summary: repair_summary.to_owned(),
            steps,
            patch_guidance,
            verification: vec![
                "通过现有 Codex exec/approval 执行 hvigor 复建".to_owned(),
                "通过现有 hilog 读取链验证问题不再出现".to_owned(),
            ],
            requires_patch_approval: true,
        },
    }
}

#[allow(clippy::too_many_arguments)]
fn runtime_diagnostic(
    rule_id: &'static str,
    domain: HarmonyDiagnosticDomain,
    severity: HarmonyDiagnosticSeverity,
    line_number: usize,
    title: &str,
    evidence: &str,
    repair_summary: &str,
    steps: Vec<String>,
) -> HarmonyDiagnostic {
    let evidence = bounded_text(evidence);
    HarmonyDiagnostic {
        rule_id,
        domain,
        severity,
        location: HarmonyDiagnosticLocation {
            path: None,
            line: Some(line_number),
        },
        title: title.to_owned(),
        message: evidence.clone(),
        evidence: vec![evidence],
        repair: HarmonyRepairSuggestion {
            summary: repair_summary.to_owned(),
            steps,
            patch_guidance: vec![
                "由 Agent 定位对应源码后生成最小 Patch，并进入文件审批".to_owned(),
            ],
            verification: vec![
                "经现有 exec/approval 复建并部署".to_owned(),
                "重新采集同场景 hilog，比较规则命中与性能指标".to_owned(),
            ],
            requires_patch_approval: true,
        },
    }
}

fn function_body(source: &str, marker: &str) -> Option<String> {
    let start = source.find(marker)?;
    let body_start = source[start..].find('{')? + start;
    let mut depth = 0usize;
    for (offset, character) in source[body_start..].char_indices() {
        match character {
            '{' => depth += 1,
            '}' => {
                depth = depth.saturating_sub(1);
                if depth == 0 {
                    return Some(source[body_start + 1..body_start + offset].to_owned());
                }
            }
            _ => {}
        }
    }
    None
}

fn line_of(source: &str, marker: &str) -> usize {
    line_of_any(source, &[marker])
}

fn line_of_any(source: &str, markers: &[&str]) -> usize {
    source
        .lines()
        .position(|line| markers.iter().any(|marker| line.contains(marker)))
        .map_or(1, |index| index + 1)
}

fn first_matching_line(source: &str, markers: &[&str]) -> String {
    source
        .lines()
        .map(str::trim)
        .find(|line| markers.iter().any(|marker| line.contains(marker)))
        .unwrap_or(source)
        .to_owned()
}

fn deduplicate(diagnostics: Vec<HarmonyDiagnostic>) -> Vec<HarmonyDiagnostic> {
    let mut output = Vec::new();
    for diagnostic in diagnostics {
        if output.len() >= MAX_DIAGNOSTICS {
            break;
        }
        if !output.iter().any(|existing: &HarmonyDiagnostic| {
            existing.rule_id == diagnostic.rule_id
                && existing.evidence.first() == diagnostic.evidence.first()
        }) {
            output.push(diagnostic);
        }
    }
    output
}

fn bounded_text(value: &str) -> String {
    let mut output = value.chars().take(MAX_EVIDENCE_CHARS).collect::<String>();
    if value.chars().count() > MAX_EVIDENCE_CHARS {
        output.push('…');
    }
    output
}

fn render_path(path: &Path) -> String {
    path.display().to_string().replace('\\', "/")
}
