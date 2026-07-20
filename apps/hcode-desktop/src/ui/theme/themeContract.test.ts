import { describe, expect, it } from "vitest";
import { requiredThemeTokens, themeVar } from "./themeContract";

describe("theme contract", () => {
  it("defines the semantic tokens required by the desktop shell", () => {
    expect(requiredThemeTokens).toEqual([
      "surface-canvas",
      "surface-sidebar",
      "surface-raised",
      "surface-overlay",
      "surface-hover",
      "surface-selected",
      "text-primary",
      "text-secondary",
      "text-muted",
      "border-subtle",
      "border-strong",
      "focus-ring",
      "accent",
      "accent-contrast",
      "danger",
      "success",
      "warning",
    ]);
  });

  it("formats a token as a CSS variable reference", () => {
    expect(themeVar("surface-overlay")).toBe("var(--surface-overlay)");
  });
});
