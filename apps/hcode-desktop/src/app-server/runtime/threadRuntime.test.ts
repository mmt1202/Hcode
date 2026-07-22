import { describe, expect, it } from "vitest";

import { createRuntimeFixture } from "../../test/runtimeFixture";
import { createFakeTransport } from "../../test/fakeTransport";
import { createRuntimeClient } from "../runtimeClient";
import type { AppServerRuntimeState } from "../runtimeTypes";
import { createThreadRuntime } from "./threadRuntime";

describe("createThreadRuntime", () => {
  it("steers the active turn through an explicit runtime action", async () => {
    const transport = createFakeTransport();
    const client = createRuntimeClient(transport);
    const state = createRuntimeFixture();
    state.selectedThreadId = "thread-1";
    state.selectedThread = {
      activeTurnId: "turn-1",
      items: [],
      threadId: "thread-1",
      title: "修复登录",
      usage: {
        cacheReadTokens: 0,
        cacheWriteTokens: 0,
        completionTokens: 0,
        contextWindow: 128_000,
        promptTokens: 0,
        reasoningTokens: 0,
        totalCostUsd: 0,
      },
    };
    let currentState: AppServerRuntimeState = state;
    const runtime = createThreadRuntime({
      client,
      clientRef: { current: client },
      commandOutputHandlersRef: { current: new Map() },
      getState: () => currentState,
      reportError: () => undefined,
      stateRef: { current: currentState },
      updateState: (updater) => {
        currentState = updater(currentState);
      },
      workspaceRootRef: { current: "D:/Hcode" },
    });
    transport.queueResponse("turn/steer", { turnId: "turn-1" });

    await runtime.steerSelectedTurn("先处理表单校验");

    expect(transport.sent).toHaveLength(1);
    expect(transport.sent[0]).toMatchObject({
      method: "turn/steer",
      params: {
        expectedTurnId: "turn-1",
        input: [{ text: "先处理表单校验", text_elements: [], type: "text" }],
        threadId: "thread-1",
      },
    });
    expect(currentState.selectedThread?.items).toHaveLength(1);
  });

});
