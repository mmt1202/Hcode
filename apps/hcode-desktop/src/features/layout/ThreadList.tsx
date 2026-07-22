import {
  Archive,
  ChevronDown,
  ChevronRight,
  Clock3,
  Folder,
  FolderOpen,
  GitPullRequestArrow,
  MessageCirclePlus,
  MoreHorizontal,
  Plug,
  Search,
  Settings,
} from "lucide-react";
import { useMemo, useState, type MouseEvent as ReactMouseEvent } from "react";
import type { AppServerRuntimeController } from "../../app-server/runtimeTypes";
import { TaskStateDot } from "../sidebar/TaskStateDot";
import { deriveTaskActivity } from "../sidebar/taskActivity";
import { groupThreadsByProject, type ProjectNode } from "../threads/projectTree";
import { ContextMenu, type ContextMenuItem, useContextMenu } from "./ContextMenu";
import { ConfirmDialog, CreateThreadDialog, ProjectSettingsDialog, RenameDialog } from "./Dialogs";
import {
  isWorkspaceHidden,
  projectDisplayName,
  projectFolderName,
  removeRecentWorkspace,
  restoreWorkspaceToSidebar,
  storeProjectDisplayName,
} from "./recentWorkspaces";
import { useProjectContextMenu, useThreadContextMenu, type SidebarContextMenuHandlers } from "./sidebarContextMenus";
import type { WorkspaceView } from "./SideRail";

type ThreadSummary = NonNullable<AppServerRuntimeController["threadList"]>["data"][number];
type RenameState = { type: "project" | "thread"; id: string; currentName: string };
type ConfirmState =
  | { type: "remove-project"; cwd: string; name: string }
  | { type: "delete-thread"; threadId: string; name: string };

function normalizedWorkspace(value: string | null | undefined) {
  if (!value) return "";
  const normalized = value.replace(/\\/g, "/").replace(/\/+$/, "");
  return /^[a-z]:\//i.test(normalized) ? normalized.toLowerCase() : normalized;
}

function wait(milliseconds: number) {
  return new Promise<void>((resolve) => window.setTimeout(resolve, milliseconds));
}

async function nameNewlyCreatedThread(runtime: AppServerRuntimeController, name: string) {
  let lastError: unknown = null;
  for (let attempt = 0; attempt < 20; attempt += 1) {
    try {
      await runtime.setSelectedThreadName(name);
      return;
    } catch (error) {
      lastError = error;
      if (!(error instanceof Error) || !error.message.includes("没有可重命名的真实任务")) throw error;
      await wait(25);
    }
  }
  throw lastError instanceof Error ? lastError : new Error("新会话已创建，但名称同步超时");
}

