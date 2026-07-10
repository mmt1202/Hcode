import type { AppServerRuntimeController } from "../../app-server/runtimeTypes";
import { Archive, ChevronDown, Plus, Search } from "lucide-react";
import { useMemo, useState } from "react";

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

function formatTime(seconds: number) {
  return new Intl.DateTimeFormat("zh-CN", {
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    month: "2-digit",
  }).format(new Date(seconds * 1000));
}

export function ThreadList({
  onOpenWorkspace,
  recentWorkspaces,
  runtime,
}: {
  onOpenWorkspace: (cwd: string | null, view?: string) => void;
  recentWorkspaces: string[];
  runtime: AppServerRuntimeController;
}) {
  const [query, setQuery] = useState("");
  const [showArchived, setShowArchived] = useState(false);
  const [archivedThreads, setArchivedThreads] = useState<NonNullable<AppServerRuntimeController["threadList"]>["data"]>([]);
  const [operationState, setOperationState] = useState<string | null>(null);
  const threads = showArchived ? archivedThreads : runtime.threadList?.data ?? [];
  const canStartThread = Boolean(runtime.connection.workspaceRoot ?? runtime.selectedThread?.cwd ?? runtime.hcodeSettings?.toolchainWorkspaceRoot);
  const visibleThreads = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    if (!normalizedQuery) return threads;

    return threads.filter((thread) => {
      const text = [
        thread.name,
        thread.preview,
        thread.cwd,
        thread.modelProvider,
        sourceLabel(thread.source),
        thread.threadSource,
        thread.gitInfo?.branch,
        thread.status.type,
      ].filter(Boolean).join(" ").toLowerCase();
      return text.includes(normalizedQuery);
    });
  }, [query, threads]);

  async function showArchive() {
    setOperationState("正在读取已归档线程...");
    try {
      const response = await runtime.listThreads({ archived: true, cursor: null, limit: 100, sortDirection: "desc", sortKey: "recency_at" });
      setArchivedThreads(response.data);
      setShowArchived(true);
      setOperationState(`${response.data.length} 个已归档线程`);
    } catch (error) {
      setOperationState(error instanceof Error ? error.message : "读取已归档线程失败");
    }
  }

  async function showRecent() {
    setShowArchived(false);
    setOperationState("正在刷新最近线程...");
    try {
      runtime.refresh();
      setOperationState("已刷新最近线程");
    } catch (error) {
      setOperationState(error instanceof Error ? error.message : "刷新线程失败");
    }
  }

  async function openThread(threadId: string) {
    setOperationState("正在打开真实线程...");
    try {
      await runtime.selectThread(threadId);
      if (showArchived) {
        setOperationState("已打开归档线程，可在顶部恢复会话");
      } else {
        setOperationState("线程已打开");
      }
    } catch (error) {
      setOperationState(error instanceof Error ? error.message : "打开线程失败");
    }
  }

  return (
    <aside className="thread-list" aria-label="真实线程列表">
      <header className="thread-list-header">
        <div>
          <strong>HCode 工作区</strong>
          <span>{runtime.connection.workspaceRoot ?? (runtime.connection.status === "connected" ? "未选择工作区" : runtime.connection.status)}</span>
        </div>
        <button type="button" disabled={!canStartThread} onClick={() => void runtime.startThread()}>
          <Plus size={14} /> 新会话
        </button>
      </header>
      <label className="thread-search">
        <Search size={14} />
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="搜索线程 / 项目 / 工具调用"
        />
      </label>
      {recentWorkspaces.length ? (
        <div className="thread-workspace-list">
          {recentWorkspaces.map((workspace) => (
            <button key={workspace} type="button" title={workspace} onClick={() => onOpenWorkspace(workspace, "projects")}>
              {workspace}
            </button>
          ))}
        </div>
      ) : null}
      <div className="thread-list-subhead">
        <span>{showArchived ? "已归档线程" : "最近线程"}</span>
        <button type="button" title={showArchived ? "返回最近线程" : "查看已归档线程"} onClick={() => void (showArchived ? showRecent() : showArchive())}>
          <Archive size={14} />
        </button>
      </div>
      {operationState ? <p className="integration-note">{operationState}</p> : null}
      {threads.length === 0 ? <p>没有真实历史线程</p> : null}
      {threads.length > 0 && visibleThreads.length === 0 ? <p>没有匹配的真实线程</p> : null}
      {visibleThreads.map((thread) => {
        const selected = runtime.selectedThreadId === thread.id;
        const source = sourceLabel(thread.source);
        const threadSource = thread.threadSource ?? "hcode";
        const branch = thread.gitInfo?.branch ?? "no-branch";
        return (
          <button
            key={thread.id}
            type="button"
            aria-pressed={selected}
            onClick={() => void openThread(thread.id)}
          >
            <strong>{(thread.name ?? thread.preview) || "未命名线程"}</strong>
            <span>{thread.status.type} · {formatTime(thread.updatedAt)}</span>
            <small>{thread.cwd}</small>
            <p>{thread.modelProvider} · {source} · {threadSource}</p>
            <small>{branch}{thread.parentThreadId ? ` · parent ${thread.parentThreadId.slice(0, 8)}` : ""}</small>
          </button>
        );
      })}
      {!showArchived && runtime.threadList?.nextCursor ? (
        <button className="thread-list-more" type="button" onClick={() => void runtime.loadMoreThreads()}>
          加载更多 <ChevronDown size={14} />
        </button>
      ) : null}
    </aside>
  );
}
