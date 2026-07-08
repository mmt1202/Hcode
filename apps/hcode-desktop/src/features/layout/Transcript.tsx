import type { AppServerRuntimeController } from "../../app-server/runtimeTypes";
import type { TranscriptItem as TranscriptItemType } from "../threads/threadTypes";
import { TranscriptItem } from "./TranscriptItem";

function approvalToTranscriptItem(
  approval: AppServerRuntimeController["pendingApprovals"][number],
): TranscriptItemType {
  return {
    createdAt: Date.now(),
    description: approval.description,
    id: String(approval.id),
    status: "pending",
    title: approval.title,
    type: "approvalRequest",
  };
}

export function Transcript({ runtime }: { runtime: AppServerRuntimeController }) {
  if (runtime.connection.status === "connecting") {
    return <div className="transcript-empty">正在连接真实 app-server：{runtime.connection.url}</div>;
  }

  if (runtime.connection.status === "error") {
    return (
      <div className="transcript-empty transcript-error">
        <h2>无法连接真实 app-server</h2>
        <p>{runtime.connection.errorMessage}</p>
        <p>启动命令：<code>cargo run -p codex-cli --bin codex -- app-server --listen ws://127.0.0.1:4222</code></p>
      </div>
    );
  }

  if (!runtime.threadList || runtime.threadList.data.length === 0) {
    return (
      <div className="transcript-empty">
        <h2>已连接真实 app-server</h2>
        <p>当前没有历史线程。你可以直接在下方输入任务，或先新建一个线程。</p>
      </div>
    );
  }

  if (!runtime.selectedThread) {
    return <div className="transcript-empty">已读取 {runtime.threadList.data.length} 个线程，正在加载线程详情。</div>;
  }

  const approvals = runtime.pendingApprovals.filter(
    (approval) => approval.threadId === runtime.selectedThread?.threadId,
  );
  const items: TranscriptItemType[] = [
    ...runtime.selectedThread.items,
    ...approvals.map(approvalToTranscriptItem),
  ];

  return (
    <div className="transcript">
      {runtime.lastActionError ? (
        <div className="action-error" role="alert">{runtime.lastActionError}</div>
      ) : null}
      <section className="thread-summary">
        <h1>{runtime.selectedThread.title}</h1>
        <p>{runtime.selectedThread.threadId} · {runtime.selectedThread.status ?? "idle"}</p>
      </section>
      {items.length === 0 ? (
        <div className="transcript-empty">该真实线程没有可展示的 turns/items。</div>
      ) : null}
      {items.map((item) => (
        <TranscriptItem
          key={item.id}
          item={item}
          onApprovalDecision={(id, decision) => runtime.answerApproval(id, decision)}
        />
      ))}
    </div>
  );
}
