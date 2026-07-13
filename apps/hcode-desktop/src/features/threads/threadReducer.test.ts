import { describe, expect, it } from "vitest";
import { createInitialThreadState, reduceThreadEvent } from "./threadReducer";

describe("reduceThreadEvent", () => {
  it("appends transcript items and updates usage stats", () => {
    let state = createInitialThreadState("thread-1");

    state = reduceThreadEvent(state, {
      createdAt: 1,
      id: "item-1",
      key: "thread-1:item-1",
      protocolItemId: "item-1",
      source: "notification",
      text: "I will inspect the project structure.",
      threadId: "thread-1",
      turnId: "turn-1",
      type: "agentMessage",
    });

    state = reduceThreadEvent(state, {
      command: "rg --files",
      createdAt: 2,
      id: "cmd-1",
      key: "thread-1:cmd-1",
      output: "package.json",
      protocolItemId: "cmd-1",
      source: "notification",
      status: "completed",
      threadId: "thread-1",
      turnId: "turn-1",
      type: "commandExecution",
    });

    state = reduceThreadEvent(state, {
      cacheReadTokens: 900,
      cacheWriteTokens: 80,
      completionTokens: 400,
      contextWindow: 128000,
      promptTokens: 1200,
      reasoningTokens: 180,
      totalCostUsd: 0.042,
      type: "usageUpdated",
    });

    expect(state.items).toHaveLength(2);
    expect(state.usage).toMatchObject({
      cacheReadTokens: 900,
      cacheWriteTokens: 80,
      completionTokens: 400,
      contextWindow: 128000,
      promptTokens: 1200,
      reasoningTokens: 180,
      totalCostUsd: 0.042,
    });
  });
});
