import { describe, expect, it } from "vitest";
import { formatArtifactSize, updateProgressPercent, updateStages, validUpdateManifestUrl } from "./updateSettingsModel";

describe("update settings model", () => {
  it("accepts empty or HTTPS manifests only", () => {
    expect(validUpdateManifestUrl("")).toBe(true);
    expect(validUpdateManifestUrl("https://updates.example.com/latest.yml")).toBe(true);
    expect(validUpdateManifestUrl("http://updates.example.com/latest.yml")).toBe(false);
  });

  it("calculates download progress safely", () => {
    expect(updateProgressPercent({ kind: "downloading", received: 50, total: 200, info: {} as never })).toBe(25);
    expect(updateProgressPercent({ kind: "downloading", received: 250, total: 200, info: {} as never })).toBe(100);
    expect(updateProgressPercent({ kind: "idle" })).toBeNull();
  });

  it("marks verification active after download", () => {
    expect(updateStages({ kind: "verifying", info: {} as never }).map((stage) => stage.state)).toEqual(["complete", "complete", "active", "waiting"]);
  });

  it("formats artifact sizes", () => {
    expect(formatArtifactSize(1024)).toBe("1.0 KiB");
    expect(formatArtifactSize(1024 * 1024)).toBe("1.0 MiB");
    expect(formatArtifactSize(null)).toBe("未返回");
  });
});
