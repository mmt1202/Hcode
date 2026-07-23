import { beforeEach, describe, expect, it } from "vitest";
import {
  clearPendingGoal,
  readPendingGoal,
  stagePendingGoal,
} from "./pendingGoal";

describe("pending goal", () => {
  beforeEach(() => localStorage.clear());

  it("stages and restores a goal before a thread exists", () => {
    stagePendingGoal({
      objective: "完成所有测试修复",
      status: "active",
      tokenBudget: 120000,
    });

    expect(readPendingGoal()).toEqual({
      objective: "完成所有测试修复",
      status: "active",
      tokenBudget: 120000,
    });
  });

  it("rejects an empty objective", () => {
    expect(() => stagePendingGoal({ objective: "   " })).toThrow("目标内容不能为空");
  });

  it("clears a staged goal after it is written to Runtime", () => {
    stagePendingGoal({ objective: "持续目标", status: "paused" });
    clearPendingGoal();
    expect(readPendingGoal()).toBeNull();
  });
});
