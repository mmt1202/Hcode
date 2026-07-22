import { afterEach, describe, expect, it } from "vitest";
import { applyThemePack } from "./themePack";

const TOKENS = [
  "--surface-canvas",
  "--surface-sidebar",
  "--surface-raised",
  "--surface-hover",
  "--text-primary",
  "--text-secondary",
  "--border-subtle",
  "--border-strong",
  "--accent",
  "--focus-ring",
] as const;

afterEach(() => {
  for (const token of TOKENS) document.documentElement.style.removeProperty(token);
});

describe("applyThemePack", () => {
  it("writes the HCode design tokens used by the desktop shell", () => {
    applyThemePack("aurora", "dark");
    const style = document.documentElement.style;
    for (const token of TOKENS) expect(style.getPropertyValue(token)).not.toBe("");
    expect(style.getPropertyValue("--surface-canvas")).toBe("#07110f");
    expect(style.getPropertyValue("--accent")).toBe("#55d6a9");
  });

  it("keeps compatibility aliases without relying on them", () => {
    applyThemePack("amber", "light");
    const style = document.documentElement.style;
    expect(style.getPropertyValue("--surface-canvas")).toBe("#fff8ef");
    expect(style.getPropertyValue("--surface-app")).toBe("#fff8ef");
    expect(style.getPropertyValue("--accent")).toBe("#b66a13");
    expect(style.getPropertyValue("--accent-primary")).toBe("#b66a13");
  });
});
