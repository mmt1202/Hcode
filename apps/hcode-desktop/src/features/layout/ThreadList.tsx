import { Archive, ChevronDown, ChevronRight, Clock3, Folder, GitPullRequestArrow, MessageCirclePlus, Plug, Search, Settings, FolderPlus } from "lucide-react";
import { useMemo, useState } from "react";
import type { AppServerRuntimeController } from "../../app-server/runtimeTypes";
import { groupThreadsByProject } from "../threads/projectTree";
import type { WorkspaceView } from "./SideRail";
import { TaskStateDot } from "../sidebar/TaskStateDot";
import { deriveTaskActivity } from "../sidebar/taskActivity";
import { ContextMenu, useContextMenu } from "./ContextMenu";
import { CreateProjectDialog, CreateThreadDialog, RenameDialog } from "./Dialogs";
import { useProjectContextMenu, useThreadContextMenu, type SidebarContextMenuHandlers } from "./sidebarContextMenus";
import type { ProjectNode } from "../threads/projectTree";

type ThreadSummary = NonNullable<AppServerRuntimeController["threadList"]>["data"][number];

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

  // 对话框状态
  const [showCreateProjectDialog, setShowCreateProjectDialog] = useState(false);
  const [showCreateThreadDialog, setShowCreateThreadDialog] = useState(false);
  const [createThreadProjectCwd, setCreateThreadProjectCwd] = useState<string | null>(null);
  const [renameDialog, setRenameDialog] = useState<{ type: "project" | "thread"; id: string; currentName: string } | null>(null);

  // 右键菜单
  const { show: showContextMenu, close: closeContextMenu, menu: contextMenu } = useContextMenu();

  const allSessions = showArchived ? archivedSessions : runtime.threadList?.data ?? [];
  const workspaceRoot = runtime.connection.workspaceRoot ?? runtime.selectedThread?.cwd ?? runtime.hcodeSettings?.toolchainWorkspaceRoot ?? null;

  const projects = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    const workspacePaths = workspaceRoot ? [...recentWorkspaces, workspaceRoot] : recentWorkspaces;
    return groupThreadsByProject(allSessions, workspacePaths, showArchived)
      .map((project) => ({
        ...project,
        sessions: project.sessions.filter((session) => !normalizedQuery || [session.title, session.preview, project.cwd]
          .filter(Boolean)
          .join(" ")
          .toLowerCase()
          .includes(normalizedQuery)),
      }))
      .filter((project) => !normalizedQuery || project.name.toLowerCase().includes(normalizedQuery) || project.sessions.length > 0);
  }, [allSessions, query, recentWorkspaces, showArchived, workspaceRoot]);

  // 右键菜单处理器
  const contextMenuHandlers: SidebarContextMenuHandlers = {
    onCreateProject: () => setShowCreateProjectDialog(true),
    onRenameProject: (cwd, currentName) => {
      setRenameDialog({ type: "project", id: cwd, currentName });
    },
    onDeleteProject: async (cwd) => {
      if (!confirm(`确定要删除项目 "${projects.find(p => p.cwd === cwd)?.name}"？\n\n这将归档该项目下的所有对话。`)) return;

      setOperationState("正在删除项目...");
      try {
        // 归档该项目下的所有对话
        const project = projects.find(p => p.cwd === cwd);
        if (project) {
          for (const session of project.sessions) {
            await runtime.archiveThread(session.id);
          }
        }
        setOperationState("项目已删除");
        await runtime.refreshThreadList();
      } catch (error) {
        setOperationState(error instanceof Error ? error.message : "删除项目失败");
      }
    },
    onCreateThread: (projectCwd) => {
      setCreateThreadProjectCwd(projectCwd);
      setShowCreateThreadDialog(true);
    },
    onRenameThread: (threadId, currentName) => {
      setRenameDialog({ type: "thread", id: threadId, currentName });
    },
    onDeleteThread: async (threadId) => {
      const thread = allSessions.find(s => s.id === threadId);
      if (!confirm(`确定要删除对话 "${thread?.name || thread?.preview}"？`)) return;

      setOperationState("正在删除对话...");
      try {
        await runtime.deleteThread(threadId);
        setOperationState("对话已删除");
        await runtime.refreshThreadList();
      } catch (error) {
        setOperationState(error instanceof Error ? error.message : "删除对话失败");
      }
    },
    onArchiveThread: async (threadId) => {
      setOperationState("正在归档...");
      try {
        await runtime.archiveThread(threadId);
        setOperationState("已归档");
        await runtime.refreshThreadList();
      } catch (error) {
        setOperationState(error instanceof Error ? error.message : "归档失败");
      }
    },
    onMoveThread: async (threadId, targetProjectCwd) => {
      setOperationState("正在移动对话...");
      try {
        // 更新对话的 cwd
        await runtime.updateThread(threadId, { cwd: targetProjectCwd });
        setOperationState("对话已移动");
        await runtime.refreshThreadList();
      } catch (error) {
        setOperationState(error instanceof Error ? error.message : "移动对话失败");
      }
    },
  };

  // 创建项目
  const handleCreateProject = async (name: string, path: string) => {
    setShowCreateProjectDialog(false);
    setOperationState("正在创建项目...");
    try {
      // 打开工作区到该路径
      onOpenWorkspace(path, "transcript");
      setOperationState("项目已创建");
    } catch (error) {
      setOperationState(error instanceof Error ? error.message : "创建项目失败");
    }
  };

  // 创建对话
  const handleCreateThread = async (name: string, projectCwd: string) => {
    setShowCreateThreadDialog(false);
    setOperationState("正在创建对话...");
    try {
      await runtime.startThread(projectCwd);
      if (runtime.selectedThreadId) {
        await runtime.updateThread(runtime.selectedThreadId, { name });
      }
      setOperationState("对话已创建");
      onSelectView("transcript");
    } catch (error) {
      setOperationState(error instanceof Error ? error.message : "创建对话失败");
    }
  };

  // 重命名
  const handleRename = async (newName: string) => {
    if (!renameDialog) return;

    setRenameDialog(null);
    setOperationState("正在重命名...");
    try {
      if (renameDialog.type === "thread") {
        await runtime.updateThread(renameDialog.id, { name: newName });
        setOperationState("已重命名");
        await runtime.refreshThreadList();
      } else {
        // 项目重命名（目前不支持，只能提示）
        setOperationState("项目重命名需要在文件系统中操作");
      }
    } catch (error) {
      setOperationState(error instanceof Error ? error.message : "重命名失败");
    }
  };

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

  // 项目右键菜单
  const handleProjectContextMenu = (e: React.MouseEvent, project: ProjectNode) => {
    const menuItems = useProjectContextMenu(project, contextMenuHandlers);
    showContextMenu(e, menuItems);
  };

  // 对话右键菜单
  const handleThreadContextMenu = (e: React.MouseEvent, threadId: string, threadTitle: string, projectCwd: string) => {
    const menuItems = useThreadContextMenu(threadId, threadTitle, projectCwd, projects, contextMenuHandlers);
    showContextMenu(e, menuItems);
  };

  return (
    <div className="thread-list">
      <header className="project-sidebar-brand">
        <strong>HCode</strong>
        <button type="button" aria-label="全局搜索" title="全局搜索" onClick={() => onSelectView("search")}><Search size={19} /></button>
      </header>
      <nav className="project-sidebar-nav" aria-label="全局导航">
        <button type="button" onClick={() => { onSelectView("transcript"); void runtime.startThread(); }}><MessageCirclePlus size={18} />新建任务</button>
        <button type="button" aria-pressed={activeView === "scheduled"} onClick={() => onSelectView("scheduled")}><Clock3 size={18} />已安排</button>
        <button type="button" aria-pressed={activeView === "extensions"} onClick={() => onSelectView("extensions")}><Plug size={18} />插件</button>
        <button type="button" aria-pressed={activeView === "pullRequests"} onClick={() => onSelectView("pullRequests")}><GitPullRequestArrow size={18} />拉取请求</button>
      </nav>
      <div className="project-sidebar-section-title">
        <span>{showArchived ? "归档" : "项目"}</span>
        <div>
          {!showArchived && (
            <button type="button" title="创建新项目" onClick={() => setShowCreateProjectDialog(true)}>
              <FolderPlus size={15} />
            </button>
          )}
          <button type="button" title={showArchived ? "返回项目" : "查看归档"} onClick={() => showArchived ? setShowArchived(false) : void showArchive()}>
            <Archive size={15} />
          </button>
        </div>
      </div>
      <label className="thread-search"><Search size={14} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="搜索项目或任务" /></label>
      {operationState ? <p className="sidebar-operation-state">{operationState}</p> : null}
      <div className="project-tree">
        {projects.map((project) => {
          const collapsed = collapsedProjects.has(project.cwd);
          return (
            <section className="project-group" key={project.cwd}>
              <div className="project-row">
                <button className="project-collapse" type="button" aria-label={`${collapsed ? "展开" : "收起"}${project.name}`} onClick={() => toggleProject(project.cwd)}>{collapsed ? <ChevronRight size={15} /> : <ChevronDown size={15} />}</button>
                <button
                  className="project-open"
                  type="button"
                  title={project.cwd}
                  onClick={() => { onSelectView("transcript"); onOpenWorkspace(project.cwd, "transcript"); }}
                  onContextMenu={(e) => handleProjectContextMenu(e, project)}
                >
                  <Folder size={18} /><span>{project.name}</span>
                </button>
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
                        onContextMenu={(e) => handleThreadContextMenu(e, task.id, task.title, project.cwd)}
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
        {projects.length === 0 ? <p className="sidebar-operation-state">没有匹配的项目或任务</p> : null}
      </div>
      {!showArchived && runtime.threadList?.nextCursor ? <button className="thread-list-more" type="button" onClick={() => void runtime.loadMoreThreads()}>加载更多 <ChevronDown size={14} /></button> : null}
      <footer className="project-sidebar-footer"><button type="button" onClick={onOpenSettings}><Settings size={18} />设置</button></footer>

      {/* 右键菜单 */}
      {contextMenu && (
        <ContextMenu
          items={contextMenu.items}
          position={contextMenu.position}
          onClose={closeContextMenu}
        />
      )}

      {/* 对话框 */}
      {showCreateProjectDialog && (
        <CreateProjectDialog
          onClose={() => setShowCreateProjectDialog(false)}
          onConfirm={handleCreateProject}
        />
      )}

      {showCreateThreadDialog && (
        <CreateThreadDialog
          projects={projects.map(p => ({ cwd: p.cwd, name: p.name }))}
          defaultProject={createThreadProjectCwd || undefined}
          onClose={() => setShowCreateThreadDialog(false)}
          onConfirm={handleCreateThread}
        />
      )}

      {renameDialog && (
        <RenameDialog
          title={renameDialog.type === "project" ? "重命名项目" : "重命名对话"}
          currentName={renameDialog.currentName}
          onClose={() => setRenameDialog(null)}
          onConfirm={handleRename}
        />
      )}
    </div>
  );
}
