import { describe, expect, it, vi } from "vitest";

import type { Thread } from "../generated/app-server/v2/Thread";
import {
  deriveAutomaticThreadTitle,
  fetchCompleteThreadList,
  mergeThreadCollections,
  mergeThreadListResponses,
  normalizeWorkspacePath,
  TEMPORARY_THREAD_TITLE,
} from "./useWorkspaceThreadRuntime";

function thread(id: string, cwd: string, updatedAt: number, name: string | null = null, preview = ""): Thread {
  return {
    agentNickname: null,
    agentRole: null,
    cliVersion: "test",
    createdAt: updatedAt,
    cwd,
    ephemeral: false,
    forkedFromId: null,
    gitInfo: null,
    id,
    modelProvider: "test",
    name,
    parentThreadId: null,
    path: null,
    preview,
    recencyAt: updatedAt,
    sessionId: id,
    source: "appServer",
    status: { type: "idle" },
    threadSource: null,
    turns: [],
    updatedAt,
  } as Thread;
}

describe("workspace thread runtime helpers", () => {
  it("normalizes Windows workspace paths for stable project matching", () => {
    expect(normalizeWorkspacePath("D:\\Projects\\Demo\\")).toBe("d:/projects/demo");
    expect(normalizeWorkspacePath("/Users/demo/project/")).toBe("/Users/demo/project");
  });

  it("derives a useful title after the first message", () => {
    expect(deriveAutomaticThreadTitle("  修复登录页面\n并补充测试  ")).toBe("修复登录页面 并补充测试");
    expect(deriveAutomaticThreadTitle("", true)).toBe("附件任务");
    expect(deriveAutomaticThreadTitle("", false)).toBe(TEMPORARY_THREAD_TITLE);
    expect(deriveAutomaticThreadTitle("a".repeat(50))).toBe(`${"a".repeat(36)}…`);
  });

  it("uses the real request instead of orchestration boilerplate for titles", () => {
    expect(deriveAutomaticThreadTitle([
      "[HCode 计划模式]",
      "先检查已有计划。",
      "不要重复已完成工作。",
      "",
      "修复登录状态恢复问题",
    ].join("\n"))).toBe("修复登录状态恢复问题");
    expect(deriveAutomaticThreadTitle([
      "[HCode 目标模式]",
      "持续目标：让所有桌面端测试通过",
      "围绕目标持续规划和执行。",
      "本轮指令：开始推进。",
    ].join("\n"))).toBe("让所有桌面端测试通过");
  });

  it("keeps empty threads and deduplicates them by latest recency", () => {
    const empty = thread("empty", "D:\\A", 1);
    const older = thread("same", "D:\\A", 2, "旧名称");
    const newer = thread("same", "D:\\A", 3, "新名称");
    const merged = mergeThreadCollections([empty, older], [newer]);
    expect(merged.map((item) => item.id)).toEqual(["same", "empty"]);
    expect(merged[0]?.name).toBe("新名称");
  });

  it("merges the selected empty thread into the global list", () => {
    const selected = thread("selected", "D:\\B", 5);
    const merged = mergeThreadListResponses(
      { backwardsCursor: null, data: [thread("a", "D:\\A", 1)], nextCursor: null },
      null,
      selected,
    );
    expect(merged?.data.map((item) => item.id)).toEqual(["selected", "a"]);
  });

  it("loads every global page without applying a cwd filter", async () => {
    const first = thread("first", "D:\\A", 2);
    const second = thread("second", "D:\\B", 1);
    const threadList = vi.fn()
      .mockResolvedValueOnce({ backwardsCursor: null, data: [first], nextCursor: "next" })
      .mockResolvedValueOnce({ backwardsCursor: null, data: [second], nextCursor: null });

    const response = await fetchCompleteThreadList({ threadList }, { archived: false, limit: 20 });

    expect(response.data.map((item) => item.id)).toEqual(["first", "second"]);
    expect(threadList).toHaveBeenCalledTimes(2);
    expect(threadList.mock.calls[0]?.[0]).toMatchObject({ cursor: null, cwd: null, limit: 100, sortKey: "recency_at" });
    expect(threadList.mock.calls[1]?.[0]).toMatchObject({ cursor: "next", cwd: null, limit: 100 });
  });
});
