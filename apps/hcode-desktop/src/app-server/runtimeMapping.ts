import type { AgentMessageDeltaNotification } from "../generated/app-server/v2/AgentMessageDeltaNotification";
import type { CommandExecutionOutputDeltaNotification } from "../generated/app-server/v2/CommandExecutionOutputDeltaNotification";
import type { ItemCompletedNotification } from "../generated/app-server/v2/ItemCompletedNotification";
import type { ItemStartedNotification } from "../generated/app-server/v2/ItemStartedNotification";
import type { FileChangePatchUpdatedNotification } from "../generated/app-server/v2/FileChangePatchUpdatedNotification";
import type { McpToolCallProgressNotification } from "../generated/app-server/v2/McpToolCallProgressNotification";
import type { ThreadNameUpdatedNotification } from "../generated/app-server/v2/ThreadNameUpdatedNotification";
import type { ThreadSettingsUpdatedNotification } from "../generated/app-server/v2/ThreadSettingsUpdatedNotification";
import type { ThreadStatusChangedNotification } from "../generated/app-server/v2/ThreadStatusChangedNotification";
import type { ThreadTokenUsageUpdatedNotification } from "../generated/app-server/v2/ThreadTokenUsageUpdatedNotification";
import type { Thread } from "../generated/app-server/v2/Thread";
import type { ThreadItem } from "../generated/app-server/v2/ThreadItem";
import type { Turn } from "../generated/app-server/v2/Turn";
import type { TurnCompletedNotification } from "../generated/app-server/v2/TurnCompletedNotification";
import type { TurnStartedNotification } from "../generated/app-server/v2/TurnStartedNotification";
import type { TurnStatus } from "../generated/app-server/v2/TurnStatus";
import type {
  ThreadState,
  TimelineAttachment,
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

function classifyDynamicTool(namespace: string | null, tool: string) {
  const value = `${namespace ?? ""}.${tool}`;
  if (/skill/i.test(value)) return "skill" as const;
  if (/(?:sub.?agent|delegate|spawn|task|research|review)/i.test(value)) return "subAgent" as const;
  if (/(?:^|[._-])(?:read|search|find|list|glob|grep|scan|inspect|explore)(?:$|[._-])/i.test(value)) return "exploration" as const;
  if (/(?:^|[._-])(?:write|edit|patch|apply|delete|remove|move|rename|replace|notebook)(?:$|[._-])/i.test(value)) return "modification" as const;
  if (/(?:^|[._-])(?:bash|shell|exec|command|terminal|process)(?:$|[._-])/i.test(value)) return "shell" as const;
  return "generic" as const;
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
    return { createdAt, id: item.id, phase: item.phase, text: item.text, type: "agentMessage" };
  }
  if (item.type === "userMessage") {
    const text = item.content
      .filter((entry) => entry.type === "text")
      .map((entry) => entry.text)
      .join("\n");
    const attachments: TimelineAttachment[] = item.content.flatMap<TimelineAttachment>((entry) => {
      if (entry.type === "text") return [];
      if (entry.type === "image") return [{ kind: "image" as const, label: "远程图片", source: entry.url }];
      if (entry.type === "localImage") return [{ kind: "localImage" as const, label: pathLabel(entry.path), source: entry.path }];
      return [{ kind: entry.type, label: entry.name, source: entry.path }];
    });
    return { attachments: attachments.length > 0 ? attachments : undefined, createdAt, id: item.clientId ?? item.id, text, type: "userMessage" };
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
      category: "mcp" as const,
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
      category: classifyDynamicTool(item.namespace, item.tool),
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
      category: "subAgent" as const,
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
      title: item.kind === "started" ? "子 Agent 已启动" : item.kind === "interrupted" ? "子 Agent 已中断" : "子 Agent 有新进展",
      type: "event",
    };
  }
  if (item.type === "webSearch") {
    return {
      category: "web" as const,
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
    return { attachment: { kind: "localImage", label: pathLabel(item.path), source: item.path }, createdAt, description: item.path, id: item.id, status: "view", title: "查看图片", type: "event" };
  }
  if (item.type === "imageGeneration") {
    const imageSource = item.savedPath ?? (item.result ? `data:image/png;base64,${item.result.trim()}` : "");
    return {
      attachment: imageSource ? { kind: /^(?:https?:|data:|blob:)/.test(imageSource) ? "image" : "localImage", label: pathLabel(imageSource), source: imageSource } : undefined,
      createdAt,
      id: item.id,
      description: item.savedPath ?? item.result,
      status: item.status,
      title: "生成图片",
      type: "event",
    };
  }
  if (item.type === "sleep") {
    return {
      createdAt,
      description: `${item.durationMs}ms`,
      id: item.id,
      status: "completed",
      title: "等待后继续",
      type: "event",
    };
  }
  if (item.type === "enteredReviewMode" || item.type === "exitedReviewMode") {
    return {
      createdAt,
      description: item.review,
      id: item.id,
      status: item.type === "enteredReviewMode" ? "entered" : "exited",
      title: item.type === "enteredReviewMode" ? "进入 Review" : "完成 Review",
      type: "event",
    };
  }
  if (item.type === "contextCompaction") {
    return {
      createdAt,
      description: "当前任务的历史上下文已压缩，后续对话将继续保留任务目标和必要状态。",
      id: item.id,
      status: "completed",
      title: "上下文压缩完成",
      type: "event",
    };
  }
  if (item.type === "hookPrompt") {
    return {
      createdAt,
      description: `已向当前任务注入 ${item.fragments.length} 段 Hook 上下文。`,
      id: item.id,
      status: "completed",
      title: "Hook 上下文已应用",
      type: "event",
    };
  }
  return null;
}

