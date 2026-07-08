import { describe, expect, it } from "vitest";
import { createAppServerClient } from "./client";
import { createMockTransport } from "./mockTransport";

describe("createAppServerClient", () => {
  it("sends typed hcode provider requests through the transport", async () => {
    const transport = createMockTransport();
    const client = createAppServerClient(transport);

    transport.queueResponse("hcodeProvider/config/read", {
      configToml:
        '[providers.deepseek]\nbase_url = "https://api.deepseek.com"\nsecret_ref = "env:DEEPSEEK_API_KEY"',
      exists: true,
      issues: [],
      providerCount: 1,
      valid: true,
    });

    const response = await client.readHcodeProviderConfig({});

    expect(response.providerCount).toBe(1);
    expect(response.configToml).toContain("env:DEEPSEEK_API_KEY");
    expect(transport.sent[0]).toMatchObject({
      method: "hcodeProvider/config/read",
      params: {},
    });
  });
});
