import { useState } from "react";
import type { AppServerRuntimeController } from "../../app-server/runtimeTypes";
import type { HcodeDiagnosticsSummarizeResponse } from "../../generated/app-server/v2/HcodeDiagnosticsSummarizeResponse";
import { SettingsDataList } from "../settings/pages/SettingsDataList";

export function WebviewVideoPage({ runtime }: { runtime: AppServerRuntimeController }) {
  const skills = (runtime.skills?.data ?? [])
    .flatMap((entry) => entry.skills.map((skill) => ({ cwd: entry.cwd, skill })))
    .filter(({ skill }) => {
      const searchable = `${skill.name} ${skill.path} ${skill.description}`.toLowerCase();
      return searchable.includes("webview") || searchable.includes("video") || searchable.includes("performance");
    });
  const [logText, setLogText] = useState("");
  const [diagnostics, setDiagnostics] = useState<HcodeDiagnosticsSummarizeResponse | null>(null);
  const [status, setStatus] = useState<string | null>(null);

  async function summarizeLog() {
    if (!logText.trim()) {
      setStatus("请先粘贴真实 hilog / WebView / 视频日志");
      return;
    }

    setStatus("正在调用 hcodeDiagnostics/summarize...");
    try {
      const response = await runtime.summarizeDiagnostics({
        exitCode: null,
        stderr: "",
        stdout: logText,
        status: "failed",
        tool: "hilog",
      });
      setDiagnostics(response);
      setStatus(response.summary);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "日志诊断失败");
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
          <button type="button" className="workspace-action-button" onClick={() => void summarizeLog()}>
            诊断日志
          </button>
        </div>
      </header>

      {status ? <p className="integration-note">{status}</p> : null}

      <section className="settings-field-group">
        <header className="settings-card-header">
          <div>
            <h2>真实日志诊断</h2>
            <p>
              粘贴真实 hilog、WebView 或视频播放日志后调用 <code>hcodeDiagnostics/summarize</code>。
            </p>
          </div>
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
