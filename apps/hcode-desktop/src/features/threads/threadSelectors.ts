import type { ThreadState } from "./threadTypes";

export function selectContextLeftPercent(state: ThreadState) {
  const used =
    state.usage.promptTokens +
    state.usage.completionTokens +
    state.usage.reasoningTokens;
  if (state.usage.contextWindow <= 0) {
    return 100;
  }
  return Math.max(
    0,
    Math.round(
      ((state.usage.contextWindow - used) / state.usage.contextWindow) * 100,
    ),
  );
}

export function selectCacheHitPercent(state: ThreadState) {
  const total =
    state.usage.promptTokens +
    state.usage.cacheReadTokens +
    state.usage.cacheWriteTokens;
  if (total <= 0) {
    return 0;
  }
  return Math.round((state.usage.cacheReadTokens / total) * 100);
}
