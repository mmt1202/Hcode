import { describe, expect, it } from "vitest";
import { resolveDesktopAppServerPolicy } from "./desktopAppServerPolicy";

describe("resolveDesktopAppServerPolicy", () => {
  it("owns an isolated app-server when no external URL is configured", () => {
    expect(resolveDesktopAppServerPolicy({
      configuredWsUrl: null,
      manageOverride: undefined,
    })).toEqual({
      manage: true,
      reuseConfiguredServer: false,
      wsUrl: null,
    });
  });

  it("reuses an explicitly configured app-server by default", () => {
    expect(resolveDesktopAppServerPolicy({
      configuredWsUrl: "ws://127.0.0.1:4222",
      manageOverride: undefined,
    })).toEqual({
      manage: false,
      reuseConfiguredServer: true,
      wsUrl: "ws://127.0.0.1:4222",
    });
  });

  it("can explicitly manage a configured app-server URL", () => {
    expect(resolveDesktopAppServerPolicy({
      configuredWsUrl: "ws://127.0.0.1:4555",
      manageOverride: "1",
    })).toEqual({
      manage: true,
      reuseConfiguredServer: false,
      wsUrl: "ws://127.0.0.1:4555",
    });
  });
});
