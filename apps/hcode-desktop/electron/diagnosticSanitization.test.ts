import { describe, expect, it } from "vitest";
import type { StrictRuntimeSupervisorState } from "./strictRuntimeSupervisor.js";
import { diagnosticRuntimeSupervisorSummary, sanitizeRuntimeDiagnosticText } from "./diagnosticSanitization.js";

function state(overrides: Partial<StrictRuntimeSupervisorState> = {}): StrictRuntimeSupervisorState {
  return {
    phase: "running",
    wsUrl: "ws://127.0.0.1:43180",
    pid: 123,
    runtimePath: "C:\\Users\\alice\\AppData\\Local\\HCode\\bin\\hcode.exe",
    manifestPath: "C:\\Users\\alice\\AppData\\Local\\HCode\\runtime-manifest.json",
    restartCountInWindow: 1,
    lastError: null,
    lastExit: null,
    integrity: null,
    ...overrides,
  };
}

describe("diagnostic runtime sanitization", () => {
  it("summarizes loopback endpoints without exporting the address or paths", () => {
    const current = state({
      lastError: "启动 C:\\Users\\alice\\AppData\\Local\\HCode\\bin\\hcode.exe 失败，endpoint=ws://127.0.0.1:43180",
      integrity: {
        valid: false,
        issues: ["Manifest 不存在：C:\\Users\\alice\\AppData\\Local\\HCode\\runtime-manifest.json"],
        sha256: null,
        expectedSha256: null,
      },
    });
    const summary = diagnosticRuntimeSupervisorSummary(current);
    expect(summary.endpoint).toEqual({ protocol: "ws", scope: "loopback" });
    expect(summary.runtimeAvailable).toBe(true);
    expect(summary.manifestAvailable).toBe(true);
    expect(JSON.stringify(summary)).not.toContain("alice");
    expect(JSON.stringify(summary)).not.toContain("127.0.0.1:43180");
    expect(summary.lastError).toContain("<runtime-path>");
    expect(summary.integrity?.issues[0]).toContain("<manifest-path>");
  });

  it("reports external endpoints by scope only", () => {
    expect(diagnosticRuntimeSupervisorSummary(state({ wsUrl: "wss://runtime.example.internal/app-server", phase: "external" })).endpoint)
      .toEqual({ protocol: "wss", scope: "external" });
  });

  it("handles invalid endpoint strings without echoing them", () => {
    expect(diagnosticRuntimeSupervisorSummary(state({ wsUrl: "not-a-url" })).endpoint)
      .toEqual({ protocol: "unknown", scope: "invalid" });
  });

  it("leaves unrelated diagnostic text intact", () => {
    expect(sanitizeRuntimeDiagnosticText("Runtime 在 5 分钟内重启达到 5 次", state()))
      .toBe("Runtime 在 5 分钟内重启达到 5 次");
  });
});
