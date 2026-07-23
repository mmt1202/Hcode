import { describe, expect, it } from "vitest";
import {
  normalizeReasoningEfforts,
  normalizeReasoningPreferences,
  reasoningDisplayValue,
  reasoningEffortChoices,
} from "./reasoningPreferences";

describe("reasoning preferences", () => {
  it("defaults to the compact simple mode", () => {
    expect(normalizeReasoningPreferences(null)).toEqual({ mode: "simple" });
    expect(normalizeReasoningPreferences({ mode: "advanced" })).toEqual({ mode: "advanced" });
  });

  it("orders known runtime effort levels without hardcoding the visible model list", () => {
    expect(normalizeReasoningEfforts(["xhigh", "low", "minimal", "medium", "high", "low"]))
      .toEqual(["minimal", "low", "medium", "high", "xhigh"]);
  });

  it("reduces granular model efforts to exactly low medium and high in simple mode", () => {
    const choices = reasoningEffortChoices(["minimal", "low", "medium", "high", "xhigh"], "simple");
    expect(choices.map((choice) => [choice.value, choice.label])).toEqual([
      ["low", "低"],
      ["medium", "中"],
      ["high", "高"],
    ]);
  });

  it("shows every runtime-provided level in advanced mode", () => {
    expect(reasoningEffortChoices(["minimal", "low", "medium", "high", "xhigh"], "advanced")
      .map((choice) => choice.value))
      .toEqual(["minimal", "low", "medium", "high", "xhigh"]);
  });

  it("maps advanced configured values onto the nearest simple slider stop", () => {
    const supported = ["minimal", "low", "medium", "high", "xhigh", "max"];
    expect(reasoningDisplayValue(supported, "simple", "minimal")).toBe("low");
    expect(reasoningDisplayValue(supported, "simple", "medium")).toBe("medium");
    expect(reasoningDisplayValue(supported, "simple", "xhigh")).toBe("high");
    expect(reasoningDisplayValue(supported, "simple", "max")).toBe("high");
  });

  it("keeps the exact configured value in advanced mode", () => {
    expect(reasoningDisplayValue(["low", "medium", "high", "xhigh"], "advanced", "xhigh")).toBe("xhigh");
  });
});
