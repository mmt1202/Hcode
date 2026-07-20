import { describe, expect, it } from "vitest";

import { deriveTaskActivity } from "./taskActivity";

describe("deriveTaskActivity", () => {
  it.each([
    [{ activeTurnId: "turn-1", hasPendingApproval: false, status: "active" }, { kind: "running", label: "任务运行中" }],
    [{ activeTurnId: null, hasPendingApproval: true, status: "idle" }, { kind: "approval", label: "等待审批" }],
    [{ activeTurnId: null, hasPendingApproval: false, status: "error" }, { kind: "error", label: "任务失败" }],
    [{ activeTurnId: null, hasPendingApproval: false, status: "idle" }, { kind: "idle", label: "任务空闲" }],
  ] as const)("maps %o to %o", (input, expected) => {
    expect(deriveTaskActivity(input)).toEqual(expected);
  });

  it("keeps approval above running because it requires user action", () => {
    expect(deriveTaskActivity({
      activeTurnId: "turn-1",
      hasPendingApproval: true,
      status: "active",
    })).toEqual({ kind: "approval", label: "等待审批" });
  });
});
