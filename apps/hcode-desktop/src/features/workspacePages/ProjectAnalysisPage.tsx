import { useState } from "react";
import type { HcodeProjectAnalyzeResponse } from "../../generated/app-server/v2/HcodeProjectAnalyzeResponse";
import type { AppServerRuntimeController } from "../../app-server/runtimeTypes";
import { SettingsDataList } from "../settings/pages/SettingsDataList";

export function ProjectAnalysisPage({ runtime }: { runtime: AppServerRuntimeController }) {
  const thread = runtime.selectedThread;
  const reports = runtime.hcodeSettings?.toolchainReports ?? [];
  const workspaceRoot = runtime.hcodeSettings?.toolchainWorkspaceRoot ?? thread?.cwd ?? runtime.connection.codexHome ?? "未返回";
  const [result, setResult] = useState<HcodeProjectAnalyzeResponse | null>(null);
  const [status, setStatus] = useState<string | null>(null);

  async function runAnalysis() {
    if (!workspaceRoot || workspaceRoot === "未返回") {
      setStatus("没有可用于分析的项目路径");
      return;
    }

    setStatus("正在调用 hcodeProject/analyze...");
    try {
      const response = await runtime.analyzeProject({ projectRoot: workspaceRoot });
      setResult(response);
      setStatus("项目分析已返回真实结果");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "项目分析失败");
    }
  }

  return (
    <div className="workspace-page hcode-analysis-page">
      <header className="workspace-page-header">
        <div>
          <h2>项目分析报告</h2>
          <p>从真实线程、工作目录、配置层和 HCode settings 汇总项目状态；可直接调用真实 hcodeProject/analyze。</p>
        </div>
        <div className="workspace-page-actions">
          <span className="settings-state-pill">{workspaceRoot}</span>
          <button type="button" className="workspace-action-button" onClick={() => void runAnalysis()}>
            分析项目
          </button>
        </div>
      </header>

      <section className="workspace-metric-grid">
        <div>
          <span>Config layers</span>
          <strong>{runtime.config?.layers?.length ?? 0}</strong>
        </div>
        <div>
          <span>Toolchain</span>
          <strong>{reports.filter((report) => report.status === "available").length}/{reports.length}</strong>
        </div>
        <div>
          <span>Providers</span>
          <strong>{runtime.hcodeSettings?.providerCount ?? runtime.providerConfig?.providerCount ?? 0}</strong>
        </div>
        <div>
          <span>Docs</span>
          <strong>{runtime.docsSummary?.documentCount ?? 0}</strong>
        </div>
      </section>

      {status ? <p className="integration-note">{status}</p> : null}

      <SettingsDataList
        title="Current project signals"
        emptyLabel="当前没有真实项目信号。"
        items={[
          {
            id: "workspace",
            label: "Workspace",
            meta: workspaceRoot,
            status: runtime.connection.status,
            badges: ["app-server", runtime.connection.platformOs ?? "unknown OS"],
          },
          {
            id: "thread",
            label: thread?.title ?? "No selected thread",
            meta: thread?.cwd ?? "选择或创建真实线程后显示工作目录。",
            status: thread?.status ?? "waiting",
            badges: [thread?.modelProvider ?? runtime.config?.config.model_provider ?? "provider unknown"],
          },
          {
            id: "settings",
            label: "HCode settings summary",
            meta: runtime.hcodeSettings?.toolchainSummary ?? runtime.errors["hcodeSettings/read"] ?? "等待 hcodeSettings/read",
            status: runtime.hcodeSettings ? "read" : "pending",
            badges: ["hcodeSettings/read"],
          },
        ]}
      />

      <SettingsDataList
        title="Analyze result"
        emptyLabel="尚未执行真实项目分析。"
        items={result ? [
          {
            id: result.projectRoot,
            label: result.projectType,
            meta: result.summary,
            status: result.isHarmonyProject ? "Harmony project" : "non-Harmony",
            details: [
              `Modules: ${result.moduleCount}`,
              `Pages: ${result.pageCount}`,
              `Components: ${result.componentCount}`,
              `Routes: ${result.routeFileCount}`,
              `APIs: ${result.apiFileCount}`,
              `State files: ${result.stateFileCount}`,
              `Resources: ${result.resourceDirCount}`,
            ],
            badges: [...result.risks.slice(0, 3), ...result.recommendations.slice(0, 2)],
          },
        ] : []}
      />
    </div>
  );
}
