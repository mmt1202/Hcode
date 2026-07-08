import type { AppServerRuntimeController } from "../../app-server/runtimeTypes";
import { Plus } from "lucide-react";

function formatTime(seconds: number) {
  return new Intl.DateTimeFormat("zh-CN", {
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    month: "2-digit",
  }).format(new Date(seconds * 1000));
}

export function ThreadList({ runtime }: { runtime: AppServerRuntimeController }) {
  const threads = runtime.threadList?.data ?? [];

  return (
    <aside className="thread-list" aria-label="真实线程列表">
      <header>
        <span>Threads</span>
        <div className="thread-list-actions">
          <button type="button" onClick={() => void runtime.startThread()} aria-label="新建线程">
            <Plus size={14} />
          </button>
          <button type="button" onClick={runtime.refresh}>刷新</button>
        </div>
      </header>
      {threads.length === 0 ? <p>没有真实历史线程</p> : null}
      {threads.map((thread) => (
        <button
          key={thread.id}
          type="button"
          aria-pressed={runtime.selectedThreadId === thread.id}
          onClick={() => void runtime.selectThread(thread.id)}
        >
          <strong>{(thread.name ?? thread.preview) || "未命名线程"}</strong>
          <span>{thread.modelProvider} · {thread.status.type} · {formatTime(thread.updatedAt)}</span>
        </button>
      ))}
    </aside>
  );
}
