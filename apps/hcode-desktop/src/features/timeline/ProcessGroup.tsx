import { CheckCircle2, ChevronRight, FileSearch2, LoaderCircle, XCircle } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { TranscriptItem } from "../layout/TranscriptItem";
import type { TranscriptItem as TranscriptItemType } from "../threads/threadTypes";
import type { ProcessGroupModel } from "./processGrouping";
import type { AppServerRuntimeController } from "../../app-server/runtimeTypes";

function countLabel(group: ProcessGroupModel) {
  const parts: string[] = [];
  if (group.toolCount > 0) parts.push(`${group.toolCount} 次工具调用`);
  if (group.thoughtCount > 0) parts.push(`${group.thoughtCount} 段思考`);
  return parts.join(" · ");
}

type ProcessEntry =
  | { kind: "item"; item: TranscriptItemType }
  | { id: string; items: ExplorationItem[]; kind: "explorationRun"; name: string };

type ExplorationItem = Extract<TranscriptItemType, { type: "toolCall" | "commandExecution" }>;

function explorationName(item: ExplorationItem) {
  const value = item.type === "toolCall" ? item.name : item.command;
  if (/get-childitem|\b(?:ls|dir|find)\b|list|glob|scan/i.test(value)) return "扫描目录";
  if (/get-content|select-object|\b(?:cat|type|read)\b/i.test(value)) return "读取文件";
  if (/select-string|\b(?:rg|grep|search)\b/i.test(value)) return "搜索代码";
  return item.type === "toolCall" ? item.name : "探索项目";
}

function isExploration(item: TranscriptItemType): item is ExplorationItem {
  if (item.type === "toolCall") return item.category === "exploration" || /read|search|find|list|glob|grep|scan|inspect/i.test(item.name);
  return item.type === "commandExecution" && /get-childitem|get-content|select-string|select-object|\b(?:rg|grep|find|ls|dir|cat|type)\b/i.test(item.command);
}

function compactProcessItems(items: TranscriptItemType[]): ProcessEntry[] {
  const result: ProcessEntry[] = [];
  for (const item of items) {
    if (!isExploration(item)) {
      result.push({ item, kind: "item" });
      continue;
    }
    const name = explorationName(item);
    const previous = result.at(-1);
    if (previous?.kind === "explorationRun" && previous.name === name) previous.items.push(item);
    else result.push({ id: `${item.key}:run`, items: [item], kind: "explorationRun", name });
  }
  return result;
}

function ExplorationRun({ entry, onInspect, runtime }: {
  entry: Extract<ProcessEntry, { kind: "explorationRun" }>;
  onInspect?: (item: TranscriptItemType) => void;
  runtime?: AppServerRuntimeController;
}) {
  const [expanded, setExpanded] = useState(entry.items.some((item) => item.status === "running" || item.status === "failed"));
  const failed = entry.items.filter((item) => item.status === "failed").length;
  const running = entry.items.some((item) => item.status === "running" || item.status === "queued");
  if (entry.items.length === 1) return <TranscriptItem item={entry.items[0]} onInspect={onInspect} runtime={runtime} />;
  return <div className="exploration-run" data-status={failed ? "failed" : running ? "running" : "completed"}>
    <button aria-expanded={expanded} onClick={() => setExpanded((value) => !value)} type="button">
      {running ? <LoaderCircle className="process-group-spinner" size={13} /> : failed ? <XCircle size={13} /> : <CheckCircle2 size={13} />}
      <FileSearch2 size={14} />
      <strong>{entry.name}</strong>
      <span>{entry.items.length} 次同类探索{failed ? ` · ${failed} 次失败` : ""}</span>
      <ChevronRight size={13} />
    </button>
    {expanded ? <div className="exploration-run-items">{entry.items.map((item) => <TranscriptItem item={item} key={item.key} onInspect={onInspect} runtime={runtime} />)}</div> : null}
  </div>;
}

export function ProcessGroup({ group, onApprovalDecision, onInspect, runtime }: {
  group: ProcessGroupModel;
  runtime?: AppServerRuntimeController;
  onApprovalDecision?: (id: string, decision: "accept" | "decline") => void;
  onInspect?: (item: TranscriptItemType) => void;
}) {
  const [expanded, setExpanded] = useState(group.status !== "completed");
  const manuallyChanged = useRef(false);
  const wasRunning = useRef(group.status === "running");

  useEffect(() => {
    if (group.status === "running" && !manuallyChanged.current) setExpanded(true);
    if (wasRunning.current && group.status === "completed" && !manuallyChanged.current) setExpanded(false);
    wasRunning.current = group.status === "running";
  }, [group.status]);

  const summary = countLabel(group);
  const entries = compactProcessItems(group.items);
  return (
    <section className="process-group" data-status={group.status} data-testid={`process-group-${group.id}`}>
      <button
        aria-expanded={expanded}
        aria-label={`${expanded ? "收起" : "展开"} ${group.label}`}
        className="process-group-header"
        onClick={() => {
          manuallyChanged.current = true;
          setExpanded((value) => !value);
        }}
        type="button"
      >
        {group.status === "running" ? <LoaderCircle className="process-group-spinner" size={14} /> : null}
        <strong>{group.label}</strong>
        {summary ? <span>{summary}</span> : null}
        <ChevronRight className="process-group-chevron" size={14} />
      </button>
      {expanded ? (
        <div className="process-group-content">
          {entries.map((entry) => entry.kind === "explorationRun"
            ? <ExplorationRun entry={entry} key={entry.id} onInspect={onInspect} runtime={runtime} />
            : <TranscriptItem item={entry.item} key={entry.item.key} onApprovalDecision={onApprovalDecision} onInspect={onInspect} runtime={runtime} />)}
        </div>
      ) : null}
    </section>
  );
}
