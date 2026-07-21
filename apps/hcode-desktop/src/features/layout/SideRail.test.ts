import { describe, expect, it } from "vitest";
import { isWorkspaceView } from "./SideRail";

describe("migrated workspace navigation", () => {
  it.each(["memory", "agents", "collaboration", "inbox", "scheduled", "migration"])("recognizes %s", (view) => {
    expect(isWorkspaceView(view)).toBe(true);
  });

  it("rejects unknown routes", () => {
    expect(isWorkspaceView("legacy-codex-desktop-only")).toBe(false);
  });
});
