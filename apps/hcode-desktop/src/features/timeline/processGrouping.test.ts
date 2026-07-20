import { describe, expect, it } from "vitest";

import type { TranscriptItem } from "../threads/threadTypes";
import { groupTranscriptItems } from "./processGrouping";

function item(overrides: Partial<TranscriptItem> & Pick<TranscriptItem, "id" | "type">): TranscriptItem {
  const base = {
    createdAt: 1,
    key: `thread-1:${overrides.id}`,
    protocolItemId: overrides.id,
    source: "notification" as const,
    threadId: "thread-1",
    turnId: "turn-1",
  };
  if (overrides.type === "userMessage" || overrides.type === "agentMessage" || overrides.type === "reasoning" || overrides.type === "plan") {
    return { ...base, text: "内容", ...overrides } as TranscriptItem;
  }
  if (overrides.type === "toolCall") {
    return { ...base, input: "", name: "read_file", output: "ok", status: "completed", ...overrides } as TranscriptItem;
  }
  throw new Error(`unsupported fixture ${overrides.type}`);
}

describe("groupTranscriptItems", () => {
  it("keeps Agent answers outside and folds the process that produced them", () => {
    const result = groupTranscriptItems([
      item({ id: "user-1", type: "userMessage" }),
      item({ id: "thought-1", type: "reasoning" }),
      item({ id: "read-1", type: "toolCall" }),
      item({ id: "answer-1", type: "agentMessage" }),
    ]);

    expect(result).toEqual([
      expect.objectContaining({ kind: "item", item: expect.objectContaining({ id: "user-1" }) }),
      expect.objectContaining({
        kind: "processGroup",
        group: expect.objectContaining({
          id: "turn-1:process:0",
          label: "已探索",
          thoughtCount: 1,
          toolCount: 1,
        }),
      }),
      expect.objectContaining({ kind: "item", item: expect.objectContaining({ id: "answer-1" }) }),
    ]);
  });

  it("starts a new process fold when work continues after an Agent answer", () => {
    const result = groupTranscriptItems([
      item({ id: "thought-1", type: "reasoning" }),
      item({ id: "answer-1", type: "agentMessage" }),
      item({ id: "tool-2", name: "shell", type: "toolCall" }),
    ]);

    expect(result.map((entry) => entry.kind)).toEqual(["processGroup", "item", "processGroup"]);
  });
});
