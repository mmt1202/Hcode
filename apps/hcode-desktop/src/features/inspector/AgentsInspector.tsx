import { Bot, GitFork, UserRound } from "lucide-react";
import type { CSSProperties } from "react";
import type { AppServerRuntimeController } from "../../app-server/runtimeTypes";

export function AgentsInspector({ runtime }: { runtime: AppServerRuntimeController }) {
  const threads = runtime.threadList?.data ?? [];
  const selected = threads.find((thread) => thread.id === runtime.selectedThreadId) ?? runtime.threadRead?.thread ?? null;
  const sessionThreads = selected ? threads.filter((thread) => thread.sessionId === selected.sessionId) : [];
  const byId = new Map(sessionThreads.map((thread) => [thread.id, thread]));

  function depth(threadId: string) {
    let current = byId.get(threadId);
    let value = 0;
    const visited = new Set<string>();
    while (current?.parentThreadId && !visited.has(current.parentThreadId)) {
      visited.add(current.parentThreadId);
      value += 1;
      current = byId.get(current.parentThreadId);
    }
    return value;
  }

  const agents = sessionThreads
    .map((thread) => ({ depth: depth(thread.id), thread }))
    .sort((left, right) => left.depth - right.depth || left.thread.createdAt - right.thread.createdAt);
  const activeCount = agents.filter(({ thread }) => thread.status.type === "active").length;

  return (
    <section className="hcode-panel inspector-list-panel agents-inspector">
      <div className="panel-title-row"><h2>任务树</h2><span>{activeCount} 运行中 / {agents.length}</span></div>
      {!selected ? <p className="integration-note">选择一个真实任务后显示 Agent 树。</p> : null}
      {selected && agents.length === 0 ? <p className="integration-note">app-server 尚未返回当前 session 的任务关系。</p> : null}
      <div className="agent-tree">
        {agents.map(({ depth: itemDepth, thread }) => {
          const isSubAgent = Boolean(thread.parentThreadId);
          const label = thread.agentNickname ?? thread.name ?? (thread.preview || (isSubAgent ? "子 Agent" : "主任务"));
          return (
            <button
              type="button"
              aria-pressed={thread.id === runtime.selectedThreadId}
              key={thread.id}
              onClick={() => void runtime.selectThread(thread.id)}
              style={{ "--agent-depth": itemDepth } as CSSProperties}
            >
              <span className="agent-tree-icon">{isSubAgent ? <Bot size={15} /> : thread.forkedFromId ? <GitFork size={15} /> : <UserRound size={15} />}</span>
              <span className="agent-tree-copy"><strong>{label}</strong><small>{thread.agentRole ?? (isSubAgent ? "sub-agent" : thread.forkedFromId ? "fork" : "main")} · {thread.status.type}</small></span>
              <span className={`agent-status-dot ${thread.status.type}`} />
            </button>
          );
        })}
      </div>
    </section>
  );
}
