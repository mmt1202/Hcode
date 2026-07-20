import { useMemo, useState } from "react";
import type { AppServerRuntimeController } from "../../../app-server/runtimeTypes";
import { SettingsDataList } from "./SettingsDataList";
import {
  formatNumber,
  selectWorkspacePath,
  type DiagnosticsSummaryResponse,
  type DocsSearchResponse,
  type ProjectAnalyzeResponse,
  type ToolDetectResponse,
} from "./productSettingsShared";
import { requireDocsIndexJson } from "../../../app-server/docsIndexStore";

export function DiagnosticsSettingsPanel({ runtime }: { runtime: AppServerRuntimeController }) {
  const workspaceRoot = selectWorkspacePath(runtime);
  const [status, setStatus] = useState<string | null>(null);
  const [detection, setDetection] = useState<ToolDetectResponse | null>(null);
  const [summary, setSummary] = useState<DiagnosticsSummaryResponse | null>(null);
  const reports = detection?.reports ?? runtime.hcodeSettings?.toolchainReports ?? [];
  const primaryTool = useMemo(
    () => reports.find((report) => report.status === "available") ?? reports[0] ?? null,
    [reports],
  );
  const availableCount = reports.filter((report) => report.status === "available").length;
  const errorEntries = Object.entries(runtime.errors);

  async function refreshDiagnostics() {
    setStatus("正在刷新诊断状态...");
    try {
      await runtime.refreshCapabilityState();
      setStatus("诊断状态已刷新");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "诊断状态刷新失败");
    }
  }

  async function detectTools() {
    if (!workspaceRoot) {
      setStatus("请选择工作区后再检测 HCode 工具链");
      return;
    }
    setStatus("正在检测 HCode 工具链...");
    try {
      const response = await runtime.detectHcodeTools({ candidatePaths: null, workspaceRoot });
      setDetection(response);
      setStatus(response.summary);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "工具链检测失败");
    }
  }

  async function summarize() {
    if (!workspaceRoot) {
      setStatus("请选择工作区后再汇总诊断");
      return;
    }
    if (!primaryTool) {
      setStatus("当前没有可用于诊断汇总的工具");
      return;
    }

    setStatus("正在汇总真实诊断...");
    try {
      const response = await runtime.summarizeDiagnostics({
        stderr: primaryTool.status === "available" ? `${primaryTool.tool} status available` : `${primaryTool.tool} status missing`,
        stdout: workspaceRoot,
        status: primaryTool.status === "available" ? "succeeded" : "failed",
        tool: primaryTool.tool,
      });
      setSummary(response);
      setStatus("诊断汇总已返回真实结果");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "诊断汇总失败");
    }
  }

  return (
    <div className="settings-form-surface">
      <section className="settings-field-group">
        <header className="settings-card-header">
          <div>
            <h2>Runtime diagnostics</h2>
            <p>聚合当前桌面壳、app-server、工具链、sandbox 和错误状态，全部读取真实运行时。</p>
          </div>
          <div className="settings-button-row">
            <button type="button" onClick={() => void refreshDiagnostics()}>刷新</button>
            <button type="button" disabled={!workspaceRoot} onClick={() => void detectTools()}>检测工具链</button>
            <button type="button" disabled={!workspaceRoot} onClick={() => void summarize()}>汇总诊断</button>
          </div>
        </header>
        {status ? <p className="integration-note">{status}</p> : null}
        <div className="settings-metric-row">
          <div>
            <span>Connection</span>
            <strong>{runtime.connection.status}</strong>
          </div>
          <div>
            <span>Runtime errors</span>
            <strong>{errorEntries.length}</strong>
          </div>
          <div>
            <span>Available tools</span>
            <strong>{availableCount}/{reports.length}</strong>
          </div>
          <div>
            <span>Windows sandbox</span>
            <strong>{runtime.windowsSandboxReadiness?.status ?? "未返回"}</strong>
          </div>
        </div>
      </section>

      <SettingsDataList
        title="Toolchain reports"
        emptyLabel="当前没有工具链检测结果。"
        items={reports.map((report) => ({
          id: report.tool,
          label: report.tool,
          meta: (report.detected?.resolvedPath ?? report.candidateCommands.join(", ")) || "未返回",
          status: report.status,
          details: [
            `Candidates: ${report.candidateCommands.join(", ") || "none"}`,
            `Resolved: ${report.detected?.resolvedPath ?? "未返回"}`,
          ],
          badges: [report.status],
        }))}
      />

      <SettingsDataList
        title="Runtime errors"
        emptyLabel="当前没有 runtime 读取错误。"
        items={errorEntries.map(([scope, message]) => ({
          id: scope,
          label: scope,
          meta: message,
          status: "error",
          badges: ["runtime"],
        }))}
      />

      <SettingsDataList
        title="Diagnostics summary"
        emptyLabel="尚未执行真实诊断汇总。"
        items={summary ? [
          {
            id: "summary",
            label: "Summary",
            meta: summary.summary,
            status: `${summary.diagnostics.length} diagnostics`,
            badges: summary.diagnostics.slice(0, 4).map((diagnostic) => `${diagnostic.tool}:${diagnostic.severity}`),
          },
          ...summary.diagnostics.slice(0, 12).map((diagnostic, index) => ({
            id: `${diagnostic.tool}:${diagnostic.location ?? index}`,
            label: diagnostic.message,
            meta: diagnostic.location ?? diagnostic.kind,
            status: diagnostic.severity,
            badges: [diagnostic.tool, diagnostic.kind],
          })),
        ] : []}
      />
    </div>
  );
}

