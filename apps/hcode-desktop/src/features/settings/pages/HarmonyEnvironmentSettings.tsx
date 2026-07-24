import { useMemo, useState } from "react";
import { AlertTriangle, CheckCircle2, Code2, FileCode2, Hammer, MonitorSmartphone, PackageCheck, RefreshCw, SquareTerminal } from "lucide-react";
import type { AppServerRuntimeController } from "../../../app-server/runtimeTypes";
import type { HcodeToolAction } from "../../../generated/app-server/v2/HcodeToolAction";
import { HCodeSelect, type HCodeSelectOption } from "../../../ui/select";
import { docsIndexStatus, harmonyToolchainHealth, harmonyToolMetadata } from "./harmonySettingsModel";
import { formatNumber, selectWorkspacePath, type ProjectAnalyzeResponse, type ToolDetectResponse } from "./productSettingsShared";
import "../settingsHarmonyWorkbench.css";

type CommandPreset = "install" | "build" | "devices";

const commandOptions: HCodeSelectOption<CommandPreset>[] = [
  { value: "install", label: "安装项目依赖", description: "生成 OHPM 安装命令", group: "项目" },
  { value: "build", label: "构建 HAP", description: "生成 Hvigor assembleHap 命令", group: "项目" },
  { value: "devices", label: "列出设备", description: "生成 HDC 设备检测命令", group: "设备" },
];

function commandAction(preset: CommandPreset): HcodeToolAction {
  if (preset === "install") return "ohpmInstall";
  if (preset === "devices") return "hdcListTargets";
  return { hvigorBuild: { task: "assembleHap" } };
}

