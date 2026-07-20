import { useState } from "react";
import type { AppServerRuntimeController } from "../../app-server/runtimeTypes";
import type { HcodeDiagnosticsSummarizeResponse } from "../../generated/app-server/v2/HcodeDiagnosticsSummarizeResponse";
import { SettingsDataList } from "../settings/pages/SettingsDataList";

export function WebviewVideoPage({ runtime }: { runtime: AppServerRuntimeController }) {
  const workspaceRoot = runtime.selectedThread?.cwd ?? runtime.connection.workspaceRoot ?? runtime.hcodeSettings?.toolchainWorkspaceRoot ?? "";
  const skills = (runtime.skills?.data ?? [])
    .flatMap((entry) => entry.skills.map((skill) => ({ cwd: entry.cwd, skill })))
    .filter(({ skill }) => {
      const searchable = `${skill.name} ${skill.path} ${skill.description}`.toLowerCase();
      return searchable.includes("webview") || searchable.includes("video") || searchable.includes("performance");
    });
  const [logText, setLogText] = useState("");
  const [diagnostics, setDiagnostics] = useState<HcodeDiagnosticsSummarizeResponse | null>(null);
  const [status, setStatus] = useState<string | null>(null);

  async function diagnoseText(stdout: string, stderr: string, exitCode: number | null) {
    const response = await runtime.summarizeDiagnostics({
      exitCode,
      stderr,
      stdout,
      status: exitCode === 0 ? "succeeded" : "failed",
      tool: "hilog",
    });
    setDiagnostics(response);
    setStatus(response.summary);
  }

  async function summarizeLog() {
    if (!logText.trim()) {
      setStatus("请先粘贴真实 hilog / WebView / 视频日志");
      return;
    }

    setStatus("正在调用 hcodeDiagnostics/summarize...");
    try {
      await diagnoseText(logText, "", null);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "日志诊断失败");
    }
  }

  async function captureDeviceLog() {
    if (!workspaceRoot) {
      setStatus("请先选择真实工作区");
      return;
    }
    setStatus("正在通过 hdc/hilog 读取设备日志…");
    try {
      const command = await runtime.buildHcodeToolCommand({
        action: { hilogRead: { lines: 500 } },
        workspaceRoot,
      });
      const result = await runtime.executeCommand({
        command: [command.program, ...command.args],
        cwd: command.workingDir,
        outputBytesCap: 80_000,
        timeoutMs: 45_000,
      });
      const captured = [result.stdout, result.stderr].filter(Boolean).join("\n");
      setLogText(captured);
      await diagnoseText(result.stdout, result.stderr, result.exitCode);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "读取设备日志失败");
    }
  }

  async function startExpertTask() {
    if (!diagnostics || !workspaceRoot) return;
    setStatus("正在启动 WebView / 视频专项修复任务…");
    try {
      await runtime.sendMessage([
        "$hcode-webview-debug $hcode-video-performance",
        "根据下面的真实 hilog 诊断当前 HarmonyOS 工程中的 WebView 与视频问题。",
        `工作区：${workspaceRoot}`,
        `诊断：${JSON.stringify(diagnostics.diagnostics.slice(0, 40))}`,
        "读取相关 ArkTS/ArkUI、Web 资源、网络配置和播放器实现，区分 JS 注入、生命周期、证书/权限、解码、渲染和卡顿根因。",
        "所有修改通过 Codex patch approval；修改后使用真实构建和 hilog 复验，并报告证据与剩余风险。",
      ].join("\n"));
      setStatus("专项任务已启动，请返回任务视图查看过程和审批");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "无法启动专项修复任务");
    }
  }

  return (
    <div className="workspace-page webview-video-page">
      <header className="workspace-page-header">
        <div>
          <h2>视频与 WebView</h2>
          <p>视频性能、WebView 注入、生命周期、权限、网络证书和 hilog 诊断入口，优先展示真实 Skill 与工具状态。</p>
        </div>
        <div className="workspace-page-actions">
          <span className="settings-state-pill">{skills.length} 个相关 Skill</span>
          <button type="button" className="workspace-action-button" disabled={!workspaceRoot} onClick={() => void captureDeviceLog()}>
            读取设备日志并诊断
          </button>
          <button type="button" className="workspace-action-button primary" disabled={!diagnostics || !workspaceRoot} onClick={() => void startExpertTask()}>
            启动专项修复
          </button>
        </div>
      </header>

      {status ? <p className="integration-note">{status}</p> : null}

      <section className="settings-field-group">
        <header className="settings-card-header">
          <div>
            <h2>真实日志诊断</h2>
            <p>
              可直接读取真实设备 hilog，也可粘贴已有 WebView 或视频播放日志后诊断。
            </p>
          </div>
          <button type="button" disabled={!logText.trim()} onClick={() => void summarizeLog()}>诊断当前输入</button>
        </header>
        <div className="settings-inline-form single">
          <label>
            <span>Log input</span>
            <textarea
              value={logText}
              placeholder="粘贴真实 hilog / video / webview 日志"
              onChange={(event) => setLogText(event.target.value)}
            />
          </label>
        </div>
      </section>

      <SettingsDataList
        title="Related skills"
        emptyLabel={runtime.errors["skills/list"] ?? "app-server 当前没有返回 WebView / Video 相关 skill。"}
        items={skills.map(({ cwd, skill }) => ({
          id: `${cwd}:${skill.path}`,
          label: skill.interface?.displayName ?? skill.name,
          meta: skill.interface?.shortDescription ?? skill.description,
          status: skill.enabled ? "enabled" : "disabled",
          badges: [skill.scope, "skill"],
        }))}
      />

      <SettingsDataList
        title="Diagnostics result"
        emptyLabel="尚未执行真实日志诊断。"
        items={(diagnostics?.diagnostics ?? []).map((diagnostic, index) => ({
          id: `${diagnostic.tool}:${diagnostic.location ?? index}`,
          label: diagnostic.message,
          meta: diagnostic.location ?? diagnostic.kind,
          status: diagnostic.severity,
          badges: [diagnostic.tool, diagnostic.kind],
        }))}
      />

      <SettingsDataList
        title="诊断能力来源"
        emptyLabel="当前没有诊断能力来源。"
        items={[
          {
            id: "video-performance",
            label: "视频播放性能",
            meta: "通过真实 hilog / 视频日志调用 hcodeDiagnostics/summarize 汇总解码、渲染和卡顿线索。",
            status: diagnostics ? "diagnosed" : "ready",
          },
          {
            id: "webview-debug",
            label: "WebView 调试",
            meta: "通过真实 WebView 日志汇总 JS 注入、生命周期、权限、网络和证书线索。",
            status: diagnostics ? "diagnosed" : "ready",
          },
          {
            id: "browser-control",
            label: "浏览器 / 电脑操控",
            meta: "调试动作走现有 HCode approval / command 路径，不在页面内直接执行未审批动作。",
            status: runtime.connection.status,
          },
        ]}
      />
    </div>
  );
}
