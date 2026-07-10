import type { AppServerRuntimeController } from "../../app-server/runtimeTypes";
import { useState } from "react";
import type { GitDiffToRemoteResponse } from "../../generated/app-server/GitDiffToRemoteResponse";
import { SettingsDataList } from "../settings/pages/SettingsDataList";

function sourceLabel(source: unknown) {
  if (typeof source === "string") {
    return source;
  }

  if (source && typeof source === "object") {
    if ("custom" in source && typeof source.custom === "string") {
      return source.custom;
    }
    if ("subAgent" in source) {
      return "subAgent";
    }
  }

  return "unknown";
}

export function ProjectsPage({ runtime }: { runtime: AppServerRuntimeController }) {
  const threads = runtime.threadList?.data ?? [];
  const workspaceRoot = runtime.selectedThread?.cwd
    ?? runtime.connection.workspaceRoot
    ?? runtime.hcodeSettings?.toolchainWorkspaceRoot
    ?? "";
  const tools = runtime.hcodeSettings?.toolchainReports ?? [];
  const [status, setStatus] = useState<string | null>(null);
  const [gitDiff, setGitDiff] = useState<GitDiffToRemoteResponse | null>(runtime.gitDiffToRemote);

  async function refreshProjectState() {
    setStatus("正在刷新工作区能力状态...");
    try {
      await runtime.refreshCapabilityState();
      setStatus("工作区能力状态已刷新");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "刷新工作区状态失败");
    }
  }

  async function readGitDiff() {
    const cwd = runtime.selectedThread?.cwd
      ?? runtime.connection.workspaceRoot
      ?? runtime.hcodeSettings?.toolchainWorkspaceRoot;
    if (!cwd) {
      setStatus("缺少真实工作区路径");
      return;
    }

    setStatus("正在读取 Git diff...");
    try {
      const response = await runtime.readGitDiffToRemote({ cwd });
      setGitDiff(response);
      setStatus(`${response.diff.split("\n").length} diff lines`);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Git diff 读取失败");
    }
  }

  async function selectThread(threadId: string) {
    setStatus("正在打开真实线程...");
    try {
      await runtime.selectThread(threadId);
      setStatus("线程已打开");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "打开线程失败");
    }
  }

  return (
    <div className="workspace-page projects-page">
      <header className="workspace-page-header">
        <div>
          <h2>项目与工作区</h2>
          <p>以真实线程、当前工作目录和 HCode 工具链检测结果组织项目视图。</p>
        </div>
        <div className="workspace-page-actions">
          <span className="settings-state-pill">{workspaceRoot || "未选择工作区"}</span>
          <button type="button" className="workspace-action-button" onClick={() => void refreshProjectState()}>
            刷新能力
          </button>
          <button type="button" className="workspace-action-button" disabled={!workspaceRoot} onClick={() => void readGitDiff()}>
            Git diff
          </button>
          <button type="button" className="workspace-action-button" disabled={!workspaceRoot} onClick={() => void runtime.startThread()}>
            新会话
          </button>
        </div>
      </header>

      {status ? <p className="integration-note">{status}</p> : null}

      <section className="workspace-metric-grid">
        <div>
          <span>Threads</span>
          <strong>{threads.length}</strong>
        </div>
        <div>
          <span>Providers</span>
          <strong>{runtime.hcodeSettings?.providerCount ?? runtime.providerConfig?.providerCount ?? 0}</strong>
        </div>
        <div>
          <span>Tools</span>
          <strong>{tools.filter((tool) => tool.status === "available").length}/{tools.length}</strong>
        </div>
        <div>
          <span>Docs</span>
          <strong>{runtime.docsSummary?.documentCount ?? 0}</strong>
        </div>
        <div>
          <span>Diff lines</span>
          <strong>{gitDiff ? gitDiff.diff.split("\n").length : 0}</strong>
        </div>
      </section>

      <section className="settings-field-group">
        <header className="settings-card-header">
          <div>
            <h2>Thread launcher</h2>
            <p>直接打开 app-server 返回的真实线程，保持 HCode 的线程工作流。</p>
          </div>
        </header>
        <div className="project-thread-actions">
          {threads.slice(0, 12).map((thread) => (
            <button
              key={`open:${thread.id}`}
              type="button"
              aria-pressed={runtime.selectedThreadId === thread.id}
              onClick={() => void selectThread(thread.id)}
            >
              <strong>{thread.name ?? thread.preview ?? "未命名线程"}</strong>
              <span>{thread.cwd}</span>
              <small>{thread.status.type} · {thread.modelProvider} · {sourceLabel(thread.source)}</small>
            </button>
          ))}
        </div>
      </section>

      <SettingsDataList
        title="Recent project threads"
        emptyLabel="app-server 当前没有返回项目线程。"
        items={threads.map((thread) => ({
          id: thread.id,
          label: thread.name ?? thread.preview ?? "未命名线程",
          meta: thread.cwd,
          status: thread.status.type,
          details: [
            `preview: ${thread.preview || "--"}`,
            `source: ${sourceLabel(thread.source)}`,
            `threadSource: ${thread.threadSource ?? "--"}`,
            `branch: ${thread.gitInfo?.branch ?? "--"}`,
            `sha: ${thread.gitInfo?.sha ?? "--"}`,
          ],
          badges: [thread.modelProvider, thread.cliVersion, "thread"],
        }))}
      />

      <SettingsDataList
        title="Git diff to remote"
        emptyLabel={runtime.errors.gitDiffToRemote ?? "尚未读取 Git diff。"}
        items={gitDiff ? [
          {
            id: gitDiff.sha,
            label: gitDiff.sha,
            meta: `${gitDiff.diff.split("\n").length} diff lines from real gitDiffToRemote`,
            status: "gitDiffToRemote",
            details: [gitDiff.diff.slice(0, 1200) || "diff: empty"],
            badges: ["git", "remote"],
          },
        ] : []}
      />

      <SettingsDataList
        title="Harmony toolchain"
        emptyLabel={runtime.errors["hcodeSettings/read"] ?? "app-server 当前没有返回 HCode 工具链检测。"}
        items={tools.map((tool) => ({
          id: tool.tool,
          label: tool.tool,
          meta: (tool.detected?.resolvedPath ?? tool.candidateCommands.join(", ")) || "no candidate",
          status: tool.status,
          badges: ["toolchain"],
        }))}
      />
    </div>
  );
}
