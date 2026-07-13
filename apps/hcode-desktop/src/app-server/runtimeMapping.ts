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
import type {
  ThreadState,
  TimelineItemSource,
  TranscriptItem,
  TranscriptItemContent,
  UsageStats,
} from "../features/threads/threadTypes";

function stringifyJson(value: unknown) {
  if (value === null || value === undefined) return "";
  if (typeof value === "string") return value;
  try {
    return JSON.stringify(value, null, 2);
  } catch {
    return String(value);
  }
}

function mapExecutionStatus(status: string, success?: boolean | null): "queued" | "running" | "completed" | "failed" {
  if (status === "inProgress" || status === "running") return "running";
  if (status === "completed") return success === false ? "failed" : "completed";
  if (status === "queued" || status === "pending") return "queued";
  return "failed";
}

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

function normalizeItemContent(item: ThreadItem, createdAt = 0): TranscriptItemContent | null {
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
      cwd: item.cwd,
      durationMs: item.durationMs,
      exitCode: item.exitCode,
      id: item.id,
      output: item.aggregatedOutput ?? "",
      status: mapExecutionStatus(item.status),
      type: "commandExecution",
    };
  }
  if (item.type === "plan") {
    return { createdAt, id: item.id, text: item.text, type: "plan" };
  }
  if (item.type === "reasoning") {
    const text = [...item.summary, ...item.content].join("\n");
    return { createdAt, id: item.id, text: text || "Reasoning", type: "reasoning" };
  }
  if (item.type === "fileChange") {
    return {
      createdAt,
      filePath: item.changes[0]?.path ?? "文件变更",
      hunks: item.changes.map((change) => change.diff),
      id: item.id,
      status: item.status,
      type: "diff",
    };
  }
  if (item.type === "mcpToolCall") {
    return {
      createdAt,
      id: item.id,
      input: stringifyJson(item.arguments),
      name: `${item.server}.${item.tool}`,
      output: stringifyJson(item.error ?? item.result),
      status: mapExecutionStatus(item.status),
      durationMs: item.durationMs,
      type: "toolCall",
    };
  }
  if (item.type === "dynamicToolCall") {
    return {
      createdAt,
      id: item.id,
      input: stringifyJson(item.arguments),
      name: item.namespace ? `${item.namespace}.${item.tool}` : item.tool,
      output: stringifyJson(item.contentItems),
      status: mapExecutionStatus(item.status, item.success),
      durationMs: item.durationMs,
      type: "toolCall",
    };
  }
  if (item.type === "collabAgentToolCall") {
    return {
      createdAt,
      id: item.id,
      input: item.prompt ?? "",
      name: `collab.${item.tool}`,
      output: stringifyJson({ agentsStates: item.agentsStates, receiverThreadIds: item.receiverThreadIds }),
      status: mapExecutionStatus(item.status),
      type: "toolCall",
    };
  }
  if (item.type === "subAgentActivity") {
    return {
      createdAt,
      description: `${item.agentPath} · ${item.agentThreadId}`,
      id: item.id,
      status: item.kind,
      title: "Sub-agent activity",
      type: "event",
    };
  }
  if (item.type === "webSearch") {
    return {
      createdAt,
      id: item.id,
      input: item.query,
      name: "web.search",
      output: stringifyJson(item.action),
      status: "completed",
      type: "toolCall",
    };
  }
  if (item.type === "imageView") {
    return { createdAt, description: item.path, id: item.id, status: "view", title: "Image view", type: "event" };
  }
  if (item.type === "imageGeneration") {
    return {
      createdAt,
      id: item.id,
      description: item.savedPath ?? item.result,
      status: item.status,
      title: "Image generation",
      type: "event",
    };
  }
  if (item.type === "sleep") {
    return {
      createdAt,
      description: `${item.durationMs}ms`,
      id: item.id,
      status: "completed",
      title: "Sleep",
      type: "event",
    };
  }
  if (item.type === "enteredReviewMode" || item.type === "exitedReviewMode") {
    return {
      createdAt,
      description: item.review,
      id: item.id,
      status: item.type === "enteredReviewMode" ? "entered" : "exited",
      title: "Review mode",
      type: "event",
    };
  }
  if (item.type === "contextCompaction") {
    return {
      createdAt,
      description: "Context compaction completed for this thread.",
      id: item.id,
      status: "completed",
      title: "Context compaction",
      type: "event",
    };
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

function normalizeTextItem(
  item: ThreadItem,
  createdAt: number,
  context: { threadId: string; turnId: string | null; source: TimelineItemSource },
): TranscriptItem | null {
  const content = normalizeItemContent(item, createdAt);
  if (!content) {
    return null;
  }

  return {
    ...content,
    key: `${context.threadId}:${item.id}`,
    protocolItemId: item.id,
    source: context.source,
    threadId: context.threadId,
    turnId: context.turnId,
  };
}

export function mapThreadItemToTranscriptItem(
  item: ThreadItem,
  context: { threadId: string; turnId: string | null; source?: TimelineItemSource },
): TranscriptItem | null {
  return normalizeTextItem(item, 0, { ...context, source: context.source ?? "snapshot" });
}

function mapTurnItems(turn: Turn, threadId: string, source: TimelineItemSource): TranscriptItem[] {
  const createdAt = turn.startedAt ? turn.startedAt * 1000 : 0;
  return turn.items
    .map((item) => normalizeTextItem(item, createdAt, { source, threadId, turnId: turn.id }))
    .filter((item): item is TranscriptItem => item !== null);
}

export function reconcileTimelineItems(
  currentItems: TranscriptItem[],
  incomingItems: TranscriptItem[],
  scope?: { turnId: string; replaceTurnSnapshot: boolean },
) {
  const incomingKeys = new Set(incomingItems.map((item) => item.key));
  const retained = currentItems.filter((item) => {
    if (incomingKeys.has(item.key)) {
      return false;
    }
    return !(scope?.replaceTurnSnapshot && item.turnId === scope.turnId);
  });
  return [...retained, ...incomingItems].sort((left, right) => left.createdAt - right.createdAt);
}

export function mapThreadToThreadState(thread: Thread): ThreadState {
  const items = thread.turns.flatMap((turn) =>
    turn.items
      .map((item) => normalizeTextItem(item, turn.startedAt ? turn.startedAt * 1000 : 0, {
        source: "snapshot",
        threadId: thread.id,
        turnId: turn.id,
      }))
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
  const mapped = normalizeTextItem(
    notification.item,
    "startedAtMs" in notification ? notification.startedAtMs : notification.completedAtMs,
    {
      source: "notification",
      threadId: notification.threadId,
      turnId: notification.turnId,
    },
  );
  if (!mapped) {
    return thread;
  }
  return { ...thread, items: reconcileTimelineItems(thread.items, [mapped]) };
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
    key: `${thread.threadId}:${clientUserMessageId}`,
    pending: true,
    protocolItemId: null,
    source: "optimistic",
    text,
    threadId: thread.threadId,
    turnId: thread.activeTurnId ?? null,
    type: "userMessage",
  };

  return {
    ...thread,
    items: reconcileTimelineItems(thread.items, [pendingItem]),
  };
}

export function applyTurnStartedNotification(
  thread: ThreadState | null,
  notification: TurnStartedNotification,
) {
  if (!thread || notification.threadId !== thread.threadId) {
    return thread;
  }

  const turnItems = mapTurnItems(notification.turn, notification.threadId, "notification");
  const itemsWithActiveTurn = thread.items.map((item) =>
    item.source === "optimistic" && item.turnId === null
      ? { ...item, turnId: notification.turn.id }
      : item,
  );
  const items = reconcileTimelineItems(itemsWithActiveTurn, turnItems);

  return {
    ...thread,
    activeTurnId: notification.turn.id,
    items,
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

  const completedTurnItems = mapTurnItems(notification.turn, notification.threadId, "snapshot");

  return {
    ...thread,
    activeTurnId: null,
    items: reconcileTimelineItems(thread.items, completedTurnItems, {
      replaceTurnSnapshot: true,
      turnId: notification.turn.id,
    }),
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
    key: `${notification.threadId}:${notification.itemId}`,
    protocolItemId: notification.itemId,
    source: "notification",
    text: notification.delta,
    threadId: notification.threadId,
    turnId: notification.turnId,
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
