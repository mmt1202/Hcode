import { useMemo, useState } from "react";
import type { HcodeDiagnosticsSummarizeResponse } from "../../generated/app-server/v2/HcodeDiagnosticsSummarizeResponse";
import type { AppServerRuntimeController } from "../../app-server/runtimeTypes";
import { SettingsDataList } from "../settings/pages/SettingsDataList";

export function DiagnosticsPage({ runtime }: { runtime: AppServerRuntimeController }) {
  const reports = runtime.hcodeSettings?.toolchainReports ?? [];
  const selectedThread = runtime.selectedThread;
  const primaryTool = useMemo(() => reports.find((report) => report.status === "available") ?? reports[0] ?? null, [reports]);
  const [result, setResult] = useState<HcodeDiagnosticsSummarizeResponse | null>(null);
  const [status, setStatus] = useState<string | null>(null);

  async function runSummary() {
    if (!primaryTool) {
      setStatus("没有可用于汇总的工具链信息");
      return;
    }

    setStatus("正在调用 hcodeDiagnostics/summarize...");
    try {
      const response = await runtime.summarizeDiagnostics({
        stderr: primaryTool.status === "available" ? `${primaryTool.tool} status available` : `${primaryTool.tool} status missing`,
        stdout: selectedThread?.cwd ?? runtime.hcodeSettings?.toolchainWorkspaceRoot ?? "workspace unknown",
        status: primaryTool.status === "available" ? "succeeded" : "failed",
        tool: primaryTool.tool,
      });
      setResult(response);
      setStatus("诊断汇总已返回真实结果");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "诊断汇总失败");
    }
  }

  return (
    <div className="workspace-page diagnostics-page">
      <header className="workspace-page-header">
        <div>
          <h2>构建诊断</h2>
          <p>展示真实 HCode 工具链检测状态，并可调用 hcodeDiagnostics/summarize 汇总诊断。</p>
        </div>
        <div className="workspace-page-actions">
          <span className="settings-state-pill">{runtime.hcodeSettings?.toolchainSummary ?? "waiting"}</span>
          <button type="button" className="workspace-action-button" onClick={() => void runSummary()}>
            汇总诊断
          </button>
        </div>
      </header>

      {status ? <p className="integration-note">{status}</p> : null}

      <SettingsDataList
        title="Toolchain reports"
        emptyLabel={runtime.errors["hcodeSettings/read"] ?? "app-server 当前没有返回工具链检测。"}
        items={reports.map((report) => ({
          id: report.tool,
          label: report.tool,
          meta: (report.detected?.resolvedPath ?? report.candidateCommands.join(", ")) || "no candidate",
          status: report.status,
          details: [`Candidates: ${report.candidateCommands.join(", ") || "none"}`],
          badges: ["toolchain", report.status],
        }))}
      />

      <SettingsDataList
        title="Diagnostics summary"
        emptyLabel="尚未执行真实诊断汇总。"
        items={result ? [
          {
            id: "summary",
            label: "Summary",
            meta: result.summary,
            status: `${result.diagnostics.length} diagnostics`,
            badges: result.diagnostics.slice(0, 4).map((diagnostic) => `${diagnostic.tool}:${diagnostic.severity}`),
          },
          ...result.diagnostics.slice(0, 12).map((diagnostic, index) => ({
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
