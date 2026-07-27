import { describe, expect, it } from "vitest";
import {
  EXPORT_REDACTED_VALUE,
  isSensitiveExportKey,
  redactExportPayload,
  redactSensitiveExportText,
} from "./dataExportRedaction";

describe("data export redaction", () => {
  it("redacts secret values while preserving safe references and usage metadata", () => {
    expect(redactExportPayload({
      apiKey: "sk-example-secret-value",
      access_token: "access-value",
      oauthToken: "oauth-value",
      session_token: "session-value",
      webhookSecret: "webhook-value",
      password: "password-value",
      authorization: "Bearer token-value",
      secretRef: "secret::hcode::provider-openai",
      secretReferences: ["secret::hcode::provider-openai"],
      credentialConfigured: true,
      promptTokens: 120,
      max_tokens: 4096,
    })).toEqual({
      apiKey: EXPORT_REDACTED_VALUE,
      access_token: EXPORT_REDACTED_VALUE,
      oauthToken: EXPORT_REDACTED_VALUE,
      session_token: EXPORT_REDACTED_VALUE,
      webhookSecret: EXPORT_REDACTED_VALUE,
      password: EXPORT_REDACTED_VALUE,
      authorization: EXPORT_REDACTED_VALUE,
      secretRef: "secret::hcode::provider-openai",
      secretReferences: ["secret::hcode::provider-openai"],
      credentialConfigured: true,
      promptTokens: 120,
      max_tokens: 4096,
    });
  });

  it("recognizes common environment-variable secret names", () => {
    expect(isSensitiveExportKey("OPENAI_API_KEY")).toBe(true);
    expect(isSensitiveExportKey("FEISHU_ACCESS_TOKEN")).toBe(true);
    expect(isSensitiveExportKey("OAUTH_TOKEN")).toBe(true);
    expect(isSensitiveExportKey("SESSION_TOKEN")).toBe(true);
    expect(isSensitiveExportKey("WEBHOOK_SIGNING_SECRET")).toBe(true);
    expect(isSensitiveExportKey("client_secret")).toBe(true);
    expect(isSensitiveExportKey("secret_ref")).toBe(false);
    expect(isSensitiveExportKey("cacheReadTokens")).toBe(false);
  });

  it("redacts TOML assignments, JSON values, bearer tokens, URL credentials and query parameters", () => {
    const source = [
      'api_key = "sk-abcdefghijklmnop"',
      'Authorization = "Bearer abcdefghijklmnop"',
      '{"clientSecret":"client-secret-value","session_token":"session-secret","name":"safe"}',
      'https://example.com/callback?access_token=secret-token&mode=test',
      'https://alice:password-value@example.com/api',
      'Bearer abcdefghijklmnop',
    ].join("\n");
    const redacted = redactSensitiveExportText(source);
    expect(redacted).not.toContain("sk-abcdefghijklmnop");
    expect(redacted).not.toContain("client-secret-value");
    expect(redacted).not.toContain("session-secret");
    expect(redacted).not.toContain("secret-token");
    expect(redacted).not.toContain("alice");
    expect(redacted).not.toContain("password-value");
    expect(redacted).not.toContain("Bearer abcdefghijklmnop");
    expect(redacted).toContain('api_key = "[REDACTED]"');
    expect(redacted).toContain('"name":"safe"');
    expect(redacted).toContain("https://[REDACTED]@example.com/api");
  });

  it("converts bigint, dates, URLs and errors to JSON-safe redacted values", () => {
    const value = redactExportPayload({
      count: 123n,
      createdAt: new Date("2026-07-24T12:00:00.000Z"),
      callback: new URL("https://alice:password-value@example.com/callback?token=secret-token"),
      failure: new Error("Authorization: Bearer abcdefghijklmnop"),
    });
    expect(value).toMatchObject({
      count: "123",
      createdAt: "2026-07-24T12:00:00.000Z",
      callback: "https://[REDACTED]@example.com/callback?token=[REDACTED]",
      failure: {
        name: "Error",
        message: "Authorization: Bearer [REDACTED]",
      },
    });
    expect(() => JSON.stringify(value)).not.toThrow();
  });

  it("handles nested arrays and circular objects", () => {
    const value: Record<string, unknown> = { nested: [{ token: "secret", name: "safe" }] };
    value.self = value;
    expect(redactExportPayload(value)).toEqual({
      nested: [{ token: EXPORT_REDACTED_VALUE, name: "safe" }],
      self: "[Circular]",
    });
  });
});
