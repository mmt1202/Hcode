import type { AppServerRuntimeController } from "../../app-server/runtimeTypes";
import type { TranscriptItem as TranscriptItemType } from "../threads/threadTypes";
import { TranscriptItem } from "./TranscriptItem";
import { Bug, Code2, SearchCode, Wrench } from "lucide-react";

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
        <p>启动命令：<code>hcode app-server --listen ws://127.0.0.1:4222</code></p>
      </div>
    );
  }

  if (!runtime.selectedThread || runtime.selectedThread.items.length === 0) {
    return <NewSessionWelcome />;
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

function NewSessionWelcome() {
  const suggestions = [
    { icon: SearchCode, label: "探索并理解代码" },
    { icon: Wrench, label: "构建新功能、应用或工具" },
    { icon: Code2, label: "审查代码并提出修改建议" },
    { icon: Bug, label: "修复问题和失败" },
  ];
  return (
    <div className="new-session-welcome">
      <div className="welcome-agent-mark">›_</div>
      <h1>我们该构建什么？</h1>
      <div className="welcome-suggestions">
        {suggestions.map(({ icon: Icon, label }) => <button key={label} type="button"><Icon size={20} /><span>{label}</span></button>)}
      </div>
    </div>
  );
}
