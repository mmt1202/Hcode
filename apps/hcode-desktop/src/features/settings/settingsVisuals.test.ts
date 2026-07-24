import { describe, expect, it } from "vitest";
import { settingsToneForPage } from "./settingsVisuals";

describe("settingsToneForPage", () => {
  it("assigns stable tones to high-traffic settings pages", () => {
    expect(settingsToneForPage("models")).toBe("blue");
    expect(settingsToneForPage("mcp")).toBe("violet");
    expect(settingsToneForPage("bots")).toBe("orange");
    expect(settingsToneForPage("appearance")).toBe("pink");
    expect(settingsToneForPage("harmony")).toBe("emerald");
    expect(settingsToneForPage("notifications")).toBe("cyan");
  });

  it("falls back to the HCode blue tone", () => {
    expect(settingsToneForPage("profile")).toBe("blue");
  });
});
