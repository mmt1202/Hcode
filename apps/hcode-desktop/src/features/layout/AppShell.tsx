import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Composer } from "../composer/Composer";
import { InteractionDock } from "../composer/InteractionDock";
import { TaskPlanDock } from "../composer/TaskPlanDock";
import type { AppServerRuntimeController } from "../../app-server/runtimeTypes";
import { DesktopTitleBar } from "./DesktopTitleBar";
import { Inspector, type InspectorTarget } from "./Inspector";
import { StatusBar } from "./StatusBar";
import { TaskHeader } from "./TaskHeader";
import { ThreadList } from "./ThreadList";
import { isWorkspaceView, type WorkspaceView } from "./SideRail";
import { WorkspacePageSwitcher } from "../workspacePages/WorkspacePageSwitcher";
import { useHcodeLifecycle } from "../hcode/useHcodeLifecycle";
import { useDesktopAutomations } from "../scheduled/useDesktopAutomations";
import { CommandPalette, type CommandPaletteAction } from "./CommandPalette";
import { createShellViewModel } from "../shell/shellViewModel";
import { ShellFrame } from "../shell/ShellFrame";
import {
  desktopSettingsDefaults,
  matchesShortcut,
  readDesktopSettings,
  type DesktopUserSettings,
} from "../settings/desktopSettings";

function isPathSeparator(code: number) {
  return code === 47 || code === 92;
}

function stripLeadingSeparators(value: string) {
  let index = 0;
  while (index < value.length && isPathSeparator(value.charCodeAt(index))) index += 1;
  return value.slice(index);
}

function stripTrailingSeparators(value: string) {
  let index = value.length;
  while (index > 0 && isPathSeparator(value.charCodeAt(index - 1))) index -= 1;
  return value.slice(0, index);
}

function normalizePathSeparators(value: string, separator: string) {
  return [...value].map((character) => isPathSeparator(character.charCodeAt(0)) ? separator : character).join("");
}

