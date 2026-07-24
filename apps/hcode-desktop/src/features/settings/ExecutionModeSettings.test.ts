import { describe, expect, it } from "vitest";
import { desktopSettingsDefaults } from "./desktopSettings";
import {
  applyExecutionModeToGeneral,
  executionModeFromGeneral,
} from "./ExecutionModeSettings";

const general = desktopSettingsDefaults.general;

describe("ExecutionModeSettings", () => {
  it.each([
    ["readOnly", "untrusted", "read-only"],
    ["ask", "on-request", "workspace-write"],
    ["auto", "never", "workspace-write"],
    ["full", "never", "danger-full-access"],
  ] as const)("maps %s to approval and sandbox values", (mode, approvalPolicy, sandboxMode) => {
    const next = applyExecutionModeToGeneral(general, mode);

    expect(next.approvalPolicy).toBe(approvalPolicy);
    expect(next.sandboxMode).toBe(sandboxMode);
    expect(executionModeFromGeneral(next)).toBe(mode);
  });

  it("preserves unrelated general settings", () => {
    const next = applyExecutionModeToGeneral({
      ...general,
      defaultWorkspace: "D:/HCode",
      webSearch: "cached",
    }, "auto");

    expect(next.defaultWorkspace).toBe("D:/HCode");
    expect(next.webSearch).toBe("cached");
  });
});
