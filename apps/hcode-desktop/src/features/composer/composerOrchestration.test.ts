import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  EXECUTION_MODES,
  executionModeStorageKey,
  goalProgress,
  readExecutionMode,
  readExecutionModeAudit,
  resolveExecutionMode,
  taskModeLabel,
  wrapGoalModePrompt,
  wrapPlanModePrompt,
  writeExecutionMode,
} from "./composerOrchestration";

describe("composer orchestration", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-07-23T10:00:00Z"));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("maps approval and sandbox settings to one execution mode", () => {
    expect(resolveExecutionMode("untrusted", "read-only")).toBe("readOnly");
    expect(resolveExecutionMode("on-request", "workspace-write")).toBe("ask");
    expect(resolveExecutionMode("never", "workspace-write")).toBe("auto");
    expect(resolveExecutionMode("never", "danger-full-access")).toBe("full");
  });

  it("defines safe presets without losing the underlying runtime values", () => {
    expect(EXECUTION_MODES.map((mode) => [mode.id, mode.approvalPolicy, mode.sandboxMode])).toEqual([
      ["readOnly", "untrusted", "read-only"],
      ["ask", "on-request", "workspace-write"],
      ["auto", "never", "workspace-write"],
      ["full", "never", "danger-full-access"],
    ]);
  });

  it("stores execution mode per thread and restores the fallback for new tasks", () => {
    expect(readExecutionMode("thread-a", "ask")).toBe("ask");
    writeExecutionMode("thread-a", "auto", { current: "ask" });
    writeExecutionMode("thread-b", "readOnly", { current: "ask" });

    expect(localStorage.getItem(executionModeStorageKey("thread-a"))).toBe("auto");
    expect(readExecutionMode("thread-a", "ask")).toBe("auto");
    expect(readExecutionMode("thread-b", "ask")).toBe("readOnly");
    expect(readExecutionMode("thread-c", "ask")).toBe("ask");
  });

  it("keeps a bounded audit trail for execution mode changes", () => {
    writeExecutionMode("thread-a", "auto", { current: "ask", source: "composer" });
    writeExecutionMode("thread-a", "full", { current: "auto", source: "composer" });

    expect(readExecutionModeAudit()).toEqual([
      {
        changedAt: new Date("2026-07-23T10:00:00Z").getTime(),
        from: "ask",
        source: "composer",
        threadId: "thread-a",
        to: "auto",
      },
      {
        changedAt: new Date("2026-07-23T10:00:00Z").getTime(),
        from: "auto",
        source: "composer",
        threadId: "thread-a",
        to: "full",
      },
    ]);
  });

  it("wraps plan prompts with non-repetition and live status requirements", () => {
    const prompt = wrapPlanModePrompt("修复登录问题");
    expect(prompt).toContain("不要重复已经完成的工作");
    expect(prompt).toContain("pending / inProgress / completed");
    expect(prompt).toContain("修复登录问题");
  });

  it("wraps goal prompts with a persistent objective", () => {
    const prompt = wrapGoalModePrompt("让所有测试通过", "先修复单元测试");
    expect(prompt).toContain("持续目标：让所有测试通过");
    expect(prompt).toContain("本轮补充指令：先修复单元测试");
  });

  it("derives progress from plans before token budget", () => {
    expect(goalProgress({ goalStatus: "active", planSteps: [{ status: "completed" }, { status: "pending" }], tokenBudget: 1000, tokensUsed: 900 })).toBe(50);
    expect(goalProgress({ goalStatus: "complete", planSteps: [] })).toBe(100);
    expect(goalProgress({ goalStatus: "active", tokenBudget: 1000, tokensUsed: 250 })).toBe(25);
  });

  it("uses readable task mode labels", () => {
    expect(taskModeLabel("normal")).toBe("普通模式");
    expect(taskModeLabel("plan")).toBe("计划模式");
    expect(taskModeLabel("goal")).toBe("目标模式");
  });
});
