import { CheckCircle2, FileDiff, LockKeyhole, Terminal } from "lucide-react";
import type { TranscriptItem as TranscriptItemType } from "../threads/threadTypes";

export function TranscriptItem({
  item,
  onApprovalDecision,
}: {
  item: TranscriptItemType;
  onApprovalDecision?: (id: string, decision: "accept" | "decline") => void;
}) {
  if (item.type === "commandExecution") {
    return (
      <article className="tool-card">
        <header>
          <Terminal size={16} />
          <strong>{item.command}</strong>
          <span>{item.status}</span>
        </header>
        <pre>{item.output}</pre>
      </article>
    );
  }
  if (item.type === "approvalRequest") {
    return (
      <article className="approval-card">
        <header>
          <LockKeyhole size={16} />
          <strong>{item.title}</strong>
          <span>{item.status}</span>
        </header>
        <p>{item.description}</p>
        <div className="approval-actions">
          <button type="button" onClick={() => onApprovalDecision?.(item.id, "accept")}>允许</button>
          <button type="button" onClick={() => onApprovalDecision?.(item.id, "decline")}>拒绝</button>
        </div>
      </article>
    );
  }
  if (item.type === "diff") {
    return (
      <article className="diff-card">
        <header>
          <FileDiff size={16} />
          <strong>{item.filePath}</strong>
        </header>
        <pre>{item.hunks.join("\n")}</pre>
      </article>
    );
  }
  return (
    <article className={`message ${item.type}`}>
      <header>
        <CheckCircle2 size={15} />
        <span>{item.type === "userMessage" ? "你" : "HCode"}</span>
        {item.type === "userMessage" && item.pending ? <small>sending</small> : null}
      </header>
      <p>{item.text}</p>
    </article>
  );
}
