import { Brain, CheckCircle2, FileDiff, GitPullRequest, LockKeyhole, Route, Terminal, Wrench } from "lucide-react";
import type { TranscriptItem as TranscriptItemType } from "../threads/threadTypes";

function formatDuration(durationMs?: number | null) {
  if (!durationMs) return null;
  if (durationMs < 1000) return `${durationMs}ms`;
  return `${(durationMs / 1000).toFixed(1)}s`;
}

export function TranscriptItem({
  item,
  onApprovalDecision,
}: {
  item: TranscriptItemType;
  onApprovalDecision?: (id: string, decision: "accept" | "decline") => void;
}) {
  if (item.type === "commandExecution") {
    const duration = formatDuration(item.durationMs);
    return (
      <article className="tool-card">
        <header>
          <Terminal size={16} />
          <strong>{item.command}</strong>
          <span>{item.status}</span>
        </header>
        <div className="tool-meta-row">
          {item.cwd ? <small>{item.cwd}</small> : null}
          {item.exitCode !== null && item.exitCode !== undefined ? <small>exit {item.exitCode}</small> : null}
          {duration ? <small>{duration}</small> : null}
        </div>
        <pre>{item.output}</pre>
      </article>
    );
  }
  if (item.type === "toolCall") {
    const duration = formatDuration(item.durationMs);
    return (
      <article className="tool-card tool-call-card">
        <header>
          <Wrench size={16} />
          <strong>{item.name}</strong>
          <span>{item.status}</span>
        </header>
        <div className="tool-meta-row">
          {duration ? <small>{duration}</small> : null}
        </div>
        {item.input ? <pre>{item.input}</pre> : null}
        {item.output ? <pre>{item.output}</pre> : null}
      </article>
    );
  }
  if (item.type === "reasoning") {
    return (
      <article className="message reasoning-card">
        <header>
          <Brain size={15} />
          <span>Reasoning</span>
        </header>
        <p>{item.text}</p>
      </article>
    );
  }
  if (item.type === "plan") {
    return (
      <article className="message plan-card">
        <header>
          <Route size={15} />
          <span>Plan</span>
        </header>
        <p>{item.text}</p>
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
          {item.status ? <span>{item.status}</span> : null}
        </header>
        <pre>{item.hunks.join("\n")}</pre>
      </article>
    );
  }
  if (item.type === "event") {
    return (
      <article className="event-card">
        <header>
          <GitPullRequest size={15} />
          <strong>{item.title}</strong>
          <span>{item.status}</span>
        </header>
        <p>{item.description}</p>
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
