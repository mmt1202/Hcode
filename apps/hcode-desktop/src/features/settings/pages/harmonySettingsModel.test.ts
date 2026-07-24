import { describe, expect, it } from "vitest";
import { docsIndexStatus, harmonyToolchainHealth } from "./harmonySettingsModel";

describe("Harmony settings model", () => {
  it("summarizes toolchain availability", () => {
    expect(harmonyToolchainHealth([
      { tool: "hvigor", status: "available", candidateCommands: [] },
      { tool: "ohpm", status: "available", candidateCommands: [] },
      { tool: "hdc", status: "missing", candidateCommands: [] },
      { tool: "hilog", status: "missing", candidateCommands: [] },
    ])).toEqual({ total: 4, available: 2, missing: 2, requiredReady: false, percent: 50 });
  });

  it("reports complete docs index only with documents and source commit", () => {
    expect(docsIndexStatus(0, null).id).toBe("missing");
    expect(docsIndexStatus(20, null).id).toBe("partial");
    expect(docsIndexStatus(20, "abc")).toEqual({ id: "ready", label: "索引已就绪", healthy: true });
  });
});
