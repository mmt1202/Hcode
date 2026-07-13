import { LockKeyhole } from "lucide-react";
import type { TranscriptItem } from "../threads/threadTypes";

type ApprovalTimelineItem = Extract<TranscriptItem, { type: "approvalRequest" }>;

export function ApprovalItem({ item, onDecision }: {
  item: ApprovalTimelineItem;
  onDecision?: (id: string, decision: "accept" | "decline") => void;
}) {
  return (
    <article className="approval-card timeline-approval" data-item-key={item.key}>
      <header><LockKeyhole size={16} /><strong>{item.title}</strong><span>{item.status}</span></header>
      <p>{item.description}</p>
      {item.error ? <p className="approval-error" role="alert">{item.error}</p> : null}
      <div className="approval-actions">
        <button disabled={item.status === "submitting"} type="button" onClick={() => onDecision?.(item.id, "accept")}>{item.status === "submitting" ? "提交中…" : "允许"}</button>
        <button disabled={item.status === "submitting"} type="button" onClick={() => onDecision?.(item.id, "decline")}>拒绝</button>
      </div>
    </article>
  );
}