function isAbsolutePath(value: string) {
  if (!value) return false;
  if (isPathSeparator(value.charCodeAt(0))) return true;
  return value.length >= 3
    && /[A-Za-z]/.test(value[0] ?? "")
    && value[1] === ":"
    && isPathSeparator(value.charCodeAt(2));
}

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
  const [navigation, setNavigation] = useState<{ entries: WorkspaceView[]; index: number }>(() => ({
    entries: [isWorkspaceView(initialView) ? initialView : isWorkspaceView(localStorage.getItem("hcode:shell:view")) ? localStorage.getItem("hcode:shell:view") as WorkspaceView : "transcript"],
    index: 0,
  }));
  const view = navigation.entries[navigation.index] ?? "transcript";
  const [threadActionStatus, setThreadActionStatus] = useState<string | null>(null);
  const [isInspectorVisible, setIsInspectorVisible] = useState(() => localStorage.getItem("hcode:shell:inspector") === "true");
  const [inspectorTarget, setInspectorTarget] = useState<InspectorTarget>(() => {
    try {
      const saved = localStorage.getItem("hcode:shell:inspector-target");
      return saved ? JSON.parse(saved) as InspectorTarget : { kind: "workspace" };
    } catch {
      return { kind: "workspace" };
    }
  });
  const [isThreadListVisible, setIsThreadListVisible] = useState(() => localStorage.getItem("hcode:shell:sidebar") !== "false");
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
  const [desktopSettings, setDesktopSettings] = useState<DesktopUserSettings>(desktopSettingsDefaults);
  const lastActiveTurnIdRef = useRef<string | null>(null);
  const lastApprovalNotificationIdRef = useRef<string | number | null>(null);
  const desktopRuntime = runtime.connection.desktopRuntime;
  const shell = useMemo(() => createShellViewModel(runtime), [runtime]);
  const thread = runtime.selectedThread;
  const isTaskView = view === "transcript";
  const { runLifecycle, runs: lifecycleRuns } = useHcodeLifecycle(runtime);
  const automations = useDesktopAutomations(runtime);
  const selectView = useCallback((nextView: WorkspaceView) => {
    setNavigation((current) => {
      if (current.entries[current.index] === nextView) return current;
      const entries = [...current.entries.slice(0, current.index + 1), nextView];
      return { entries, index: entries.length - 1 };
    });
  }, []);

  useEffect(() => { localStorage.setItem("hcode:shell:view", view); }, [view]);
  useEffect(() => { localStorage.setItem("hcode:shell:inspector", String(isInspectorVisible)); }, [isInspectorVisible]);
  useEffect(() => { localStorage.setItem("hcode:shell:inspector-target", JSON.stringify(inspectorTarget)); }, [inspectorTarget]);
  useEffect(() => { localStorage.setItem("hcode:shell:sidebar", String(isThreadListVisible)); }, [isThreadListVisible]);
  useEffect(() => {
    let disposed = false;
    void readDesktopSettings().then((settings) => {
      if (!disposed) setDesktopSettings(settings);
    });
    const unsubscribe = window.hcodeDesktop?.onDesktopSettingsChanged?.((settings) => setDesktopSettings(settings)) ?? (() => undefined);
    return () => {
      disposed = true;
      unsubscribe();
    };
  }, []);

  const navigateBack = useCallback(() => {
    setNavigation((current) => current.index > 0 ? { ...current, index: current.index - 1 } : current);
  }, []);

  const navigateForward = useCallback(() => {
    setNavigation((current) => current.index < current.entries.length - 1 ? { ...current, index: current.index + 1 } : current);
  }, []);

  function startNewTask() {
    selectView("transcript");
    void runtime.startThread();
  }

  useEffect(() => {
    if (isWorkspaceView(initialView)) {
      selectView(initialView);
    }
  }, [initialView, selectView]);

  useEffect(() => {
    const handleShortcut = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const isEditing = target?.matches("input, textarea, select, [contenteditable='true']") ?? false;
      if (!event.ctrlKey && !event.metaKey && !event.altKey) {
        if (event.key === "/" && !isEditing) {
          event.preventDefault();
          window.dispatchEvent(new Event("hcode:focus-composer"));
          return;
        }
        if (event.key === "Escape" && isInspectorVisible) setIsInspectorVisible(false);
        return;
      }

      const bindings = desktopSettings.keyboard.bindings;
      const configuredCommand = Object.entries(bindings).find(([, shortcut]) => matchesShortcut(event, shortcut))?.[0];
      if (configuredCommand) {
        event.preventDefault();
        if (configuredCommand === "commandPalette") setCommandPaletteOpen(true);
        else if (configuredCommand === "newThread") startNewTask();
        else if (configuredCommand === "openSettings") onOpenSettings();
        else if (configuredCommand === "refreshRuntime") runtime.refresh();
        else if (configuredCommand === "viewTranscript") selectView("transcript");
        else if (configuredCommand === "viewFiles") selectView("files");
        else if (configuredCommand === "viewDocs") selectView("docs");
        else if (configuredCommand === "viewInbox") selectView("inbox");
        return;
      }

      const key = event.key.toLowerCase();
      if ((event.ctrlKey || event.metaKey) && key === "o") {
        event.preventDefault();
        void openWorkspaceDirectory();
      } else if ((event.ctrlKey || event.metaKey) && key === "2") {
        event.preventDefault();
        selectView("search");
      } else if ((event.ctrlKey || event.metaKey) && key === "b") {
        event.preventDefault();
        setIsThreadListVisible((value) => !value);
      } else if ((event.ctrlKey || event.metaKey) && key === "i" && event.shiftKey) {
        event.preventDefault();
        setIsInspectorVisible((value) => !value);
      } else if (key === "arrowleft" && event.altKey) {
        event.preventDefault();
        navigateBack();
      } else if (key === "arrowright" && event.altKey) {
        event.preventDefault();
        navigateForward();
      }
    };

    window.addEventListener("keydown", handleShortcut);
    return () => window.removeEventListener("keydown", handleShortcut);
  }, [desktopSettings.keyboard.bindings, isInspectorVisible, navigateBack, navigateForward, onOpenSettings, runtime, selectView]);

  useEffect(() => {
    const open = () => setCommandPaletteOpen(true);
    const openSettings = () => onOpenSettings();
    const navigate = (event: Event) => {
      const next = (event as CustomEvent).detail;
      if (isWorkspaceView(next)) selectView(next);
    };
    const openReference = (event: Event) => {
      const detail = (event as CustomEvent<{ path: string; line?: number }>).detail;
      if (!detail?.path) return;
      const root = runtime.selectedThread?.cwd ?? runtime.connection.workspaceRoot;
      const separator = root?.includes("\\") ? "\\" : "/";
      const path = !isAbsolutePath(detail.path) && root
        ? `${stripTrailingSeparators(root)}${separator}${normalizePathSeparators(stripLeadingSeparators(detail.path), separator)}`
        : detail.path;
      setInspectorTarget({ kind: "file", path, line: detail.line });
      setIsInspectorVisible(true);
    };
    window.addEventListener("hcode:commandPalette", open);
    window.addEventListener("hcode:openSettings", openSettings);
    window.addEventListener("hcode:navigate", navigate);
    window.addEventListener("hcode:openReference", openReference);
    return () => {
      window.removeEventListener("hcode:commandPalette", open);
      window.removeEventListener("hcode:openSettings", openSettings);
      window.removeEventListener("hcode:navigate", navigate);
      window.removeEventListener("hcode:openReference", openReference);
    };
  }, [onOpenSettings, runtime.connection.workspaceRoot, runtime.selectedThread?.cwd, selectView]);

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

    onOpenWorkspace(workspacePath, "transcript");
  }

  const commandActions = useMemo<CommandPaletteAction[]>(() => [
    { id: "task.new", label: "新建任务", description: "在当前工作区创建 Codex 任务", shortcut: desktopSettings.keyboard.bindings.newThread, run: startNewTask },
    { id: "workspace.open", label: "打开工作区", description: "选择本地项目目录", shortcut: "Ctrl+O", run: () => void openWorkspaceDirectory() },
    { id: "settings.open", label: "打开设置", description: "模型、权限、集成与 HCode 设置", shortcut: desktopSettings.keyboard.bindings.openSettings, run: onOpenSettings },
    { id: "view.tasks", label: "显示任务", description: "返回当前任务对话", shortcut: desktopSettings.keyboard.bindings.viewTranscript, run: () => selectView("transcript") },
    { id: "view.search", label: "全局搜索", description: "搜索任务、文件、Skills、MCP 和文档", shortcut: "Ctrl+2", run: () => selectView("search") },
    { id: "view.files", label: "文件浏览器", description: "浏览当前工作区文件", shortcut: desktopSettings.keyboard.bindings.viewFiles, run: () => selectView("files") },
    { id: "view.docs", label: "OpenHarmony 文档", description: "搜索本地文档索引", shortcut: desktopSettings.keyboard.bindings.viewDocs, run: () => selectView("docs") },
    { id: "view.scheduled", label: "已安排任务与可靠性", description: "管理自动化并查看恢复、事件和通知积压", run: () => selectView("scheduled") },
    { id: "view.plugins", label: "插件", description: "管理 Plugins、MCP 与 Skills", run: () => selectView("extensions") },
    { id: "view.approvals", label: "审批与变更", description: "查看待审批命令、文件变更和任务 diff", run: () => selectView("approvals") },
    { id: "view.inbox", label: "通知收件箱", description: "查看审批、Runtime 错误和自动化事件", shortcut: desktopSettings.keyboard.bindings.viewInbox, keywords: ["notification", "inbox", "审批"], run: () => selectView("inbox") },
    { id: "view.memory", label: "Memory 管理中心", description: "显式保存、搜索、归档、安全导入导出 Memory", keywords: ["memory", "记忆", "知识"], run: () => selectView("memory") },
    { id: "view.agents", label: "Agent 编排中心", description: "查看任务、子 Agent、角色、状态和历史审计", keywords: ["agent", "智能体", "subagent"], run: () => selectView("agents") },
    { id: "view.collaboration", label: "协作中心", description: "管理 Team、RBAC、远程任务、共享审批和审计", keywords: ["team", "rbac", "协作"], run: () => selectView("collaboration") },
    { id: "view.pullRequests", label: "拉取请求", description: "查看 GitHub PR、CI checks 并 checkout", keywords: ["github", "gh", "pr"], run: () => selectView("pullRequests") },
    { id: "view.projects", label: "项目", description: "按本地文件夹查看工作区和任务", run: () => selectView("projects") },
    { id: "view.analysis", label: "HarmonyOS：工程分析", description: "识别模块、页面、组件、资源和工程风险", keywords: ["hcode", "鸿蒙"], run: () => selectView("analysis") },
    { id: "view.diagnostics", label: "HarmonyOS：诊断中心", description: "执行 Hvigor、桌面恢复和 Runtime 完整性诊断", keywords: ["hcode", "鸿蒙", "recovery", "runtime"], run: () => selectView("diagnostics") },
    { id: "view.migration", label: "跨端迁移", description: "生成迁移骨架并通过 Build Feedback 形成修复闭环", run: () => selectView("migration") },
    { id: "view.appgallery", label: "HarmonyOS：AppGallery 上架", description: "执行真实工程发布审计", keywords: ["hcode", "鸿蒙"], run: () => selectView("appgallery") },
    { id: "view.webview", label: "HarmonyOS：WebView 与视频", description: "读取 hilog 并诊断 WebView、视频性能问题", keywords: ["hcode", "鸿蒙"], run: () => selectView("webviewVideo") },
    { id: "view.bots", label: "Bot 网关", description: "管理 QQ、微信、飞书远程任务网关", run: () => selectView("bots") },
    { id: "view.usage", label: "用量与上下文", description: "查看任务 token、缓存、额度和限流", run: () => selectView("usage") },
    { id: "panel.tasks", label: "切换任务列表", description: "显示或隐藏左侧项目与任务", shortcut: "Ctrl+B", run: () => setIsThreadListVisible((value) => !value) },
    { id: "panel.inspector", label: "切换上下文面板", description: "显示或隐藏变更、文件与 Harmony 信息", shortcut: "Ctrl+Shift+I", run: () => setIsInspectorVisible((value) => !value) },
    { id: "harmony.analyze", label: "HarmonyOS：分析工程", description: "识别模块、页面、资源和风险", keywords: ["hcode", "鸿蒙"], run: () => void runLifecycle({ mode: "analyze" }).catch(() => undefined) },
    { id: "harmony.build", label: "HarmonyOS：安装依赖并构建", description: "运行 ohpm install 和 hvigor assembleHap", keywords: ["hcode", "鸿蒙", "hvigor"], run: () => void runLifecycle({ mode: "build" }).catch(() => undefined) },
    { id: "harmony.diagnose", label: "HarmonyOS：构建并诊断", description: "构建后结构化分析 ArkTS、ArkUI 与 Hvigor 错误", keywords: ["hcode", "鸿蒙"], run: () => void runLifecycle({ mode: "diagnose" }).catch(() => undefined) },
    { id: "harmony.device", label: "HarmonyOS：设备与日志", description: "检测 hdc 设备并读取 hilog", keywords: ["hcode", "鸿蒙", "hdc", "hilog"], run: () => void runLifecycle({ mode: "device" }).catch(() => undefined) },
  ], [desktopSettings.keyboard.bindings, onOpenSettings, runLifecycle, selectView]);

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
    <ShellFrame
      inspector={isInspectorVisible ? <Inspector onClose={() => setIsInspectorVisible(false)} runtime={runtime} target={inspectorTarget} /> : null}
      sidebar={isThreadListVisible ? (
        <ThreadList
          activeView={view}
          onOpenSettings={onOpenSettings}
          onOpenWorkspace={onOpenWorkspace}
          onSelectView={selectView}
          recentWorkspaces={recentWorkspaces}
          runtime={runtime}
        />
      ) : null}
      statusBar={<StatusBar runtime={runtime} />}
      task={(
        <>
          {isTaskView && thread?.items.length ? <TaskHeader
            cwd={shell.workspaceRoot}
            inspectorVisible={isInspectorVisible}
            interrupted={thread.lastTurnStatus === "interrupted"}
            onArchive={() => void runThreadAction("归档", runtime.archiveSelectedThread)}
            onDelete={() => void runThreadAction("删除", runtime.deleteSelectedThread)}
            onFork={() => void runThreadAction("创建侧边任务", runtime.forkSelectedThread)}
            onCompact={() => void runThreadAction("压缩上下文", runtime.compactSelectedThread)}
            onContinue={() => void runThreadAction("继续任务", () => runtime.sendMessage("继续执行中断前的任务，并从上次停止的位置恢复。"))}
            onInterrupt={() => void runThreadAction("暂停任务", runtime.interruptSelectedTurn)}
            onOpenDiff={() => selectView("approvals")}
            onOpenSearch={() => selectView("search")}
            onResume={() => void runThreadAction("恢复任务", runtime.resumeSelectedThread)}
            onRetry={() => {
              const lastMessage = [...thread.items].reverse().find((item) => item.type === "userMessage");
              if (lastMessage?.type === "userMessage") void runThreadAction("重试上一轮", () => runtime.sendMessage(lastMessage.text, (lastMessage.attachments ?? []).map((attachment) => ({
                kind: attachment.kind === "image" || attachment.kind === "localImage" ? "image" as const : attachment.kind === "skill" ? "skill" as const : "file" as const,
                name: attachment.label,
                path: attachment.source,
              }))));
            }}
            onRename={async (name) => { await runThreadAction("重命名", () => runtime.setSelectedThreadName(name)); }}
            onToggleInspector={() => setIsInspectorVisible((value) => !value)}
            running={Boolean(thread.activeTurnId)}
            title={shell.currentTask?.title ?? "HCode 工作区"}
          /> : null}
          {isTaskView && threadActionStatus ? <div className="task-action-toast">{threadActionStatus}</div> : null}
          <div className="workspace-body">
            <div className="workspace-main">
              <WorkspacePageSwitcher
                automations={automations}
                lifecycleRuns={lifecycleRuns}
                onInspectItem={(item) => {
                  setInspectorTarget({ kind: "timelineItem", key: item.key });
                  setIsInspectorVisible(true);
                }}
                onOpenTask={() => selectView("transcript")}
                onRunLifecycle={runLifecycle}
                runtime={runtime}
                view={view}
              />
            </div>
          </div>
          {isTaskView ? (
            <div className="composer-workspace-stack">
              <TaskPlanDock runtime={runtime} />
              <InteractionDock runtime={runtime} />
              <Composer
                disabled={shell.connection.kind !== "connected"}
                modelLabel={shell.modelLabel}
                onRunLifecycle={runLifecycle}
                onSend={runtime.sendMessage}
                runtime={runtime}
              />
            </div>
          ) : null}
        </>
      )}
      taskClassName={isTaskView && !thread?.items.length ? "new-session" : ""}
      titleBar={(
        <>
          <DesktopTitleBar
            canNavigateBack={navigation.index > 0}
            canNavigateForward={navigation.index < navigation.entries.length - 1}
            onNavigateBack={navigateBack}
            onNavigateForward={navigateForward}
            onOpenCommandPalette={() => setCommandPaletteOpen(true)}
            onNewThread={startNewTask}
            onOpenSettings={onOpenSettings}
            onOpenWorkspace={() => void openWorkspaceDirectory()}
            onSelectView={selectView}
            onToggleInspector={() => setIsInspectorVisible((value) => !value)}
            onToggleThreads={() => setIsThreadListVisible((value) => !value)}
            platform={desktopRuntime?.platform}
          />
          <CommandPalette actions={commandActions} onClose={() => setCommandPaletteOpen(false)} open={commandPaletteOpen} />
        </>
      )}
    />
  );
}
