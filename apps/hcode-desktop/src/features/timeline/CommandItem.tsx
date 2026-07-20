import type { TranscriptItem } from "../threads/threadTypes";
import type { AppServerRuntimeController } from "../../app-server/runtimeTypes";
import { RotateCcw } from "lucide-react";
import { TerminalOutput } from "./TerminalOutput";

type CommandTimelineItem = Extract<TranscriptItem, { type: "commandExecution" }>;

function formatDuration(durationMs?: number | null) {
  if (!durationMs) return null;
  return durationMs < 1000 ? `${durationMs}ms` : `${(durationMs / 1000).toFixed(1)}s`;
}

export function CommandItem({ item, runtime }: { item: CommandTimelineItem; runtime?: AppServerRuntimeController }) {
  const duration = formatDuration(item.durationMs);
  return (
    <div className="timeline-card-detail timeline-command-detail" data-item-key={item.key}>
      <pre className="timeline-command-source"><code>{item.command}</code></pre>
      <div className="tool-meta-row">
        {item.cwd ? <small>{item.cwd}</small> : null}
        {item.exitCode !== null && item.exitCode !== undefined ? <small>exit {item.exitCode}</small> : null}
        {duration ? <small>{duration}</small> : null}
      </div>
      {item.output ? <TerminalOutput output={item.output} running={item.status === "running"} title={`${item.id}.log`} /> : <p className="timeline-muted">等待命令输出…</p>}
      {item.status === "failed" && runtime ? <button className="timeline-retry-tool" onClick={() => void runtime.runSelectedThreadShellCommand(item.command)} type="button"><RotateCcw size={12} />重新执行命令</button> : null}
    </div>
  );
}
