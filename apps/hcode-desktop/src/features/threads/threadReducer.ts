import type { ThreadEvent, ThreadState, UsageStats } from "./threadTypes";

const emptyUsage: UsageStats = {
  cacheReadTokens: 0,
  cacheWriteTokens: 0,
  completionTokens: 0,
  contextWindow: 0,
  promptTokens: 0,
  reasoningTokens: 0,
  totalCostUsd: 0,
};

export function createInitialThreadState(threadId: string): ThreadState {
  return {
    items: [],
    threadId,
    title: "新的 HCode 任务",
    usage: emptyUsage,
  };
}

export function reduceThreadEvent(
  state: ThreadState,
  event: ThreadEvent,
): ThreadState {
  if (event.type === "usageUpdated") {
    const { type: _type, ...usage } = event;
    return { ...state, usage };
  }

  return { ...state, items: [...state.items, event] };
}
