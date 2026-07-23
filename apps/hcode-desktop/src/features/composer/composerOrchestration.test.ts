import { describe, expect, it } from "vitest";
import {
  EXECUTION_MODES,
  goalProgress,
  resolveExecutionMode,
  taskModeLabel,
  wrapGoalModePrompt,
  wrapPlanModePrompt,
} from "./composerOrchestration";

describe("composer orchestration", () => {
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
