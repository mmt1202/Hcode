import { Archive, Bot, ChevronDown, ChevronRight, Clock3, Folder, MessageCirclePlus, Plug, Search, Settings, Workflow } from "lucide-react";
import { useMemo, useState } from "react";
import type { AppServerRuntimeController } from "../../app-server/runtimeTypes";
import type { WorkspaceView } from "./SideRail";

type ThreadSummary = NonNullable<AppServerRuntimeController["threadList"]>["data"][number];

function projectName(cwd: string) {
  return cwd.split(/[\\/]/).filter(Boolean).pop() ?? cwd;
}

function sessionName(thread: ThreadSummary) {
  return (thread.name ?? thread.preview)?.trim() || null;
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
  const allSessions = showArchived ? archivedSessions : runtime.threadList?.data ?? [];
  const materializedSessions = allSessions.filter((session) => sessionName(session));
  const workspaceRoot = runtime.connection.workspaceRoot ?? runtime.selectedThread?.cwd ?? runtime.hcodeSettings?.toolchainWorkspaceRoot ?? null;

  const projects = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    const workspacePaths = new Set(recentWorkspaces);
    if (workspaceRoot) workspacePaths.add(workspaceRoot);
    for (const session of materializedSessions) workspacePaths.add(session.cwd);

    return [...workspacePaths].map((cwd) => {
      const sessions = materializedSessions.filter((session) => session.cwd === cwd && (!normalizedQuery || [sessionName(session), session.preview, cwd].filter(Boolean).join(" ").toLowerCase().includes(normalizedQuery)));
      return { cwd, name: projectName(cwd), sessions };
    }).filter((project) => !normalizedQuery || project.name.toLowerCase().includes(normalizedQuery) || project.sessions.length > 0);
  }, [materializedSessions, query, recentWorkspaces, workspaceRoot]);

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

  return (
    <aside className="thread-list" aria-label="项目与会话">
      <header className="project-sidebar-brand"><strong>HCode</strong><Search size={19} /></header>
      <nav className="project-sidebar-nav" aria-label="全局导航">
        <button type="button" onClick={() => void runtime.startThread()}><MessageCirclePlus size={18} />新建任务</button>
        <button type="button" aria-pressed={activeView === "scheduled"} onClick={() => onSelectView("scheduled")}><Clock3 size={18} />已安排</button>
        <button type="button" aria-pressed={activeView === "extensions"} onClick={() => onSelectView("extensions")}><Plug size={18} />插件</button>
        <button type="button" aria-pressed={activeView === "bots"} onClick={() => onSelectView("bots")}><Bot size={18} />Bot</button>
        <button type="button" aria-pressed={activeView === "approvals"} onClick={() => onSelectView("approvals")}><Workflow size={18} />审批与更改</button>
      </nav>
      <div className="project-sidebar-section-title"><span>{showArchived ? "归档" : "项目"}</span><button type="button" title={showArchived ? "返回项目" : "查看归档"} onClick={() => showArchived ? setShowArchived(false) : void showArchive()}><Archive size={15} /></button></div>
      <label className="thread-search"><Search size={14} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="搜索项目或会话" /></label>
      {operationState ? <p className="sidebar-operation-state">{operationState}</p> : null}
      <div className="project-tree">
        {projects.map((project) => {
          const collapsed = collapsedProjects.has(project.cwd);
          return (
            <section className="project-group" key={project.cwd}>
              <div className="project-row">
                <button className="project-collapse" type="button" aria-label={`${collapsed ? "展开" : "收起"}${project.name}`} onClick={() => toggleProject(project.cwd)}>{collapsed ? <ChevronRight size={15} /> : <ChevronDown size={15} />}</button>
                <button className="project-open" type="button" title={project.cwd} onClick={() => onOpenWorkspace(project.cwd, "projects")}><Folder size={18} /><span>{project.name}</span></button>
              </div>
              {!collapsed ? (
                <div className="project-sessions">
                  {project.sessions.map((session) => <button key={session.id} type="button" aria-pressed={runtime.selectedThreadId === session.id} onClick={() => void openSession(session.id)}>{sessionName(session)}</button>)}
                </div>
              ) : null}
            </section>
          );
        })}
        {projects.length === 0 ? <p className="sidebar-operation-state">没有匹配的项目或会话</p> : null}
      </div>
      {!showArchived && runtime.threadList?.nextCursor ? <button className="thread-list-more" type="button" onClick={() => void runtime.loadMoreThreads()}>加载更多 <ChevronDown size={14} /></button> : null}
      <footer className="project-sidebar-footer"><button type="button" onClick={onOpenSettings}><Settings size={18} />设置</button></footer>
    </aside>
  );
}
