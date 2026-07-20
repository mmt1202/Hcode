import { describe, expect, it } from "vitest";

import type { TranscriptItem } from "../threads/threadTypes";
import { createTimelineItemViewModel } from "./timelineItemViewModel";

const identity = {
  createdAt: 1,
  key: "thread-1:item-1",
  protocolItemId: "item-1",
  source: "snapshot" as const,
  threadId: "thread-1",
  turnId: "turn-1",
};

describe("createTimelineItemViewModel", () => {
  it.each([
    [
      { ...identity, id: "user-1", pending: true, text: "继续修复", type: "userMessage" },
      { isCollapsible: false, isRunning: true, kind: "message", status: "sending", summary: "继续修复", title: "你", tone: "active" },
    ],
    [
      { ...identity, createdAt: 0, id: "agent-1", source: "notification", text: "正在检查", type: "agentMessage" },
      { isCollapsible: false, isRunning: true, kind: "message", status: "streaming", summary: "正在检查", title: "HCode", tone: "active" },
    ],
    [
      { ...identity, command: "pnpm test", id: "command-1", output: "", status: "running", type: "commandExecution" },
      { isCollapsible: true, isRunning: true, kind: "command", status: "running", summary: "等待命令输出…", title: "pnpm test", tone: "active" },
    ],
    [
      { ...identity, id: "tool-1", input: "{}", name: "filesystem.read", output: "denied", status: "failed", type: "toolCall" },
      { isCollapsible: true, isRunning: false, kind: "tool", status: "failed", summary: "denied", title: "filesystem.read", tone: "danger" },
    ],
    [
      { ...identity, description: "允许执行构建", error: null, id: "approval-1", status: "pending", title: "执行 hvigor", type: "approvalRequest" },
      { isCollapsible: false, isRunning: false, kind: "approval", status: "pending", summary: "允许执行构建", title: "执行 hvigor", tone: "attention" },
    ],
    [
      { ...identity, filePath: "entry/src/Main.ets", hunks: ["+Text('HCode')"], id: "diff-1", status: "completed", type: "diff" },
      { isCollapsible: true, isRunning: false, kind: "change", status: "completed", summary: "1 个变更块", title: "entry/src/Main.ets", tone: "success" },
    ],
    [
      { ...identity, id: "reasoning-1", text: "分析依赖关系", type: "reasoning" },
      { isCollapsible: true, isRunning: false, kind: "reasoning", status: "complete", summary: "分析依赖关系", title: "推理", tone: "neutral" },
    ],
    [
      { ...identity, id: "plan-1", text: "1. 检查\n2. 修复", type: "plan" },
      { isCollapsible: true, isRunning: false, kind: "plan", status: "complete", summary: "1. 检查", title: "计划", tone: "neutral" },
    ],
    [
      { ...identity, description: "上下文已压缩", id: "event-1", status: "completed", title: "Context compaction", type: "event" },
      { isCollapsible: true, isRunning: false, kind: "event", status: "completed", summary: "上下文已压缩", title: "Context compaction", tone: "neutral" },
    ],
  ] satisfies Array<[TranscriptItem, object]>)('maps $expected.kind state', (item, expected) => {
    const { item: original, ...viewModel } = createTimelineItemViewModel(item);

    expect(original).toBe(item);
    expect(viewModel).toEqual(expected);
  });
});