export function HarmonyEnvironmentSettings({ runtime }: { runtime: AppServerRuntimeController }) {
  const workspaceRoot = selectWorkspacePath(runtime);
  const [status, setStatus] = useState<string | null>(null);
  const [detection, setDetection] = useState<ToolDetectResponse | null>(null);
  const [analysis, setAnalysis] = useState<ProjectAnalyzeResponse | null>(null);
  const [commandPreset, setCommandPreset] = useState<CommandPreset>("install");
  const [commandPreview, setCommandPreview] = useState<Awaited<ReturnType<AppServerRuntimeController["buildHcodeToolCommand"]>> | null>(null);
  const reports = detection?.reports ?? runtime.hcodeSettings?.toolchainReports ?? [];
  const providerCount = runtime.hcodeSettings?.providerCount ?? runtime.providerConfig?.providerCount ?? 0;
  const health = useMemo(() => harmonyToolchainHealth(reports), [reports]);
  const docsStatus = docsIndexStatus(runtime.docsSummary?.documentCount, runtime.docsSummary?.sourceCommit);

  async function detectTools() {
    if (!workspaceRoot) return setStatus("请选择工作区后再检测 Harmony 工具链");
    setStatus("正在检测 Harmony 工具链…");
    try {
      const response = await runtime.detectHcodeTools({ candidatePaths: null, workspaceRoot });
      setDetection(response);
      setStatus(response.summary);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "工具链检测失败");
    }
  }

  async function analyzeProject() {
    if (!workspaceRoot) return setStatus("请选择工作区后再分析项目");
    setStatus("正在分析当前项目…");
    try {
      const response = await runtime.analyzeProject({ projectRoot: workspaceRoot });
      setAnalysis(response);
      setStatus(response.summary);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "项目分析失败");
    }
  }

  async function previewCommand() {
    if (!workspaceRoot) return setStatus("请选择工作区后再生成命令");
    setStatus("正在生成安全命令预览…");
    try {
      const response = await runtime.buildHcodeToolCommand({ workspaceRoot, action: commandAction(commandPreset) });
      setCommandPreview(response);
      setStatus(response.actionDescription);
    } catch (error) {
      setCommandPreview(null);
      setStatus(error instanceof Error ? error.message : "命令生成失败");
    }
  }

  return <div className="settings-form-surface settings-harmony-workbench" data-setting-id="harmony.toolchain" tabIndex={-1}>
    <section className="settings-harmony-overview">
      <div><span className="settings-harmony-overview-icon"><Code2 size={22} /></span><div><h2>Harmony 开发环境</h2><p>检测构建、依赖、设备和日志工具，并核对当前项目是否具备完整开发条件。</p></div></div>
      <div><span className={health.requiredReady ? "is-ready" : "is-warning"}>{health.requiredReady ? "核心工具已就绪" : "环境需要处理"}</span><button type="button" className="settings-secondary-action" disabled={!workspaceRoot} onClick={() => void detectTools()}><RefreshCw size={14} />重新检测</button></div>
    </section>

    <section className="settings-harmony-metrics">
      <div><span>环境健康度</span><strong>{health.percent}%</strong></div>
      <div><span>可用工具</span><strong>{health.available}/{health.total}</strong></div>
      <div><span>文档索引</span><strong>{runtime.docsSummary ? formatNumber(runtime.docsSummary.documentCount) : "--"}</strong></div>
      <div><span>模型服务商</span><strong>{providerCount}</strong></div>
    </section>

    {status ? <p className={`settings-harmony-feedback${/失败|缺少|请选择|错误/.test(status) ? " is-error" : ""}`}>{/失败|缺少|请选择|错误/.test(status) ? <AlertTriangle size={15} /> : <CheckCircle2 size={15} />}{status}</p> : null}

    <section className="settings-harmony-context">
      <header><div><h2>当前开发上下文</h2><p>工具检测和项目分析都基于这里显示的真实工作区。</p></div><button type="button" disabled={!workspaceRoot} onClick={() => void analyzeProject()}><FileCode2 size={14} />分析项目</button></header>
      <div><span>工作区</span><strong>{workspaceRoot || "尚未选择工作区"}</strong><span>项目类型</span><strong>{analysis?.projectType ?? "尚未分析"}</strong><span>Harmony 项目</span><strong>{analysis ? (analysis.isHarmonyProject ? "是" : "否") : "--"}</strong><span>文档状态</span><strong className={docsStatus.healthy ? "is-ready" : "is-warning"}>{docsStatus.label}</strong></div>
    </section>

    <section className="settings-harmony-tools">
      <header><div><h2>工具链状态</h2><p>路径和状态来自 Runtime 实际检测，不使用前端模拟值。</p></div><span>{health.missing ? `${health.missing} 项缺失` : "全部可用"}</span></header>
      <div>{reports.length ? reports.map((report) => {
        const metadata = harmonyToolMetadata(report.tool);
        const available = report.status === "available";
        const resolved = (report.detected?.resolvedPath ?? report.candidateCommands.join(", ")) || "未检测到候选命令";
        return <article key={report.tool} className={available ? "is-ready" : "is-missing"}><span className="settings-harmony-tool-icon">{report.tool === "hvigor" ? <Hammer size={18} /> : report.tool === "ohpm" ? <PackageCheck size={18} /> : report.tool === "hdc" ? <MonitorSmartphone size={18} /> : <SquareTerminal size={18} />}</span><div><strong>{metadata.label}{metadata.required ? <em>核心</em> : null}</strong><p>{metadata.purpose}</p><code>{resolved}</code></div><span>{available ? "可用" : report.status}</span></article>;
      }) : <div className="settings-harmony-empty"><Hammer size={28} /><strong>尚未检测工具链</strong><p>选择工作区后运行检测，查看 Hvigor、OHPM、HDC 和 HiLog 状态。</p></div>}</div>
    </section>

    <section className="settings-harmony-command">
      <header><div><h2>安全命令预览</h2><p>由 Runtime 根据工作区与工具检测结果生成命令；这里只预览，不会自动执行。</p></div></header>
      <div className="settings-harmony-command-form"><HCodeSelect ariaLabel="Harmony 命令" value={commandPreset} options={commandOptions} onChange={setCommandPreset} /><button type="button" disabled={!workspaceRoot} onClick={() => void previewCommand()}><SquareTerminal size={14} />生成预览</button></div>
      {commandPreview ? <div className="settings-harmony-command-preview"><span>工具</span><strong>{commandPreview.tool}</strong><span>工作目录</span><strong>{commandPreview.workingDir}</strong><span>命令</span><code>{[commandPreview.program, ...commandPreview.args].join(" ")}</code><p>{commandPreview.actionDescription}</p></div> : null}
    </section>

    <section className="settings-harmony-analysis">
      <header><div><h2>项目分析</h2><p>识别模块、页面、组件、API、资源和潜在风险。</p></div><span>{analysis ? (analysis.isHarmonyProject ? "Harmony" : analysis.projectType) : "未分析"}</span></header>
      {analysis ? <><div className="settings-harmony-analysis-metrics"><div><span>模块</span><strong>{analysis.moduleCount}</strong></div><div><span>页面</span><strong>{analysis.pageCount}</strong></div><div><span>组件</span><strong>{analysis.componentCount}</strong></div><div><span>API 文件</span><strong>{analysis.apiFileCount}</strong></div><div><span>资源目录</span><strong>{analysis.resourceDirCount}</strong></div></div>{analysis.risks.length ? <div className="settings-harmony-risks"><h3>风险</h3>{analysis.risks.map((risk) => <p key={risk}><AlertTriangle size={14} />{risk}</p>)}</div> : null}{analysis.recommendations.length ? <div className="settings-harmony-recommendations"><h3>建议</h3>{analysis.recommendations.map((item) => <p key={item}><CheckCircle2 size={14} />{item}</p>)}</div> : null}</> : <div className="settings-harmony-empty"><FileCode2 size={28} /><strong>尚未分析当前项目</strong><p>运行项目分析后显示结构统计、风险和修复建议。</p></div>}
    </section>
  </div>;
}