export function normalizeTurnError(error: NonNullable<Thread["turns"][number]["error"]>) {
  const info = error.codexErrorInfo;
  let code: string | null = null;
  let httpStatusCode: number | null = null;
  if (typeof info === "string") code = info;
  else if (info) {
    code = Object.keys(info)[0] ?? "other";
    const value = Object.values(info)[0] as { httpStatusCode?: number | null } | undefined;
    httpStatusCode = value?.httpStatusCode ?? null;
  }
  if (httpStatusCode === 401 || httpStatusCode === 403) code = "unauthorized";
  else if (httpStatusCode === 429) code = "usageLimitExceeded";
  const httpDetail = httpStatusCode ? `HTTP ${httpStatusCode}` : null;
  return {
    code,
    details: [httpDetail, error.additionalDetails].filter(Boolean).join(" · ") || null,
    message: error.message,
  };
}

export function appendRuntimeEvent(
  thread: ThreadState | null,
  event: { description: string; id: string; status: string; threadId: string; title: string; turnId?: string | null },
) {
  if (!thread || thread.threadId !== event.threadId) return thread;
  const item: TranscriptItem = {
    createdAt: Date.now(),
    description: event.description,
    id: event.id,
    key: `${event.threadId}:${event.id}`,
    protocolItemId: null,
    source: "notification",
    status: event.status,
    threadId: event.threadId,
    title: event.title,
    turnId: event.turnId ?? null,
    type: "event",
  };
  return { ...thread, items: reconcileTimelineItems(thread.items, [item]) };
}

function pathLabel(path: string) {
  return path.replace(/\\/g, "/").split("/").filter(Boolean).at(-1) ?? path;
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
  const identities = (item: TranscriptItem) => [
    `key:${item.key}`,
    item.protocolItemId ? `protocol:${item.protocolItemId}` : null,
    item.type === "userMessage" ? `user:${item.id}` : null,
  ].filter((identity): identity is string => identity !== null);
  const incomingIdentities = new Set(incomingItems.flatMap(identities));
  const retained = currentItems.filter((item) => {
    if (identities(item).some((identity) => incomingIdentities.has(identity))) {
      return false;
    }
    return !(scope?.replaceTurnSnapshot && item.turnId === scope.turnId);
  });
  const sorted = [...retained, ...incomingItems].sort((left, right) => left.createdAt - right.createdAt);
  const reconciled: TranscriptItem[] = [];
  const agentMessageIndexes = new Map<string, number>();

  for (const item of sorted) {
    if (item.type !== "agentMessage" || !item.turnId || !item.text.trim()) {
      reconciled.push(item);
      continue;
    }

    const contentKey = `${item.turnId}:${item.text.replace(/\s+/g, " ").trim()}`;
    const duplicateIndex = agentMessageIndexes.get(contentKey);
    if (duplicateIndex === undefined) {
      agentMessageIndexes.set(contentKey, reconciled.length);
      reconciled.push(item);
      continue;
    }

    reconciled[duplicateIndex] = item;
  }

  return reconciled;
}