export function DocsSettingsPanel({ runtime }: { runtime: AppServerRuntimeController }) {
  const docs = runtime.docsSummary;
  const [query, setQuery] = useState("aboutToAppear");
  const [result, setResult] = useState<DocsSearchResponse | null>(null);
  const [status, setStatus] = useState<string | null>(null);

  async function runSearch() {
    const trimmed = query.trim();
    if (!trimmed) {
      setStatus("请输入要搜索的文档关键词");
      return;
    }

    setStatus("正在搜索 OpenHarmony docs...");
    try {
      const response = await runtime.searchDocs({ indexJson: requireDocsIndexJson(), limit: 8, query: trimmed });
      setResult(response);
      setStatus(`已返回 ${response.results.length} 条真实文档结果`);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "文档搜索失败");
    }
  }

  return (
    <div className="settings-form-surface">
      <section className="settings-field-group">
        <header className="settings-card-header">
          <div>
            <h2>OpenHarmony docs index</h2>
            <p>读取真实 docs 源仓库、source commit 和索引状态，并支持直接搜索文档内容。</p>
          </div>
          <span className="settings-state-pill">{docs ? `${docs.documentCount} docs` : "not indexed"}</span>
        </header>
        <div className="settings-inline-form single">
          <label>
            <span>Search</span>
            <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="搜索 OpenHarmony docs" />
          </label>
          <button type="button" onClick={() => void runSearch()}>搜索</button>
        </div>
        {status ? <p className="integration-note">{status}</p> : null}
      </section>

      <SettingsDataList
        title="Docs source"
        emptyLabel={runtime.errors["hcodeDocs/index/summary"] ?? "app-server 尚未返回 OpenHarmony docs index 摘要。"}
        items={docs ? [
          {
            id: docs.sourceRepository,
            label: docs.sourceRepository,
            meta: "hcodeDocs/index/summary",
            status: `${docs.documentCount} documents`,
            details: [
              `Source commit: ${docs.sourceCommit ?? "未返回"}`,
              "Search index: HCode desktop local index store",
            ],
            badges: ["docs", "@docs"],
          },
        ] : []}
      />

      <SettingsDataList
        title="Search results"
        emptyLabel="尚未执行真实 docs 搜索。"
        items={result ? result.results.map((item) => ({
          id: item.relativePath,
          label: item.title,
          meta: item.snippet,
          status: item.score.toFixed(1),
          details: [
            `Path: ${item.relativePath}`,
            `Headings: ${item.headings.join(", ") || "none"}`,
            `Source URL: ${item.sourceUrl}`,
          ],
          badges: item.matchedTerms,
        })) : []}
      />
    </div>
  );
}

export function HarmonySettingsPanel({ runtime }: { runtime: AppServerRuntimeController }) {
  const workspaceRoot = selectWorkspacePath(runtime);
  const [status, setStatus] = useState<string | null>(null);
  const [detection, setDetection] = useState<ToolDetectResponse | null>(null);
  const [analysis, setAnalysis] = useState<ProjectAnalyzeResponse | null>(null);
  const reports = detection?.reports ?? runtime.hcodeSettings?.toolchainReports ?? [];
  const providerCount = runtime.hcodeSettings?.providerCount ?? runtime.providerConfig?.providerCount ?? 0;

  async function detectTools() {
    if (!workspaceRoot) {
      setStatus("请选择工作区后再检测 Harmony 工具链");
      return;
    }
    setStatus("正在检测 Harmony 工具链...");
    try {
      const response = await runtime.detectHcodeTools({ candidatePaths: null, workspaceRoot });
      setDetection(response);
      setStatus(response.summary);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "工具链检测失败");
    }
  }

  async function analyzeProject() {
    if (!workspaceRoot) {
      setStatus("请选择工作区后再分析项目");
      return;
    }
    setStatus("正在分析当前项目...");
    try {
      const response = await runtime.analyzeProject({ projectRoot: workspaceRoot });
      setAnalysis(response);
      setStatus(response.summary);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "项目分析失败");
    }
  }

  return (
    <div className="settings-form-surface">
      <section className="settings-field-group">
        <header className="settings-card-header">
          <div>
            <h2>Harmony toolchain</h2>
            <p>聚合 Harmony 工具链、项目识别、docs 索引和 provider 状态，作为 HCode 专属能力入口。</p>
          </div>
          <div className="settings-button-row">
            <button type="button" disabled={!workspaceRoot} onClick={() => void detectTools()}>检测工具链</button>
            <button type="button" disabled={!workspaceRoot} onClick={() => void analyzeProject()}>项目分析</button>
          </div>
        </header>
        {status ? <p className="integration-note">{status}</p> : null}
        <div className="settings-metric-row">
          <div>
            <span>Workspace</span>
            <strong>{workspaceRoot}</strong>
          </div>
          <div>
            <span>Tools</span>
            <strong>{reports.filter((report) => report.status === "available").length}/{reports.length}</strong>
          </div>
          <div>
            <span>Docs</span>
            <strong>{runtime.docsSummary ? formatNumber(runtime.docsSummary.documentCount) : "--"}</strong>
          </div>
          <div>
            <span>Providers</span>
            <strong>{providerCount}</strong>
          </div>
        </div>
      </section>

      <SettingsDataList
        title="Toolchain signals"
        emptyLabel="当前没有工具链检测结果。"
        items={reports.map((report) => ({
          id: report.tool,
          label: report.tool,
          meta: (report.detected?.resolvedPath ?? report.candidateCommands.join(", ")) || "未返回",
          status: report.status,
          badges: [report.status],
        }))}
      />

      <SettingsDataList
        title="Project analysis"
        emptyLabel="尚未执行真实项目分析。"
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
    </div>
  );
}
