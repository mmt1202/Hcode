import { useEffect, useRef, useState } from "react";
import { Composer } from "../composer/Composer";
import type { AppServerRuntimeController } from "../../app-server/runtimeTypes";
import { DesktopTitleBar } from "./DesktopTitleBar";
import { Inspector } from "./Inspector";
import { StatusBar } from "./StatusBar";
import { TaskHeader } from "./TaskHeader";
import { ThreadList } from "./ThreadList";
import { isWorkspaceView, type WorkspaceView } from "./SideRail";
import { WorkspacePageSwitcher } from "../workspacePages/WorkspacePageSwitcher";
import { useHcodeLifecycle } from "../hcode/useHcodeLifecycle";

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
  const [isInspectorVisible, setIsInspectorVisible] = useState(false);
  const [isThreadListVisible, setIsThreadListVisible] = useState(true);
  const lastActiveTurnIdRef = useRef<string | null>(null);
  const lastApprovalNotificationIdRef = useRef<string | number | null>(null);
  const desktopRuntime = runtime.connection.desktopRuntime;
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
  const isConnected = runtime.connection.status === "connected";
  const isTaskView = view === "transcript";
  const { runLifecycle, runs: lifecycleRuns } = useHcodeLifecycle(runtime);

  function startNewTask() {
    setView("transcript");
    void runtime.startThread();
  }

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
      <DesktopTitleBar
        onNewThread={startNewTask}
        onOpenSettings={onOpenSettings}
        onOpenWorkspace={() => void openWorkspaceDirectory()}
        onSelectView={setView}
        onToggleInspector={() => setIsInspectorVisible((value) => !value)}
        onToggleThreads={() => setIsThreadListVisible((value) => !value)}
        platform={desktopRuntime?.platform}
      />
      <div className={`hcode-shell-body${isInspectorVisible ? "" : " inspector-hidden"}`}>
        <div className={`hcode-workspace${isTaskView && !thread?.items.length ? " new-session" : ""}`}>
          {isTaskView && thread?.items.length ? <TaskHeader
            cwd={activeWorkspaceRoot}
            inspectorVisible={isInspectorVisible}
            onArchive={() => void runThreadAction("归档", runtime.archiveSelectedThread)}
            onDelete={() => void runThreadAction("删除", runtime.deleteSelectedThread)}
            onFork={() => void runThreadAction("创建侧边任务", runtime.forkSelectedThread)}
            onOpenDiff={() => setView("approvals")}
            onOpenSearch={() => setView("search")}
            onRename={async (name) => { await runThreadAction("重命名", () => runtime.setSelectedThreadName(name)); }}
            onToggleInspector={() => setIsInspectorVisible((value) => !value)}
            title={workspaceTitle}
          /> : null}
          {isTaskView && threadActionStatus ? <div className="task-action-toast">{threadActionStatus}</div> : null}
          <div className="workspace-body">
            {isThreadListVisible ? <ThreadList activeView={view} onOpenSettings={onOpenSettings} onOpenWorkspace={onOpenWorkspace} onSelectView={setView} recentWorkspaces={recentWorkspaces} runtime={runtime} /> : null}
            <main aria-label="任务工作区" className="workspace-main">
              <WorkspacePageSwitcher lifecycleRuns={lifecycleRuns} onRunLifecycle={runLifecycle} runtime={runtime} view={view} />
            </main>
          </div>
          {isTaskView ? (
            <Composer
              disabled={!isConnected}
              modelLabel={modelLabel}
              onRunLifecycle={runLifecycle}
              onSend={runtime.sendMessage}
              runtime={runtime}
            />
          ) : null}
        </div>
        {isInspectorVisible ? <Inspector onClose={() => setIsInspectorVisible(false)} runtime={runtime} /> : null}
      </div>
      <StatusBar runtime={runtime} />
    </div>
  );
}
