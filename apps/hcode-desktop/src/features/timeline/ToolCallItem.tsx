import { GitPullRequest, Wrench } from "lucide-react";
import type { TranscriptItem } from "../threads/threadTypes";

type ToolTimelineItem = Extract<TranscriptItem, { type: "toolCall" | "event" }>;

export function ToolCallItem({ item }: { item: ToolTimelineItem }) {
  if (item.type === "event") {
    return (
      <article className="event-card timeline-event" data-item-key={item.key}>
        <header><GitPullRequest size={15} /><strong>{item.title}</strong><span>{item.status}</span></header>
        <p>{item.description}</p>
      </article>
    );
  }

  return (
    <article className={`tool-card tool-call-card timeline-tool status-${item.status}`} data-item-key={item.key}>
      <header><Wrench size={16} /><strong>{item.name}</strong><span>{item.status}</span></header>
      {item.input ? <details><summary>输入</summary><pre>{item.input}</pre></details> : null}
      {item.output ? <details open={item.status === "failed"}><summary>输出</summary><pre>{item.output}</pre></details> : null}
    </article>
  );
}
