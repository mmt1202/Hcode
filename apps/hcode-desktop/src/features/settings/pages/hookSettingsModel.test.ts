import { describe, expect, it } from "vitest";
import { applyHookTemplate, filterHooks, hookStatusSummary, HOOK_TEMPLATES, type HookDraftModel } from "./hookSettingsModel";

const hook = (overrides: Partial<HookDraftModel> = {}): HookDraftModel => ({
  id: "hook",
  event: "preToolUse",
  matcher: "*",
  description: "检查命令",
  scriptPath: "D:/project/scripts/hook.mjs",
  timeout: 30,
  enabled: true,
  ...overrides,
});

describe("hook settings model", () => {
  it("applies templates without clearing the selected script", () => {
    const next = applyHookTemplate(HOOK_TEMPLATES[2], hook());
    expect(next.event).toBe("preCompact");
    expect(next.scriptPath).toBe("D:/project/scripts/hook.mjs");
  });

  it("searches descriptions, events, matchers and paths", () => {
    const hooks = [hook(), hook({ id: "two", event: "stop", description: "任务结束", scriptPath: "D:/project/scripts/notify.mjs" })];
    expect(filterHooks(hooks, "stop")).toEqual([hooks[1]]);
    expect(filterHooks(hooks, "notify")).toEqual([hooks[1]]);
  });

  it("summarizes enabled state and distinct events", () => {
    expect(hookStatusSummary([hook(), hook({ id: "two", enabled: false, event: "stop" })])).toEqual({ total: 2, enabled: 1, disabled: 1, events: 2 });
  });
});
