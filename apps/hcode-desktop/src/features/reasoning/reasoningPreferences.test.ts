import { describe, expect, it } from "vitest";
import {
  normalizeReasoningEfforts,
  normalizeReasoningPreferences,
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

  it("reduces granular model efforts to low medium and high in simple mode", () => {
    const choices = reasoningEffortChoices(["minimal", "low", "medium", "high", "xhigh"], "simple", "medium");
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

  it("keeps an already selected advanced value visible when switching to simple mode", () => {
    expect(reasoningEffortChoices(["low", "medium", "high", "xhigh"], "simple", "xhigh")
      .map((choice) => choice.value))
      .toEqual(["low", "medium", "high", "xhigh"]);
  });
});
