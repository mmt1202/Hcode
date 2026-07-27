import { Bot, CheckCircle2, ChevronRight, FilePenLine, FileSearch2, LoaderCircle, XCircle } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { TranscriptItem } from "../layout/TranscriptItem";
import type { TranscriptItem as TranscriptItemType } from "../threads/threadTypes";
import type { ProcessGroupModel } from "./processGrouping";
import type { AppServerRuntimeController } from "../../app-server/runtimeTypes";

function countLabel(group: ProcessGroupModel) {
  const parts: string[] = [];
  if (group.explorationCount > 0) parts.push(`${group.explorationCount} 次探索`);
  if (group.modificationCount > 0) parts.push(`${group.modificationCount} 次修改`);
  if (group.shellCount > 0) parts.push(`${group.shellCount} 个命令`);
  if (group.delegationCount > 0) parts.push(`${group.delegationCount} 次委派`);
  const classified = group.explorationCount + group.modificationCount + group.shellCount + group.delegationCount;
  if (group.toolCount > classified) parts.push(`${group.toolCount - classified} 次工具`);
  if (group.thoughtCount > 0) parts.push(`${group.thoughtCount} 段思考`);
  return parts.join(" · ");
}

type BatchKind = "exploration" | "modification" | "delegation";

type ProcessEntry =
  | { kind: "item"; item: TranscriptItemType }
  | { id: string; items: BatchItem[]; kind: "toolBatch"; batchKind: BatchKind };

type BatchItem = Extract<TranscriptItemType, { type: "toolCall" | "commandExecution" }>;

function isExploration(item: TranscriptItemType): item is BatchItem {
  if (item.type === "toolCall") return item.category === "exploration" || /read|search|find|list|glob|grep|scan|inspect/i.test(item.name);
  return item.type === "commandExecution" && /get-childitem|get-content|select-string|select-object|\b(?:rg|grep|find|ls|dir|cat|type)\b/i.test(item.command);
}

function batchKind(item: TranscriptItemType): BatchKind | null {
  if (isExploration(item)) return "exploration";
  if (item.type !== "toolCall") return null;
  if (item.category === "modification") return "modification";
  if (item.category === "subAgent") return "delegation";
  return null;
}

function compactProcessItems(items: TranscriptItemType[]): ProcessEntry[] {
  const result: ProcessEntry[] = [];
  for (const item of items) {
    const kind = batchKind(item);
    if (!kind || (kind !== "exploration" && item.type !== "toolCall")) {
      result.push({ item, kind: "item" });
      continue;
    }
    const previous = result.at(-1);
    if (previous?.kind === "toolBatch" && previous.batchKind === kind) previous.items.push(item);
    else result.push({ id: `${item.key}:batch`, items: [item], kind: "toolBatch", batchKind: kind });
  }
  return result;
}

function toolBatchSummary(entry: Extract<ProcessEntry, { kind: "toolBatch" }>) {
  if (entry.batchKind !== "exploration") return `${entry.items.length} 次${entry.batchKind === "modification" ? "文件操作" : "子 Agent 调用"}`;
  let reads = 0;
  let searches = 0;
  let scans = 0;
  for (const item of entry.items) {
    const value = item.type === "toolCall" ? item.name : item.command;
    if (/get-content|select-object|\b(?:cat|type|read)\b/i.test(value)) reads += 1;
    else if (/select-string|\b(?:rg|grep|search)\b/i.test(value)) searches += 1;
    else scans += 1;
  }
  return [
    reads ? `${reads} 次读取` : "",
    searches ? `${searches} 次搜索` : "",
    scans ? `${scans} 次扫描` : "",
  ].filter(Boolean).join(" · ");
}

function ToolBatch({ entry, onInspect, runtime }: {
  entry: Extract<ProcessEntry, { kind: "toolBatch" }>;
  onInspect?: (item: TranscriptItemType) => void;
  runtime?: AppServerRuntimeController;
}) {
  const [expanded, setExpanded] = useState(entry.items.some((item) => item.status === "running" || item.status === "failed"));
  const failed = entry.items.filter((item) => item.status === "failed").length;
  const running = entry.items.some((item) => item.status === "running" || item.status === "queued");
  if (entry.items.length === 1) return <TranscriptItem item={entry.items[0]} onInspect={onInspect} runtime={runtime} />;
  const Icon = entry.batchKind === "modification" ? FilePenLine : entry.batchKind === "delegation" ? Bot : FileSearch2;
  const title = entry.batchKind === "modification" ? "修改文件" : entry.batchKind === "delegation" ? "委派子 Agent" : "探索项目";
  return <div className="exploration-run" data-kind={entry.batchKind} data-status={failed ? "failed" : running ? "running" : "completed"}>
    <button aria-expanded={expanded} onClick={() => setExpanded((value) => !value)} type="button">
      {running ? <LoaderCircle className="process-group-spinner" size={13} /> : failed ? <XCircle size={13} /> : <CheckCircle2 size={13} />}
      <Icon size={14} />
      <strong>{title}</strong>
      <span>{toolBatchSummary(entry)}{failed ? ` · ${failed} 次失败` : ""}</span>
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
          {entries.map((entry) => entry.kind === "toolBatch"
            ? <ToolBatch entry={entry} key={entry.id} onInspect={onInspect} runtime={runtime} />
            : <TranscriptItem item={entry.item} key={entry.item.key} onApprovalDecision={onApprovalDecision} onInspect={onInspect} runtime={runtime} />)}
        </div>
      ) : null}
    </section>
  );
}
