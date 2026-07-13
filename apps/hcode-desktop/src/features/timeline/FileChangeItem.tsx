import { FileDiff } from "lucide-react";
import type { TranscriptItem } from "../threads/threadTypes";

type DiffTimelineItem = Extract<TranscriptItem, { type: "diff" }>;

export function FileChangeItem({ item }: { item: DiffTimelineItem }) {
  return (
    <article className="diff-card timeline-diff" data-item-key={item.key}>
      <header><FileDiff size={16} /><strong>{item.filePath}</strong>{item.status ? <span>{item.status}</span> : null}</header>
      <details>
        <summary>{item.hunks.length} 处变更</summary>
        <pre>{item.hunks.join("\n")}</pre>
      </details>
    </article>
  );
}
