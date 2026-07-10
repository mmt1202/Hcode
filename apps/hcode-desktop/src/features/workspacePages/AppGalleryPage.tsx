import { useState } from "react";
import type { AppServerRuntimeController } from "../../app-server/runtimeTypes";
import type { HcodeProjectAnalyzeResponse } from "../../generated/app-server/v2/HcodeProjectAnalyzeResponse";
import { SettingsDataList } from "../settings/pages/SettingsDataList";

export function AppGalleryPage({ runtime }: { runtime: AppServerRuntimeController }) {
  const thread = runtime.selectedThread;
  const tools = runtime.hcodeSettings?.toolchainReports ?? [];
  const apps = runtime.apps?.data ?? [];
  const projectRoot = thread?.cwd
    ?? runtime.connection.workspaceRoot
    ?? runtime.hcodeSettings?.toolchainWorkspaceRoot
    ?? "";
  const [analysis, setAnalysis] = useState<HcodeProjectAnalyzeResponse | null>(null);
  const [status, setStatus] = useState<string | null>(null);

  async function runAnalysis() {
    if (!projectRoot) {
      setStatus("缺少真实项目路径");
      return;
    }

    setStatus("正在调用 hcodeProject/analyze...");
    try {
      const response = await runtime.analyzeProject({ projectRoot });
      setAnalysis(response);
      setStatus(response.summary);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "上架基础分析失败");
    }
  }

  return (
    <div className="workspace-page appgallery-page">
      <header className="workspace-page-header">
        <div>
          <h2>AppGallery 上架检查</h2>
          <p>manifest、权限、资源、签名、隐私、WebView 和视频风险入口；检查结果必须来自真实后端能力。</p>
        </div>
        <div className="workspace-page-actions">
          <span className="settings-state-pill">{projectRoot || "未选择工作区"}</span>
          <button type="button" className="workspace-action-button" disabled={!projectRoot} onClick={() => void runAnalysis()}>
            基础分析
          </button>
        </div>
      </header>

      {status ? <p className="integration-note">{status}</p> : null}

      <SettingsDataList
        title="Available local signals"
        emptyLabel="当前没有可用的上架检查信号。"
        items={[
          {
            id: "workspace",
            label: "Workspace",
            meta: thread?.cwd ?? runtime.connection.workspaceRoot ?? runtime.hcodeSettings?.toolchainWorkspaceRoot ?? "未选择真实线程。",
            status: thread ? "selected" : "waiting",
            badges: ["project"],
          },
          ...tools.map((tool) => ({
            id: tool.tool,
            label: tool.tool,
            meta: (tool.detected?.resolvedPath ?? tool.candidateCommands.join(", ")) || "no candidate",
            status: tool.status,
            badges: ["toolchain"],
          })),
        ]}
      />

      <SettingsDataList
        title="App connectors"
        emptyLabel={runtime.errors["app/list"] ?? "app-server 当前没有返回 app/connector。"}
        items={apps.map((app) => ({
          id: app.id,
          label: app.name,
          meta: app.description ?? app.distributionChannel ?? "app-server app/list",
          status: app.isEnabled ? "enabled" : app.isAccessible ? "accessible" : "disabled",
          details: [
            `Install URL: ${app.installUrl ?? "未返回"}`,
            `Plugins: ${app.pluginDisplayNames.join(", ") || "none"}`,
          ],
          badges: [
            ...(app.labels ? Object.values(app.labels).filter((label): label is string => Boolean(label)).slice(0, 4) : []),
            ...(app.distributionChannel ? [app.distributionChannel] : []),
          ],
        }))}
      />

      <SettingsDataList
        title="AppGallery base analysis"
        emptyLabel="尚未执行真实上架基础分析。"
        items={analysis ? [
          {
            id: analysis.projectRoot,
            label: analysis.projectType,
            meta: analysis.summary,
            status: analysis.isHarmonyProject ? "Harmony project" : "non-Harmony",
            details: [
              `Modules: ${analysis.moduleCount}`,
              `Pages: ${analysis.pageCount}`,
              `Components: ${analysis.componentCount}`,
              `APIs: ${analysis.apiFileCount}`,
              `Resources: ${analysis.resourceDirCount}`,
              `Risks: ${analysis.risks.join("；") || "none"}`,
            ],
            badges: ["hcodeProject/analyze", ...analysis.recommendations.slice(0, 3)],
          },
        ] : []}
      />

      <SettingsDataList
        title="AppGallery check signals"
        emptyLabel="当前没有 AppGallery 检查信号。"
        items={[
          {
            id: "manifest",
            label: "Manifest / permission / version",
            meta: analysis ? `${analysis.moduleCount} modules / ${analysis.pageCount} pages` : "运行基础分析后读取项目结构信号。",
            status: analysis ? "analyzed" : "ready",
          },
          {
            id: "signing-privacy",
            label: "签名 / 隐私 / API 风险",
            meta: analysis ? `${analysis.risks.length} risks returned` : "基础分析结果会汇总可见项目风险。",
            status: analysis?.risks.length ? "review" : analysis ? "clear" : "ready",
          },
          {
            id: "media-webview",
            label: "WebView / 视频风险",
            meta: "与视频和 WebView 页面共享真实日志诊断入口，不使用静态报告。",
            status: runtime.connection.status,
          },
        ]}
      />
    </div>
  );
}
