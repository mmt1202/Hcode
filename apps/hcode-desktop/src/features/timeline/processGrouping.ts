import type { TranscriptItem } from "../threads/threadTypes";

export interface ProcessGroupModel {
  id: string;
  items: TranscriptItem[];
  label: "已探索" | "已修改" | "已执行" | "已委派" | "已工作" | "正在工作" | "工作失败";
  status: "completed" | "failed" | "running";
  thoughtCount: number;
  toolCount: number;
  explorationCount: number;
  modificationCount: number;
  shellCount: number;
  delegationCount: number;
  turnId: string;
}

export type TranscriptPresentationEntry =
  | { kind: "item"; item: TranscriptItem }
  | { kind: "processGroup"; group: ProcessGroupModel };

function isProcessItem(item: TranscriptItem) {
  return item.type === "reasoning"
    || (item.type === "agentMessage" && item.phase === "commentary")
    || item.type === "plan"
    || item.type === "commandExecution"
    || item.type === "toolCall"
    || item.type === "event";
}

function isRunning(item: TranscriptItem) {
  return (item.type === "commandExecution" || item.type === "toolCall")
    && (item.status === "queued" || item.status === "running");
}

function isFailed(item: TranscriptItem) {
  if (item.type === "commandExecution" || item.type === "toolCall") return item.status === "failed";
  return item.type === "event" && (item.status === "failed" || item.status === "error");
}

function isExplorationTool(item: TranscriptItem) {
  if (item.type === "commandExecution") {
    return /get-childitem|get-content|select-string|select-object|\b(?:rg|grep|find|ls|dir|cat|type)\b/i.test(item.command);
  }
  if (item.type !== "toolCall") return false;
  if (item.category === "exploration") return true;
  return /(^|[_-])(read|search|find|list|glob|grep|inspect|explore)([_-]|$)/i.test(item.name);
}

function processKind(item: TranscriptItem): "thought" | "exploration" | "modification" | "shell" | "delegation" | "other" {
  if (item.type === "reasoning" || (item.type === "agentMessage" && item.phase === "commentary") || item.type === "plan") return "thought";
  if (item.type === "commandExecution") return isExplorationTool(item) ? "exploration" : "shell";
  if (item.type !== "toolCall") return "other";
  if (isExplorationTool(item)) return "exploration";
  if (item.category === "modification") return "modification";
  if (item.category === "shell") return "shell";
  if (item.category === "subAgent") return "delegation";
  return "other";
}

function createProcessGroup(turnId: string, index: number, items: TranscriptItem[]): ProcessGroupModel {
  const running = items.some(isRunning);
  const failed = items.some(isFailed);
  const toolItems = items.filter((item) => item.type === "toolCall" || item.type === "commandExecution");
  const kinds = toolItems.map(processKind);
  const explorationCount = kinds.filter((kind) => kind === "exploration").length;
  const modificationCount = kinds.filter((kind) => kind === "modification").length;
  const shellCount = kinds.filter((kind) => kind === "shell").length;
  const delegationCount = kinds.filter((kind) => kind === "delegation").length;
  const nonEmptyKinds = [
    explorationCount ? "exploration" : null,
    modificationCount ? "modification" : null,
    shellCount ? "shell" : null,
    delegationCount ? "delegation" : null,
    kinds.some((kind) => kind === "other") ? "other" : null,
  ].filter(Boolean);
  const completedLabel = nonEmptyKinds.length !== 1
    ? "已工作"
    : explorationCount ? "已探索"
    : modificationCount ? "已修改"
    : shellCount ? "已执行"
    : delegationCount ? "已委派"
    : "已工作";
  return {
    id: `${turnId}:process:${index}`,
    items,
    label: failed ? "工作失败" : running ? "正在工作" : completedLabel,
    status: failed ? "failed" : running ? "running" : "completed",
    thoughtCount: items.filter((item) => item.type === "reasoning" || (item.type === "agentMessage" && item.phase === "commentary")).length,
    toolCount: toolItems.length,
    explorationCount,
    modificationCount,
    shellCount,
    delegationCount,
    turnId,
  };
}

export function groupTranscriptItems(items: readonly TranscriptItem[]): TranscriptPresentationEntry[] {
  const entries: TranscriptPresentationEntry[] = [];
  let pending: TranscriptItem[] = [];
  let pendingTurnId: string | null = null;
  let processIndexByTurn = new Map<string, number>();

  const flush = () => {
    if (pending.length === 0 || !pendingTurnId) return;
    const index = processIndexByTurn.get(pendingTurnId) ?? 0;
    entries.push({ kind: "processGroup", group: createProcessGroup(pendingTurnId, index, pending) });
    processIndexByTurn.set(pendingTurnId, index + 1);
    pending = [];
    pendingTurnId = null;
  };

  for (const item of items) {
    if (isProcessItem(item) && item.turnId) {
      if (pendingTurnId && pendingTurnId !== item.turnId) flush();
      pendingTurnId = item.turnId;
      pending.push(item);
      continue;
    }
    flush();
    entries.push({ kind: "item", item });
  }
  flush();
  return entries;
}
