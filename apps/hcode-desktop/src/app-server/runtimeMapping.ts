import type { AgentMessageDeltaNotification } from "../generated/app-server/v2/AgentMessageDeltaNotification";
import type { CommandExecutionOutputDeltaNotification } from "../generated/app-server/v2/CommandExecutionOutputDeltaNotification";
import type { ItemCompletedNotification } from "../generated/app-server/v2/ItemCompletedNotification";
import type { ItemStartedNotification } from "../generated/app-server/v2/ItemStartedNotification";
import type { ThreadNameUpdatedNotification } from "../generated/app-server/v2/ThreadNameUpdatedNotification";
import type { ThreadSettingsUpdatedNotification } from "../generated/app-server/v2/ThreadSettingsUpdatedNotification";
import type { ThreadStatusChangedNotification } from "../generated/app-server/v2/ThreadStatusChangedNotification";
import type { ThreadTokenUsageUpdatedNotification } from "../generated/app-server/v2/ThreadTokenUsageUpdatedNotification";
import type { Thread } from "../generated/app-server/v2/Thread";
import type { ThreadItem } from "../generated/app-server/v2/ThreadItem";
import type { Turn } from "../generated/app-server/v2/Turn";
import type { TurnCompletedNotification } from "../generated/app-server/v2/TurnCompletedNotification";
import type { TurnStartedNotification } from "../generated/app-server/v2/TurnStartedNotification";
import type { ThreadState, TranscriptItem, UsageStats } from "../features/threads/threadTypes";

function emptyUsage(): UsageStats {
  return {
    cacheReadTokens: 0,
    cacheWriteTokens: 0,
    completionTokens: 0,
    contextWindow: 0,
    promptTokens: 0,
    reasoningTokens: 0,
    totalCostUsd: 0,
  };
}

function normalizeTextItem(item: ThreadItem, createdAt = 0): TranscriptItem | null {
  if (item.type === "agentMessage") {
    return { createdAt, id: item.id, text: item.text, type: "agentMessage" };
  }
  if (item.type === "userMessage") {
    const text = item.content
      .filter((entry) => entry.type === "text")
      .map((entry) => entry.text)
      .join("\n");
    return { createdAt, id: item.clientId ?? item.id, text, type: "userMessage" };
  }
  if (item.type === "commandExecution") {
    return {
      command: item.command,
      createdAt,
      id: item.id,
      output: item.aggregatedOutput ?? "",
      status:
        item.status === "inProgress"
          ? "running"
          : item.status === "completed"
            ? "completed"
            : item.status === "declined"
              ? "failed"
            : "failed",
      type: "commandExecution",
    };
  }
  if (item.type === "plan") {
    return { createdAt, id: item.id, text: item.text, type: "agentMessage" };
  }
  if (item.type === "reasoning") {
    const text = [...item.summary, ...item.content].join("\n");
    return { createdAt, id: item.id, text: text || "Reasoning", type: "agentMessage" };
  }
  if (item.type === "fileChange") {
    return {
      createdAt,
      filePath: item.changes[0]?.path ?? "文件变更",
      hunks: item.changes.map((change) => change.diff),
      id: item.id,
      type: "diff",
    };
  }
  if (item.type === "mcpToolCall") {
    return {
      command: `${item.server}.${item.tool}`,
      createdAt,
      id: item.id,
      output: item.error ? JSON.stringify(item.error, null, 2) : JSON.stringify(item.result ?? item.arguments, null, 2),
      status: item.status === "completed" ? "completed" : item.status === "failed" ? "failed" : "running",
      type: "commandExecution",
    };
  }
  if (item.type === "dynamicToolCall") {
    return {
      command: item.namespace ? `${item.namespace}.${item.tool}` : item.tool,
      createdAt,
      id: item.id,
      output: JSON.stringify(item.contentItems ?? item.arguments, null, 2),
      status: item.status === "completed" ? "completed" : item.success === false ? "failed" : "running",
      type: "commandExecution",
    };
  }
  if (item.type === "webSearch") {
    return {
      command: `web search: ${item.query}`,
      createdAt,
      id: item.id,
      output: item.action ? JSON.stringify(item.action, null, 2) : "",
      status: "completed",
      type: "commandExecution",
    };
  }
  if (item.type === "imageView") {
    return { createdAt, id: item.id, text: `查看图片：${item.path}`, type: "agentMessage" };
  }
  if (item.type === "imageGeneration") {
    return {
      createdAt,
      id: item.id,
      text: `图片生成 ${item.status}: ${item.savedPath ?? item.result}`,
      type: "agentMessage",
    };
  }
  if (item.type === "sleep") {
    return {
      command: `sleep ${item.durationMs}ms`,
      createdAt,
      id: item.id,
      output: "",
      status: "completed",
      type: "commandExecution",
    };
  }
  if (item.type === "contextCompaction") {
    return { createdAt, id: item.id, text: "上下文已压缩", type: "agentMessage" };
  }
  if (item.type === "hookPrompt") {
    return {
      createdAt,
      id: item.id,
      text: item.fragments.map((fragment) => fragment.text).join("\n"),
      type: "agentMessage",
    };
  }
  return null;
}

export function mapThreadItemToTranscriptItem(item: ThreadItem): TranscriptItem | null {
  return normalizeTextItem(item);
}

function mapTurnItems(turn: Turn): TranscriptItem[] {
  const createdAt = turn.startedAt ? turn.startedAt * 1000 : 0;
  return turn.items
    .map((item) => normalizeTextItem(item, createdAt))
    .filter((item): item is TranscriptItem => item !== null);
}