export function ThreadList({
  activeView,
  onOpenSettings,
  onOpenWorkspace,
  onSelectView,
  recentWorkspaces,
  runtime,
}: {
  activeView: WorkspaceView;
  onOpenSettings: () => void;
  onOpenWorkspace: (cwd: string | null, view?: string) => void;
  onSelectView: (view: WorkspaceView) => void;
  recentWorkspaces: string[];
  runtime: AppServerRuntimeController;
}) {
  const [query, setQuery] = useState("");
  const [showArchived, setShowArchived] = useState(false);
  const [archivedSessions, setArchivedSessions] = useState<ThreadSummary[]>([]);
  const [collapsedProjects, setCollapsedProjects] = useState<Set<string>>(new Set());
  const [operationState, setOperationState] = useState<string | null>(null);
  const [sidebarRevision, setSidebarRevision] = useState(0);
  const [showCreateThreadDialog, setShowCreateThreadDialog] = useState(false);
  const [createThreadProjectCwd, setCreateThreadProjectCwd] = useState<string | null>(null);
  const [renameDialog, setRenameDialog] = useState<RenameState | null>(null);
  const [projectSettings, setProjectSettings] = useState<ProjectNode | null>(null);
  const [confirmDialog, setConfirmDialog] = useState<ConfirmState | null>(null);
  const { show: showContextMenu, showAt: showContextMenuAt, close: closeContextMenu, menu: contextMenu } = useContextMenu();

  const allSessions = showArchived ? archivedSessions : runtime.threadList?.data ?? [];
  const workspaceRoot = runtime.connection.workspaceRoot ?? runtime.selectedThread?.cwd ?? runtime.hcodeSettings?.toolchainWorkspaceRoot ?? null;

  const projects = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    const workspacePaths = workspaceRoot ? [...recentWorkspaces, workspaceRoot] : recentWorkspaces;
    return groupThreadsByProject(allSessions, workspacePaths, showArchived)
      .filter((project) => !isWorkspaceHidden(project.cwd))
      .map((project) => ({
        ...project,
        name: projectDisplayName(project.cwd),
        sessions: project.sessions.filter((session) => !normalizedQuery || [session.title, session.preview, project.cwd]
          .filter(Boolean)
          .join(" ")
          .toLowerCase()
          .includes(normalizedQuery)),
      }))
      .filter((project) => !normalizedQuery || project.name.toLowerCase().includes(normalizedQuery) || project.sessions.length > 0);
  }, [allSessions, query, recentWorkspaces, showArchived, sidebarRevision, workspaceRoot]);

  const visibleRecentProjects = useMemo(() => recentWorkspaces
    .filter((cwd) => !isWorkspaceHidden(cwd))
    .map((cwd) => ({ cwd, name: projectDisplayName(cwd) }))
    .slice(0, 6), [recentWorkspaces, sidebarRevision]);

  async function chooseAndOpenFolder() {
    closeContextMenu();
    setOperationState("请选择项目文件夹…");
    try {
      const cwd = await window.hcodeDesktop?.selectWorkspaceDirectory?.();
      if (!cwd) {
        setOperationState(null);
        return;
      }
      restoreWorkspaceToSidebar(cwd);
      setSidebarRevision((value) => value + 1);
      onOpenWorkspace(cwd, "transcript");
      setOperationState(`已打开 ${projectDisplayName(cwd)}`);
    } catch (error) {
      setOperationState(error instanceof Error ? error.message : "打开文件夹失败");
    }
  }

  function openProject(cwd: string) {
    restoreWorkspaceToSidebar(cwd);
    setSidebarRevision((value) => value + 1);
    onSelectView("transcript");
    onOpenWorkspace(cwd, "transcript");
  }

  async function revealProject(cwd: string) {
    try {
      const result = await window.hcodeDesktop?.openPath?.(cwd);
      setOperationState(result?.error ? `无法打开文件夹：${result.error}` : "已在系统中打开项目文件夹");
    } catch (error) {
      setOperationState(error instanceof Error ? error.message : "打开项目文件夹失败");
    }
  }

  const contextMenuHandlers: SidebarContextMenuHandlers = {
    onOpenProject: openProject,
    onRevealProject: (cwd) => void revealProject(cwd),
    onRenameProject: (cwd, currentName) => setRenameDialog({ type: "project", id: cwd, currentName }),
    onProjectSettings: (project) => setProjectSettings(project),
    onRemoveProject: (cwd) => {
      const project = projects.find((item) => item.cwd === cwd);
      setConfirmDialog({ type: "remove-project", cwd, name: project?.name ?? projectDisplayName(cwd) });
    },
    onCreateThread: (projectCwd) => {
      setCreateThreadProjectCwd(projectCwd);
      setShowCreateThreadDialog(true);
    },
    onRenameThread: (threadId, currentName) => setRenameDialog({ type: "thread", id: threadId, currentName }),
    onDeleteThread: (threadId) => {
      const thread = allSessions.find((session) => session.id === threadId);
      setConfirmDialog({ type: "delete-thread", threadId, name: thread?.name || thread?.preview || "未命名会话" });
    },
    onArchiveThread: async (threadId) => {
      setOperationState("正在归档…");
      try {
        await runtime.archiveThread(threadId);
        await runtime.refreshThreadList();
        setOperationState("会话已归档");
      } catch (error) {
        setOperationState(error instanceof Error ? error.message : "归档失败");
      }
    },
    onMoveThread: async (threadId, targetProjectCwd) => {
      setOperationState("正在移动会话…");
      try {
        await runtime.updateThread(threadId, { cwd: targetProjectCwd });
        await runtime.refreshThreadList();
        setOperationState("会话已移动");
      } catch (error) {
        setOperationState(error instanceof Error ? error.message : "移动会话失败");
      }
    },
  };

  async function handleCreateThread(name: string, projectCwd: string) {
    setShowCreateThreadDialog(false);
    setOperationState("正在创建会话…");
    try {
      await runtime.startThread(projectCwd);
      await nameNewlyCreatedThread(runtime, name);
      await runtime.refreshThreadList();
      setOperationState("会话已创建");
      onSelectView("transcript");
    } catch (error) {
      setOperationState(error instanceof Error ? error.message : "创建会话失败");
    }
  }

  async function handleRename(newName: string) {
    if (!renameDialog) return;
    const target = renameDialog;
    setRenameDialog(null);
    try {
      if (target.type === "thread") {
        setOperationState("正在重命名会话…");
        await runtime.updateThread(target.id, { name: newName });
        await runtime.refreshThreadList();
      } else {
        storeProjectDisplayName(target.id, newName);
        setSidebarRevision((value) => value + 1);
      }
      setOperationState("名称已更新");
    } catch (error) {
      setOperationState(error instanceof Error ? error.message : "重命名失败");
    }
  }

  async function showArchive() {
    setOperationState("正在读取已归档会话…");
    try {
      const response = await runtime.listThreads({ archived: true, cursor: null, limit: 100, sortDirection: "desc", sortKey: "recency_at" });
      setArchivedSessions(response.data);
      setShowArchived(true);
      setOperationState(response.data.length ? `${response.data.length} 个已归档会话` : "暂无已归档会话");
    } catch (error) {
      setOperationState(error instanceof Error ? error.message : "读取归档会话失败");
    }
  }

  async function openSession(threadId: string) {
    setOperationState(null);
    try {
      await runtime.selectThread(threadId);
      onSelectView("transcript");
    } catch (error) {
      setOperationState(error instanceof Error ? error.message : "打开会话失败");
    }
  }

  function toggleProject(cwd: string) {
    setCollapsedProjects((current) => {
      const next = new Set(current);
      if (next.has(cwd)) next.delete(cwd); else next.add(cwd);
      return next;
    });
  }

  function handleProjectContextMenu(event: ReactMouseEvent, project: ProjectNode) {
    showContextMenu(event, useProjectContextMenu(project, contextMenuHandlers));
  }

  function handleProjectMenuClick(event: ReactMouseEvent<HTMLButtonElement>, project: ProjectNode) {
    event.preventDefault();
    event.stopPropagation();
    const rect = event.currentTarget.getBoundingClientRect();
    showContextMenuAt({ x: rect.right - 236, y: rect.bottom + 5 }, useProjectContextMenu(project, contextMenuHandlers));
  }

  function handleThreadContextMenu(event: ReactMouseEvent, threadId: string, threadTitle: string, projectCwd: string) {
    showContextMenu(event, useThreadContextMenu(threadId, threadTitle, projectCwd, projects, contextMenuHandlers));
  }

  function showProjectHeaderMenu(event: ReactMouseEvent<HTMLButtonElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    const items: ContextMenuItem[] = [
      {
        id: "open-folder",
        label: "打开文件夹",
        description: "从电脑选择一个现有目录",
        icon: <FolderOpen size={15} />,
        onClick: () => void chooseAndOpenFolder(),
      },
      ...(workspaceRoot ? [{
        id: "new-thread-current",
        label: "在当前项目新建会话",
        description: projectDisplayName(workspaceRoot),
        icon: <MessageCirclePlus size={15} />,
        onClick: () => contextMenuHandlers.onCreateThread(workspaceRoot),
      } satisfies ContextMenuItem] : []),
      ...(visibleRecentProjects.length ? [{ id: "divider-recent", divider: true, label: "" } satisfies ContextMenuItem, {
        id: "recent-projects",
        label: "最近项目",
        description: `${visibleRecentProjects.length} 个本地项目`,
        icon: <Clock3 size={15} />,
        submenu: visibleRecentProjects.map((project) => ({
          id: `recent-${project.cwd}`,
          label: project.name,
          description: project.cwd,
          icon: <Folder size={14} />,
          onClick: () => openProject(project.cwd),
        })),
      } satisfies ContextMenuItem] : []),
      { id: "divider-archive", divider: true, label: "" },
      {
        id: "archive",
        label: "查看归档会话",
        description: "浏览已归档的历史任务",
        icon: <Archive size={15} />,
        onClick: () => void showArchive(),
      },
    ];
    showContextMenuAt({ x: rect.right - 236, y: rect.bottom + 5 }, items);
  }

  async function confirmDestructiveAction() {
    if (!confirmDialog) return;
    const target = confirmDialog;
    setConfirmDialog(null);
    if (target.type === "remove-project") {
      removeRecentWorkspace(target.cwd);
      setProjectSettings(null);
      setSidebarRevision((value) => value + 1);
      setOperationState("项目已从列表移除，磁盘文件和历史会话未删除");
      return;
    }
    setOperationState("正在删除会话…");
    try {
      await runtime.deleteThread(target.threadId);
      await runtime.refreshThreadList();
      setOperationState("会话已删除");
    } catch (error) {
      setOperationState(error instanceof Error ? error.message : "删除会话失败");
    }
  }

  return (
    <div className="thread-list">
      <header className="project-sidebar-brand">
        <strong>HCode</strong>
        <button type="button" aria-label="全局搜索" title="全局搜索" onClick={() => onSelectView("search")}><Search size={18} /></button>
      </header>
      <nav className="project-sidebar-nav" aria-label="全局导航">
        <button type="button" onClick={() => { onSelectView("transcript"); void runtime.startThread(); }}><MessageCirclePlus size={17} />新建任务</button>
        <button type="button" aria-pressed={activeView === "scheduled"} onClick={() => onSelectView("scheduled")}><Clock3 size={17} />已安排</button>
        <button type="button" aria-pressed={activeView === "extensions"} onClick={() => onSelectView("extensions")}><Plug size={17} />插件</button>
        <button type="button" aria-pressed={activeView === "pullRequests"} onClick={() => onSelectView("pullRequests")}><GitPullRequestArrow size={17} />拉取请求</button>
      </nav>

      <div className="project-sidebar-section-title">
        <span>{showArchived ? "归档" : "项目"}</span>
        <div className="project-sidebar-section-actions">
          {!showArchived ? <button className="project-open-folder-button" type="button" title="选择本地文件夹" onClick={() => void chooseAndOpenFolder()}><FolderOpen size={14} /><span>打开文件夹</span></button> : null}
          {!showArchived ? <button className="project-header-more" type="button" title="更多项目操作" onClick={showProjectHeaderMenu}><MoreHorizontal size={15} /></button> : null}
          {showArchived ? <button type="button" title="返回项目" onClick={() => setShowArchived(false)}><ChevronRight size={15} /></button> : null}
        </div>
      </div>

      <label className="thread-search"><Search size={13} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="搜索项目或任务" /></label>
      {operationState ? <p className="sidebar-operation-state">{operationState}</p> : null}

      <div className="project-tree">
        {projects.map((project) => {
          const collapsed = collapsedProjects.has(project.cwd);
          const active = normalizedWorkspace(project.cwd) === normalizedWorkspace(workspaceRoot);
          return (
            <section className="project-group" data-active={active ? "true" : "false"} key={project.cwd}>
              <div className="project-row">
                <button className="project-collapse" type="button" aria-label={`${collapsed ? "展开" : "收起"}${project.name}`} onClick={() => toggleProject(project.cwd)}>{collapsed ? <ChevronRight size={14} /> : <ChevronDown size={14} />}</button>
                <button
                  aria-pressed={active}
                  className="project-open"
                  type="button"
                  title={project.cwd}
                  onClick={() => openProject(project.cwd)}
                  onContextMenu={(event) => handleProjectContextMenu(event, project)}
                >
                  <Folder size={17} />
                  <span className="project-row-copy"><strong>{project.name}</strong><small>{project.cwd}</small></span>
                </button>
                <button className="project-row-more" type="button" aria-label={`${project.name} 项目菜单`} title="项目操作" onClick={(event) => handleProjectMenuClick(event, project)}><MoreHorizontal size={15} /></button>
              </div>
              {!collapsed ? (
                <div className="project-sessions">
                  {project.sessions.map((task) => {
                    const protocolStatus = task.thread.status.type;
                    const activity = deriveTaskActivity({
                      activeTurnId: runtime.selectedThreadId === task.id ? runtime.selectedThread?.activeTurnId ?? null : null,
                      hasPendingApproval: runtime.pendingApprovals.some((approval) => approval.threadId === task.id && approval.status === "pending"),
                      status: protocolStatus === "active" ? "active" : protocolStatus === "systemError" ? "error" : "idle",
                    });
                    return (
                      <button
                        key={task.id}
                        type="button"
                        aria-pressed={runtime.selectedThreadId === task.id}
                        onClick={() => void openSession(task.id)}
                        onContextMenu={(event) => handleThreadContextMenu(event, task.id, task.title, project.cwd)}
                      >
                        <TaskStateDot activity={activity} />
                        <span className="task-title">{task.title}</span>
                      </button>
                    );
                  })}
                  {project.sessions.length === 0 ? <span className="project-empty">无任务</span> : null}
                </div>
              ) : null}
            </section>
          );
        })}
        {projects.length === 0 ? <div className="project-list-empty"><FolderOpen size={21} /><strong>{showArchived ? "暂无归档项目" : "还没有本地项目"}</strong><span>{showArchived ? "归档会话会显示在这里。" : "点击“打开文件夹”添加电脑中的项目。"}</span></div> : null}
      </div>

      {!showArchived && runtime.threadList?.nextCursor ? <button className="thread-list-more" type="button" onClick={() => void runtime.loadMoreThreads()}>加载更多 <ChevronDown size={14} /></button> : null}
      <footer className="project-sidebar-footer"><button type="button" onClick={onOpenSettings}><Settings size={17} />设置</button></footer>

      {contextMenu ? <ContextMenu items={contextMenu.items} position={contextMenu.position} onClose={closeContextMenu} /> : null}

      {showCreateThreadDialog ? (
        <CreateThreadDialog
          projects={projects.map((project) => ({ cwd: project.cwd, name: project.name }))}
          defaultProject={createThreadProjectCwd || undefined}
          onClose={() => setShowCreateThreadDialog(false)}
          onConfirm={(name, projectCwd) => void handleCreateThread(name, projectCwd)}
        />
      ) : null}

      {renameDialog ? (
        <RenameDialog
          title={renameDialog.type === "project" ? "重命名项目" : "重命名会话"}
          description={renameDialog.type === "project" ? "仅修改 HCode 中显示的名称，不重命名磁盘文件夹。" : undefined}
          currentName={renameDialog.currentName}
          onClose={() => setRenameDialog(null)}
          onConfirm={(newName) => void handleRename(newName)}
        />
      ) : null}

      {projectSettings ? (
        <ProjectSettingsDialog
          cwd={projectSettings.cwd}
          currentName={projectDisplayName(projectSettings.cwd)}
          folderName={projectFolderName(projectSettings.cwd)}
          onClose={() => setProjectSettings(null)}
          onReveal={() => void revealProject(projectSettings.cwd)}
          onRemove={() => setConfirmDialog({ type: "remove-project", cwd: projectSettings.cwd, name: projectDisplayName(projectSettings.cwd) })}
          onSave={(displayName) => {
            storeProjectDisplayName(projectSettings.cwd, displayName);
            setSidebarRevision((value) => value + 1);
            setProjectSettings(null);
            setOperationState("项目设置已保存");
          }}
        />
      ) : null}

      {confirmDialog ? (
        <ConfirmDialog
          title={confirmDialog.type === "remove-project" ? `移除“${confirmDialog.name}”？` : `删除“${confirmDialog.name}”？`}
          description={confirmDialog.type === "remove-project" ? "项目只会从 HCode 左侧列表隐藏，磁盘文件和历史会话不会被删除。再次打开该文件夹即可恢复。" : "该会话将被永久删除，此操作无法撤销。"}
          confirmLabel={confirmDialog.type === "remove-project" ? "从列表移除" : "删除会话"}
          onCancel={() => setConfirmDialog(null)}
          onConfirm={() => void confirmDestructiveAction()}
        />
      ) : null}
    </div>
  );
}
