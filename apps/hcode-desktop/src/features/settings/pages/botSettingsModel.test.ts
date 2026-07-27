import { describe, expect, it } from "vitest";
import { botAccessSummary, botConnectionCompletion, isSafeBotEndpoint } from "./botSettingsModel";

describe("bot settings model", () => {
  it("accepts HTTPS and loopback HTTP endpoints", () => {
    expect(isSafeBotEndpoint("https://bot.example.com/callback")).toBe(true);
    expect(isSafeBotEndpoint("http://127.0.0.1:43180/feishu")).toBe(true);
    expect(isSafeBotEndpoint("http://example.com/callback")).toBe(false);
  });

  it("counts access identities", () => {
    expect(botAccessSummary({
      allowedUsers: "u1\nu2",
      allowedGroups: "g1, g2",
      approvers: "a1",
      admins: "",
    })).toEqual({ users: 2, groups: 2, approvers: 1, admins: 0 });
  });

  it("reports connection completion", () => {
    expect(botConnectionCompletion({
      platform: "feishu",
      enabled: true,
      accountId: "app-id",
      endpoint: "https://bot.example.com/callback",
      secretRef: "secret::hcode::bot-feishu",
    }, true)).toBe(100);
    expect(botConnectionCompletion({
      platform: "feishu",
      enabled: false,
      accountId: "",
      endpoint: "invalid",
      secretRef: "",
    }, false)).toBe(0);
  });
});
