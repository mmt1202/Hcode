import type { AppServerRuntimeController } from "../../app-server/runtimeTypes";
import { Plus, Search } from "lucide-react";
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

export function ThreadList({ runtime }: { runtime: AppServerRuntimeController }) {
  const [query, setQuery] = useState("");
  const threads = runtime.threadList?.data ?? [];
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

  return (
    <aside className="thread-list" aria-label="真实线程列表">
      <header className="thread-list-header">
        <div>
          <strong>HCode 工作区</strong>
          <span>{runtime.connection.status === "connected" ? "真实 app-server" : runtime.connection.status}</span>
        </div>
        <button type="button" onClick={() => void runtime.startThread()}>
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
      <div className="thread-list-subhead">
        <span>最近线程</span>
        <button type="button" onClick={runtime.refresh}>刷新</button>
      </div>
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
            onClick={() => void runtime.selectThread(thread.id)}
          >
            <strong>{(thread.name ?? thread.preview) || "未命名线程"}</strong>
            <span>{thread.status.type} · {formatTime(thread.updatedAt)}</span>
            <small>{thread.cwd}</small>
            <p>{thread.modelProvider} · {source} · {threadSource}</p>
            <small>{branch}{thread.parentThreadId ? ` · parent ${thread.parentThreadId.slice(0, 8)}` : ""}</small>
          </button>
        );
      })}
    </aside>
  );
}
