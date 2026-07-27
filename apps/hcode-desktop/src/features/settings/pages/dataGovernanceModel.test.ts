import { describe, expect, it } from "vitest";
import { availableExportDefinitions, telemetryEnabledCount } from "./dataGovernanceModel";

describe("data governance model", () => {
  it("disables thread and workspace exports when context is missing", () => {
    const definitions = availableExportDefinitions(false, false);
    expect(definitions.find((item) => item.id === "conversation")?.available).toBe(false);
    expect(definitions.find((item) => item.id === "memory")?.available).toBe(false);
    expect(definitions.find((item) => item.id === "configuration")?.available).toBe(true);
    expect(definitions.find((item) => item.id === "diagnostics")?.available).toBe(true);
  });

  it("does not count category switches while telemetry is disabled", () => {
    expect(telemetryEnabledCount({ enabled: false, errorReports: true, performance: true, usage: true })).toBe(0);
    expect(telemetryEnabledCount({ enabled: true, errorReports: true, performance: false, usage: true })).toBe(2);
  });
});
