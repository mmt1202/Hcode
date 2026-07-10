import { Archive, ChevronLeft, ChevronRight, FolderOpen, GitFork, Menu, Minimize2, PanelRight, RotateCw, Save, Search, Settings2, Square, Target, Terminal, Trash2, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Composer } from "../composer/Composer";
import type { AppServerRuntimeController } from "../../app-server/runtimeTypes";
import type { ThreadGoalStatus } from "../../generated/app-server/v2/ThreadGoalStatus";
import { EnvironmentCard } from "./EnvironmentCard";
import { HCodeBrandMark } from "./HCodeBrandMark";
import { Inspector } from "./Inspector";
import { SideRail } from "./SideRail";
import { StatusBar } from "./StatusBar";
import { ThreadList } from "./ThreadList";
import { WindowControls } from "./WindowControls";
import { isWorkspaceView, type WorkspaceView } from "./SideRail";
import { WorkspacePageSwitcher } from "../workspacePages/WorkspacePageSwitcher";
import { appServerModeLabel, desktopRuntimeSummary, rendererModeLabel, runtimeInstallHint } from "../hcode/desktopRuntimeLabels";
import {
  selectCacheHitPercent,
  selectContextLeftPercent,
} from "../threads/threadSelectors";

export function AppShell({
  initialView,
  onOpenWorkspace,
  onOpenSettings,
  recentWorkspaces,
  runtime,
}: {
  initialView?: string | null;
  onOpenWorkspace: (cwd: string | null, view?: string) => void;
  onOpenSettings: () => void;
  recentWorkspaces: string[];
  runtime: AppServerRuntimeController;
}) {
  const [view, setView] = useState<WorkspaceView>(isWorkspaceView(initialView) ? initialView : "transcript");
  const [threadActionStatus, setThreadActionStatus] = useState<string | null>(null);
  const [threadName, setThreadName] = useState("");
  const [goalObjective, setGoalObjective] = useState("");
  const [goalStatus, setGoalStatus] = useState<ThreadGoalStatus>("active");
  const [goalBudget, setGoalBudget] = useState("");
  const [shellCommand, setShellCommand] = useState("");
  const [isInspectorVisible, setIsInspectorVisible] = useState(true);
  const lastActiveTurnIdRef = useRef<string | null>(null);
  const lastApprovalNotificationIdRef = useRef<string | number | null>(null);
  const desktopRuntime = runtime.connection.desktopRuntime;
  const runtimeInstall = runtimeInstallHint(desktopRuntime);
  const modelLabel = runtime.config?.config.model
    ?? runtime.selectedThread?.modelProvider
    ?? runtime.config?.config.model_provider
    ?? "未配置 Provider";
  const thread = runtime.selectedThread;
  const workspaceTitle = thread?.title ?? "HCode 工作区";
  const activeWorkspaceRoot = thread?.cwd
    ?? runtime.connection.workspaceRoot
    ?? runtime.hcodeSettings?.toolchainWorkspaceRoot
    ?? null;
  const workspaceSubtitle = [
    activeWorkspaceRoot ?? "未选择工作区",
    modelLabel,
    runtime.connection.status === "connected"
      ? desktopRuntime
        ? desktopRuntimeSummary(desktopRuntime)
        : "真实 app-server 会话"
      : runtime.connection.url,
  ].filter(Boolean).join(" · ");
  const contextPercent = thread ? selectContextLeftPercent(thread) : null;
  const cachePercent = thread ? selectCacheHitPercent(thread) : null;
  const hasThread = Boolean(runtime.selectedThreadId);
  const hasActiveTurn = Boolean(thread?.activeTurnId);
  const isConnected = runtime.connection.status === "connected";
  const canStartThread = Boolean(activeWorkspaceRoot);

  useEffect(() => {
    setThreadName(thread?.title ?? "");
  }, [thread?.threadId, thread?.title]);

  useEffect(() => {
    setGoalObjective(runtime.selectedThreadGoal?.objective ?? "");
    setGoalStatus(runtime.selectedThreadGoal?.status ?? "active");
    setGoalBudget(runtime.selectedThreadGoal?.tokenBudget ? String(runtime.selectedThreadGoal.tokenBudget) : "");
  }, [runtime.selectedThreadGoal]);

  useEffect(() => {
    if (isWorkspaceView(initialView)) {
      setView(initialView);
    }
  }, [initialView]);

  async function runThreadAction(label: string, action: () => Promise<unknown>) {
    setThreadActionStatus(`${label}...`);
    try {
      await action();
      setThreadActionStatus(`${label} 完成`);
    } catch (error) {
      setThreadActionStatus(error instanceof Error ? error.message : `${label} 失败`);
    }
  }

  async function saveThreadName() {
    await runThreadAction("重命名", () => runtime.setSelectedThreadName(threadName));
  }

  async function saveThreadGoal() {
    await runThreadAction("目标", () => runtime.setSelectedThreadGoal({
      objective: goalObjective.trim() || null,
      status: goalStatus,
      tokenBudget: goalBudget.trim() ? Number(goalBudget) : null,
    }));
  }

  async function runShellCommand() {
    await runThreadAction("Shell", () => runtime.runSelectedThreadShellCommand(shellCommand));
    setShellCommand("");
  }

  async function openWorkspaceDirectory() {
    const workspacePath = await window.hcodeDesktop?.selectWorkspaceDirectory?.();
    if (!workspacePath) {
      return;
    }

    onOpenWorkspace(workspacePath, "projects");
  }

  useEffect(() => {
    const activeTurnId = thread?.activeTurnId;
    if (!thread) {
      lastActiveTurnIdRef.current = null;
      return;
    }

    if (activeTurnId) {
      lastActiveTurnIdRef.current = activeTurnId;
      return;
    }

    const completedTurnId = lastActiveTurnIdRef.current;
    if (!completedTurnId || thread.status === "active") {
      return;
    }

    lastActiveTurnIdRef.current = null;

    const lastAgentMessage = [...thread.items].reverse().find((item) => item.type === "agentMessage");
    void window.hcodeDesktop?.notify?.({
      body: lastAgentMessage?.type === "agentMessage" ? lastAgentMessage.text.slice(0, 180) : thread.cwd,
      title: `${thread.title} 已完成`,
    });
  }, [thread?.activeTurnId, thread?.status, thread?.items.length, thread?.threadId]);

  useEffect(() => {
    if (runtime.pendingApprovals.length === 0) {
      return;
    }

    const approval = runtime.pendingApprovals[runtime.pendingApprovals.length - 1];
    if (lastApprovalNotificationIdRef.current === approval.id) {
      return;
    }

    lastApprovalNotificationIdRef.current = approval.id;
    void window.hcodeDesktop?.notify?.({
      body: approval.description,
      title: `HCode 待审批：${approval.title}`,
    });
  }, [runtime.pendingApprovals.length]);

  return (
    <div className="hcode-shell">
      <header className="app-titlebar">
        <div className="titlebar-menu">
          <WindowControls />
          <Menu size={15} />
          <ChevronLeft size={15} />
          <ChevronRight size={15} />
          <span>文件</span>
          <span>编辑</span>
          <span>视图</span>
        </div>
        <div className="app-title">
          <HCodeBrandMark className="app-title-mark" decorative />
          HCode
        </div>
        <div className="titlebar-status">
          <span>
            {runtime.connection.status === "connected"
              ? desktopRuntime
                ? `${rendererModeLabel(desktopRuntime)} · ${appServerModeLabel(desktopRuntime)}`
                : "真实 app-server"
              : runtime.connection.status}
          </span>
          <strong>{modelLabel}</strong>
        </div>
      </header>
      <div className={`hcode-shell-body${isInspectorVisible ? "" : " inspector-hidden"}`}>
        <SideRail
          activeView={view}
          canStartThread={canStartThread}
          onOpenSettings={onOpenSettings}
          onSelectView={setView}
          onStartThread={() => void runtime.startThread()}
        />
        <div className="hcode-workspace">
          <header className="workspace-header">
            <div className="workspace-title-block">
              <h1>{workspaceTitle}</h1>
              <p>{workspaceSubtitle || "未返回工作区信息"}</p>
              {!activeWorkspaceRoot ? <p className="workspace-action-status">未选择工作区</p> : null}
              {runtimeInstall ? (
                <p className="workspace-action-status">
                  当前桌面 runtime 未完整安装，目标目录 {runtimeInstall.platformDir} 缺少 CLI。
                  预期路径 {runtimeInstall.expectedRuntimePath}，对应打包命令 {runtimeInstall.command}
                </p>
              ) : null}
              {threadActionStatus ? <p className="workspace-action-status">{threadActionStatus}</p> : null}
            </div>
            <div className="workspace-toolbar">
              <EnvironmentCard runtime={runtime} />
              <button
                type="button"
                aria-label="打开工作区目录"
                onClick={() => void openWorkspaceDirectory()}
              >
                <FolderOpen size={16} />
              </button>
              <button
                type="button"
                aria-label="Fork 当前线程"
                disabled={!hasThread}
                onClick={() => void runThreadAction("Fork", runtime.forkSelectedThread)}
              >
                <GitFork size={16} />
              </button>
              <button
                type="button"
                aria-label="Resume 当前线程"
                disabled={!hasThread}
                onClick={() => void runThreadAction("Resume", runtime.resumeSelectedThread)}
              >
                <RotateCw size={16} />
              </button>
              <button
                type="button"
                aria-label="Interrupt 当前 turn"
                disabled={!hasActiveTurn}
                onClick={() => void runThreadAction("Interrupt", runtime.interruptSelectedTurn)}
              >
                <Square size={16} />
              </button>
              <button
                type="button"
                aria-label="Archive 当前线程"
                disabled={!hasThread}
                onClick={() => void runThreadAction("Archive", runtime.archiveSelectedThread)}
              >
                <Archive size={16} />
              </button>
              <button
                type="button"
                aria-label="Delete 当前线程"
                disabled={!hasThread}
                onClick={() => void runThreadAction("Delete", runtime.deleteSelectedThread)}
              >
                <Trash2 size={16} />
              </button>
              <button
                type="button"
                aria-label="打开全局搜索"
                aria-pressed={view === "search"}
                onClick={() => setView("search")}
              >
                <Search size={16} />
              </button>
              <button
                type="button"
                aria-label="打开设置"
                onClick={onOpenSettings}
              >
                <Settings2 size={16} />
              </button>
              <button
                type="button"
                aria-label="显示或隐藏右侧上下文"
                aria-pressed={isInspectorVisible}
                onClick={() => setIsInspectorVisible((previous) => !previous)}
              >
                <PanelRight size={16} />
              </button>
              <button
                type="button"
                aria-label="刷新运行状态"
                disabled={!isConnected}
                onClick={() => void runThreadAction("刷新运行状态", async () => {
                  await Promise.all([runtime.refreshCapabilityState(), runtime.refreshAccountState()]);
                })}
              >
                <RotateCw size={16} />
              </button>
            </div>
            <div className="workspace-command-strip" aria-label="当前线程操作">
              <label className="workspace-mini-field">
                <span>Thread</span>
                <input
                  disabled={!hasThread}
                  value={threadName}
                  onChange={(event) => setThreadName(event.target.value)}
                />
              </label>
              <button
                type="button"
                aria-label="保存线程名称"
                disabled={!hasThread}
                onClick={() => void saveThreadName()}
              >
                <Save size={15} />
              </button>
              <label className="workspace-mini-field workspace-goal-field">
                <span>Goal</span>
                <input
                  disabled={!hasThread}
                  value={goalObjective}
                  onChange={(event) => setGoalObjective(event.target.value)}
                />
              </label>
              <select
                aria-label="Goal status"
                disabled={!hasThread}
                value={goalStatus}
                onChange={(event) => setGoalStatus(event.target.value as ThreadGoalStatus)}
              >
                <option value="active">active</option>
                <option value="paused">paused</option>
                <option value="blocked">blocked</option>
                <option value="usageLimited">usage limited</option>
                <option value="budgetLimited">budget limited</option>
                <option value="complete">complete</option>
              </select>
              <label className="workspace-mini-field workspace-budget-field">
                <span>Budget</span>
                <input
                  disabled={!hasThread}
                  inputMode="numeric"
                  value={goalBudget}
                  onChange={(event) => setGoalBudget(event.target.value.replace(/[^\d]/g, ""))}
                />
              </label>
              <button
                type="button"
                aria-label="保存线程目标"
                disabled={!hasThread}
                onClick={() => void saveThreadGoal()}
              >
                <Target size={15} />
              </button>
              <button
                type="button"
                aria-label="清除线程目标"
                disabled={!hasThread || !runtime.selectedThreadGoal}
                onClick={() => void runThreadAction("Clear goal", runtime.clearSelectedThreadGoal)}
              >
                <X size={15} />
              </button>
              <button
                type="button"
                aria-label="压缩当前线程上下文"
                disabled={!hasThread}
                onClick={() => void runThreadAction("Compact", runtime.compactSelectedThread)}
              >
                <Minimize2 size={15} />
              </button>
              <label className="workspace-mini-field workspace-shell-field">
                <span>Shell</span>
                <input
                  disabled={!hasThread}
                  value={shellCommand}
                  onChange={(event) => setShellCommand(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") {
                      event.preventDefault();
                      void runShellCommand();
                    }
                  }}
                />
              </label>
              <button
                type="button"
                aria-label="发送线程 shell command"
                disabled={!hasThread || !shellCommand.trim()}
                onClick={() => void runShellCommand()}
              >
                <Terminal size={15} />
              </button>
            </div>
          </header>
          <div className="workspace-body">
            <ThreadList onOpenWorkspace={onOpenWorkspace} recentWorkspaces={recentWorkspaces} runtime={runtime} />
            <main aria-label="任务对话" className="workspace-main">
              <WorkspacePageSwitcher runtime={runtime} view={view} />
            </main>
          </div>
          <Composer
            cachePercent={cachePercent}
            contextPercent={contextPercent}
            costUsd={thread && thread.usage.totalCostUsd > 0 ? thread.usage.totalCostUsd : null}
            disabled={!isConnected}
            modelLabel={modelLabel}
            onSend={runtime.sendMessage}
            runtime={runtime}
          />
        </div>
        {isInspectorVisible ? <Inspector runtime={runtime} /> : null}
      </div>
      <StatusBar runtime={runtime} />
    </div>
  );
}
