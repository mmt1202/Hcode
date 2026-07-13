import { Terminal } from "lucide-react";
import type { TranscriptItem } from "../threads/threadTypes";

type CommandTimelineItem = Extract<TranscriptItem, { type: "commandExecution" }>;

function formatDuration(durationMs?: number | null) {
  if (!durationMs) return null;
  return durationMs < 1000 ? `${durationMs}ms` : `${(durationMs / 1000).toFixed(1)}s`;
}

export function CommandItem({ item }: { item: CommandTimelineItem }) {
  const duration = formatDuration(item.durationMs);
  return (
    <article className={`tool-card timeline-tool status-${item.status}`} data-item-key={item.key}>
      <header><Terminal size={16} /><strong>{item.command}</strong><span>{item.status}</span></header>
      <div className="tool-meta-row">
        {item.cwd ? <small>{item.cwd}</small> : null}
        {item.exitCode !== null && item.exitCode !== undefined ? <small>exit {item.exitCode}</small> : null}
        {duration ? <small>{duration}</small> : null}
      </div>
      {item.output ? <pre>{item.output}</pre> : <p className="timeline-muted">等待命令输出…</p>}
    </article>
  );
}
