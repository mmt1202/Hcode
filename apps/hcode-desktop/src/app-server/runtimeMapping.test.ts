import { describe, expect, it } from "vitest";

import { createInitialThreadState } from "../features/threads/threadReducer";
import type { TranscriptItem } from "../features/threads/threadTypes";
import {
  appendOrReplaceItem,
  appendPendingUserMessage,
  applyTurnStartedNotification,
} from "./runtimeMapping";

describe("runtime timeline reconciliation", () => {
  it("replaces an optimistic user message when its protocol item completes", () => {
    const initial = createInitialThreadState("thread-1");
    const optimistic = appendPendingUserMessage(initial, "client-message-1", "修复登录问题");
    const active = applyTurnStartedNotification(optimistic, {
      threadId: "thread-1",
      turn: {
        completedAt: null,
        durationMs: null,
        error: null,
        id: "turn-1",
        items: [],
        itemsView: "full",
        startedAt: 1,
        status: "inProgress",
      },
    });

    const completed = appendOrReplaceItem(active, {
      completedAtMs: 1_100,
      item: {
        clientId: "client-message-1",
        content: [{ text: "修复登录问题", text_elements: [], type: "text" }],
        id: "protocol-message-9",
        type: "userMessage",
      },
      threadId: "thread-1",
      turnId: "turn-1",
    });

    const userMessages = completed?.items.filter(
      (item): item is Extract<TranscriptItem, { type: "userMessage" }> => item.type === "userMessage",
    );
    expect(userMessages?.map(({ id, pending, protocolItemId, source, text, type }) => ({
      id,
      pending,
      protocolItemId,
      source,
      text,
      type,
    }))).toEqual([
      {
        id: "client-message-1",
        pending: undefined,
        protocolItemId: "protocol-message-9",
        source: "notification",
        text: "修复登录问题",
        type: "userMessage",
      },
    ]);
  });

  it("preserves real user input attachments from app-server items", () => {
    const state = applyTurnStartedNotification(createInitialThreadState("thread-1"), {
      threadId: "thread-1",
      turn: {
        completedAt: null,
        durationMs: null,
        error: null,
        id: "turn-1",
        items: [],
        itemsView: "full",
        startedAt: 1,
        status: "inProgress",
      },
    });

    const completed = appendOrReplaceItem(state, {
      completedAtMs: 1_100,
      item: {
        clientId: "client-message-2",
        content: [
          { text: "检查这些输入", text_elements: [], type: "text" },
          { path: "D:\\demo\\screen.png", type: "localImage" },
          { name: "harmony-build", path: "D:\\skills\\harmony-build\\SKILL.md", type: "skill" },
          { name: "EntryAbility.ets", path: "D:\\demo\\EntryAbility.ets", type: "mention" },
        ],
        id: "protocol-message-10",
        type: "userMessage",
      },
      threadId: "thread-1",
      turnId: "turn-1",
    });

    const message = completed?.items.find(
      (item): item is Extract<TranscriptItem, { type: "userMessage" }> => item.type === "userMessage",
    );
    expect(message?.attachments).toEqual([
      { kind: "localImage", label: "screen.png", source: "D:\\demo\\screen.png" },
      { kind: "skill", label: "harmony-build", source: "D:\\skills\\harmony-build\\SKILL.md" },
      { kind: "mention", label: "EntryAbility.ets", source: "D:\\demo\\EntryAbility.ets" },
    ]);
  });
});