export function mapThreadToThreadState(thread: Thread): ThreadState {
  const items = reconcileTimelineItems([], thread.turns.flatMap((turn) =>
    turn.items
      .map((item) => normalizeTextItem(item, turn.startedAt ? turn.startedAt * 1000 : 0, {
        source: "snapshot",
        threadId: thread.id,
        turnId: turn.id,
      }))
      .filter((item): item is TranscriptItem => item !== null),
  ));

  return {
    activeTurnId: thread.turns.find((turn) => turn.status === "inProgress")?.id ?? null,
    activePlan: null,
    cwd: thread.cwd,
    items,
    modelProvider: thread.modelProvider,
    planHistory: [],
    lastTurnStatus: thread.turns.at(-1)?.status ?? null,
    lastTurnError: (() => {
      const error = [...thread.turns].reverse().find((turn) => turn.error)?.error;
      return error ? normalizeTurnError(error) : null;
    })(),
    status: thread.status.type,
    threadId: thread.id,
    title: (thread.name ?? thread.preview) || "未命名任务",
    turnDiff: null,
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
  pendingMode: "start" | "steer" = "start",
  attachments: TimelineAttachment[] = [],
) {
  if (!thread) {
    return thread;
  }

  const pendingItem: TranscriptItem = {
    createdAt: Date.now(),
    id: clientUserMessageId,
    key: `${thread.threadId}:${clientUserMessageId}`,
    pending: true,
    pendingMode,
    attachments: attachments.length ? attachments : undefined,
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
    activePlan: null,
    planHistory: thread.planHistory ?? [],
    lastTurnStatus: "inProgress" as const,
    lastTurnError: null,
    turnDiff: null,
    items,
    status: "active" as const,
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
    lastTurnStatus: notification.turn.status as TurnStatus,
    lastTurnError: notification.turn.error ? normalizeTurnError(notification.turn.error) : null,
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
    createdAt: Date.now(),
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

export function appendMcpToolProgress(
  thread: ThreadState | null,
  notification: McpToolCallProgressNotification,
) {
  if (!thread || notification.threadId !== thread.threadId) return thread;
  return {
    ...thread,
    items: thread.items.map((item) => item.id === notification.itemId && item.type === "toolCall"
      ? {
          ...item,
          output: [item.output, notification.message].filter(Boolean).join("\n"),
          source: "notification" as const,
          status: "running" as const,
        }
      : item),
  };
}

export function appendReasoningDelta(
  thread: ThreadState | null,
  notification: { delta: string; itemId: string; threadId: string; turnId: string },
) {
  if (!thread || notification.threadId !== thread.threadId) return thread;
  const existing = thread.items.find((item) => item.id === notification.itemId);
  if (existing?.type === "reasoning") {
    return {
      ...thread,
      items: thread.items.map((item) => item.id === notification.itemId && item.type === "reasoning"
        ? { ...item, source: "notification" as const, text: `${item.text}${notification.delta}` }
        : item),
    };
  }
  const reasoningItem: TranscriptItem = {
    createdAt: Date.now(),
    id: notification.itemId,
    key: `${notification.threadId}:${notification.itemId}`,
    protocolItemId: notification.itemId,
    source: "notification",
    text: notification.delta,
    threadId: notification.threadId,
    turnId: notification.turnId,
    type: "reasoning",
  };
  return { ...thread, items: [...thread.items, reasoningItem] };
}

export function applyFileChangePatchUpdate(
  thread: ThreadState | null,
  notification: FileChangePatchUpdatedNotification,
) {
  if (!thread || notification.threadId !== thread.threadId) return thread;
  const existing = thread.items.find((item) => item.id === notification.itemId);
  const nextDiff: TranscriptItem = {
    createdAt: existing?.createdAt ?? Date.now(),
    filePath: notification.changes[0]?.path ?? "文件变更",
    hunks: notification.changes.map((change) => change.diff),
    id: notification.itemId,
    key: `${notification.threadId}:${notification.itemId}`,
    protocolItemId: notification.itemId,
    source: "notification",
    status: "inProgress",
    threadId: notification.threadId,
    turnId: notification.turnId,
    type: "diff",
  };
  return {
    ...thread,
    items: existing
      ? thread.items.map((item) => item.id === notification.itemId ? nextDiff : item)
      : [...thread.items, nextDiff],
  };
}
