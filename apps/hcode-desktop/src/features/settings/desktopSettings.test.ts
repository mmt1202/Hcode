import { describe, expect, it } from "vitest";
import { settingsSections } from "./settingsCatalog";
import { normalizeShortcut, shortcutConflicts } from "./desktopSettings";

describe("desktop settings", () => {
  it("normalizes keyboard modifier aliases", () => {
    expect(normalizeShortcut("Shift + Control + P")).toBe("ctrl+shift+p");
    expect(normalizeShortcut("Command + Comma")).toBe("meta+,");
  });

  it("detects duplicate shortcuts", () => {
    expect(shortcutConflicts({ openSettings: "Ctrl+,", duplicate: "Control + Comma", newThread: "Ctrl+N" }))
      .toEqual([["ctrl+,", ["openSettings", "duplicate"]]]);
  });

  it("keeps workbench operations out of the settings navigation", () => {
    const ids = settingsSections.flatMap((section) => section.pages.map((page) => page.id));
    expect(ids).not.toContain("memory");
    expect(ids).not.toContain("migration");
    expect(ids).not.toContain("diagnostics");
    expect(ids).not.toContain("appgallery");
    expect(ids).not.toContain("secrets");
    expect(ids).toEqual(expect.arrayContaining(["general", "appearance", "keyboard", "models", "mcp", "bots", "hooks", "data", "telemetry", "updates"]));
  });
});