function mergeTranscriptItems(
  currentItems: TranscriptItem[],
  incomingItems: TranscriptItem[],
) {
  const incomingIds = new Set(incomingItems.map((item) => item.id));
  return [
    ...currentItems.filter((item) => !incomingIds.has(item.id)),
    ...incomingItems,
  ];
}

export function mapThreadToThreadState(thread: Thread): ThreadState {
  const items = thread.turns.flatMap((turn) =>
    turn.items
      .map((item) => normalizeTextItem(item, turn.startedAt ? turn.startedAt * 1000 : 0))
      .filter((item): item is TranscriptItem => item !== null),
  );

  return {
    activeTurnId: thread.turns.find((turn) => turn.status === "inProgress")?.id ?? null,
    cwd: thread.cwd,
    items,
    modelProvider: thread.modelProvider,
    status: thread.status.type,
    threadId: thread.id,
    title: (thread.name ?? thread.preview) || "未命名线程",
    usage: emptyUsage(),
  };
}

export function applyTokenUsageNotification(
  thread: ThreadState | null,
  notification: ThreadTokenUsageUpdatedNotification,
) {
  if (!thread || notification.threadId !== thread.threadId) {
    return thread;
  }

  return {
    ...thread,
    usage: {
      cacheReadTokens: notification.tokenUsage.total.cachedInputTokens,
      cacheWriteTokens: 0,
      completionTokens: notification.tokenUsage.total.outputTokens,
      contextWindow: notification.tokenUsage.modelContextWindow ?? 0,
      promptTokens: notification.tokenUsage.total.inputTokens,
      reasoningTokens: notification.tokenUsage.total.reasoningOutputTokens,
      totalCostUsd: thread.usage.totalCostUsd,
    },
  };
}

export function appendOrReplaceItem(
  thread: ThreadState | null,
  notification: ItemStartedNotification | ItemCompletedNotification,
) {
  if (!thread || notification.threadId !== thread.threadId) {
    return thread;
  }
  const mapped = normalizeTextItem(notification.item);
  if (!mapped) {
    return thread;
  }
  return { ...thread, items: mergeTranscriptItems(thread.items, [mapped]) };
}

export function appendPendingUserMessage(
  thread: ThreadState | null,
  clientUserMessageId: string,
  text: string,
) {
  if (!thread) {
    return thread;
  }

  const pendingItem: TranscriptItem = {
    createdAt: Date.now(),
    id: clientUserMessageId,
    pending: true,
    text,
    type: "userMessage",
  };

  return {
    ...thread,
    items: mergeTranscriptItems(thread.items, [pendingItem]),
  };
}

export function applyTurnStartedNotification(
  thread: ThreadState | null,
  notification: TurnStartedNotification,
) {
  if (!thread || notification.threadId !== thread.threadId) {
    return thread;
  }

  return {
    ...thread,
    activeTurnId: notification.turn.id,
    items: mergeTranscriptItems(thread.items, mapTurnItems(notification.turn)),
    status: "active",
  };
}

export function applyTurnCompletedNotification(
  thread: ThreadState | null,
  notification: TurnCompletedNotification,
) {
  if (!thread || notification.threadId !== thread.threadId) {
    return thread;
  }

  return {
    ...thread,
    activeTurnId: null,
    items: mergeTranscriptItems(thread.items, mapTurnItems(notification.turn)),
    status: notification.turn.status === "inProgress" ? "active" : "idle",
  };
}

export function applyThreadStatusNotification(
  thread: ThreadState | null,
  notification: ThreadStatusChangedNotification,
) {
  if (!thread || notification.threadId !== thread.threadId) {
    return thread;
  }

  return { ...thread, status: notification.status.type };
}

export function applyThreadNameNotification(
  thread: ThreadState | null,
  notification: ThreadNameUpdatedNotification,
) {
  if (!thread || notification.threadId !== thread.threadId) {
    return thread;
  }

  return { ...thread, title: notification.threadName ?? thread.title };
}

export function applyThreadSettingsNotification(
  thread: ThreadState | null,
  notification: ThreadSettingsUpdatedNotification,
) {
  if (!thread || notification.threadId !== thread.threadId) {
    return thread;
  }

  return {
    ...thread,
    cwd: notification.threadSettings.cwd,
    modelProvider: notification.threadSettings.modelProvider,
  };
}

export function appendAgentDelta(
  thread: ThreadState | null,
  notification: AgentMessageDeltaNotification,
) {
  if (!thread || notification.threadId !== thread.threadId) {
    return thread;
  }
  const existing = thread.items.find((item) => item.id === notification.itemId);
  if (existing?.type === "agentMessage") {
    return {
      ...thread,
      items: thread.items.map((item) =>
        item.id === notification.itemId && item.type === "agentMessage"
          ? { ...item, text: `${item.text}${notification.delta}` }
          : item,
      ),
    };
  }

  const deltaItem: TranscriptItem = {
    createdAt: 0,
    id: notification.itemId,
    text: notification.delta,
    type: "agentMessage",
  };

  return {
    ...thread,
    items: [...thread.items, deltaItem],
  };
}

export function appendCommandDelta(
  thread: ThreadState | null,
  notification: CommandExecutionOutputDeltaNotification,
) {
  if (!thread || notification.threadId !== thread.threadId) {
    return thread;
  }
  return {
    ...thread,
    items: thread.items.map((item) =>
      item.id === notification.itemId && item.type === "commandExecution"
        ? { ...item, output: `${item.output}${notification.delta}` }
        : item,
    ),
  };
}
