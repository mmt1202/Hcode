import { useMemo, useState } from "react";
import type { CommandExecResponse } from "../../generated/app-server/v2/CommandExecResponse";
import type { HcodeDiagnosticsSummarizeResponse } from "../../generated/app-server/v2/HcodeDiagnosticsSummarizeResponse";
import type { HcodeToolsBuildCommandResponse } from "../../generated/app-server/v2/HcodeToolsBuildCommandResponse";
import type { HcodeToolsDetectResponse } from "../../generated/app-server/v2/HcodeToolsDetectResponse";
import type { HcodeToolAction } from "../../generated/app-server/v2/HcodeToolAction";
import type { AppServerRuntimeController } from "../../app-server/runtimeTypes";
import { SettingsDataList } from "../settings/pages/SettingsDataList";

const toolActions: Array<{ label: string; action: HcodeToolAction }> = [
  { label: "hvigor build", action: { hvigorBuild: { task: ":app:build" } } },
  { label: "ohpm install", action: "ohpmInstall" },
  { label: "hdc targets", action: "hdcListTargets" },
  { label: "hilog latest", action: { hilogRead: { lines: 200 } } },
];

function actionKey(action: HcodeToolAction) {
  return typeof action === "string" ? action : Object.keys(action)[0] ?? "unknown";
}

export function DiagnosticsPage({ runtime }: { runtime: AppServerRuntimeController }) {
  const selectedThread = runtime.selectedThread;
  const workspaceRoot = selectedThread?.cwd
    ?? runtime.connection.workspaceRoot
    ?? runtime.hcodeSettings?.toolchainWorkspaceRoot
    ?? "";
  const [detection, setDetection] = useState<HcodeToolsDetectResponse | null>(null);
  const reports = detection?.reports ?? runtime.hcodeSettings?.toolchainReports ?? [];
  const primaryTool = useMemo(() => reports.find((report) => report.status === "available") ?? reports[0] ?? null, [reports]);
  const [result, setResult] = useState<HcodeDiagnosticsSummarizeResponse | null>(null);
  const [commandResult, setCommandResult] = useState<HcodeToolsBuildCommandResponse | null>(null);
  const [execResult, setExecResult] = useState<CommandExecResponse | null>(null);
  const [status, setStatus] = useState<string | null>(null);

  async function runDetect() {
    if (!workspaceRoot) {
      setStatus("请选择工作区后再检测工具链");
      return;
    }
    setStatus("正在调用 hcodeTools/detect...");
    try {
      const response = await runtime.detectHcodeTools({ candidatePaths: null, workspaceRoot });
      setDetection(response);
      setStatus(response.summary);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "工具链检测失败");
    }
  }

  async function buildCommand(action: HcodeToolAction) {
    if (!workspaceRoot) {
      setStatus("请选择工作区后再生成工具命令");
      return;
    }
    setStatus(`正在调用 hcodeTools/buildCommand: ${actionKey(action)}...`);
    try {
      const response = await runtime.buildHcodeToolCommand({ action, workspaceRoot });
      setCommandResult(response);
      setExecResult(null);
      setStatus(`已生成命令：${response.program} ${response.args.join(" ")}`);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "生成工具命令失败");
    }
  }

  async function runBuiltCommand() {
    if (!commandResult) {
      setStatus("请先生成工具命令");
      return;
    }

    setStatus(`正在通过 command/exec 执行：${commandResult.program} ${commandResult.args.join(" ")}`);
    try {
      const response = await runtime.executeCommand({
        command: [commandResult.program, ...commandResult.args],
        cwd: commandResult.workingDir,
        outputBytesCap: 12000,
        timeoutMs: 120000,
      });
      setExecResult(response);
      setStatus(`命令完成，exit code ${response.exitCode}`);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "命令执行失败");
    }
  }

  async function runSummary() {
    if (!primaryTool) {
      setStatus("没有可用于汇总的工具链信息");
      return;
    }

    setStatus("正在调用 hcodeDiagnostics/summarize...");
    try {
      const response = await runtime.summarizeDiagnostics({
        stderr: primaryTool.status === "available" ? `${primaryTool.tool} status available` : `${primaryTool.tool} status missing`,
        stdout: selectedThread?.cwd ?? runtime.connection.workspaceRoot ?? runtime.hcodeSettings?.toolchainWorkspaceRoot ?? "workspace unknown",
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
          <span className="settings-state-pill">{detection?.summary ?? runtime.hcodeSettings?.toolchainSummary ?? "waiting"}</span>
          <button type="button" className="workspace-action-button" disabled={!workspaceRoot} onClick={() => void runDetect()}>
            重新检测
          </button>
          <button type="button" className="workspace-action-button" disabled={!workspaceRoot} onClick={() => void runSummary()}>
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

      <section className="settings-field-group">
        <header className="settings-card-header">
          <div>
            <h2>Tool command builder</h2>
            <p>
              通过真实 <code>hcodeTools/buildCommand</code> 生成 argv，并可通过
              <code> command/exec </code> 提交到 app-server 执行。
            </p>
          </div>
          <span className="settings-state-pill">{workspaceRoot}</span>
          <button type="button" onClick={() => void runBuiltCommand()} disabled={!commandResult}>
            执行已生成命令
          </button>
        </header>
        <div className="settings-chip-row">
          {toolActions.map(({ action, label }) => (
            <button key={label} type="button" disabled={!workspaceRoot} onClick={() => void buildCommand(action)}>
              {label}
            </button>
          ))}
        </div>
      </section>

      <SettingsDataList
        title="Built tool command"
        emptyLabel="尚未生成真实工具命令。"
        items={commandResult ? [
          {
            id: `${commandResult.tool}:${commandResult.program}`,
            label: commandResult.actionDescription,
            meta: `${commandResult.program} ${commandResult.args.join(" ")}`,
            status: commandResult.tool,
            details: [
              `Working dir: ${commandResult.workingDir}`,
              `Program: ${commandResult.program}`,
              `Args: ${commandResult.args.join(" ") || "none"}`,
              execResult ? `Exit code: ${execResult.exitCode}` : "Execution: not run",
              execResult?.stdout ? `Stdout: ${execResult.stdout.slice(0, 600)}` : "Stdout: empty",
              execResult?.stderr ? `Stderr: ${execResult.stderr.slice(0, 600)}` : "Stderr: empty",
            ],
            badges: ["argv", execResult ? `exit ${execResult.exitCode}` : "command/exec"],
          },
        ] : []}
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
