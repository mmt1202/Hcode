import { describe, expect, it } from "vitest";
import { createMockTransport } from "../../app-server/mockTransport";
import { createHcodeProviderClient } from "./providerClient";

describe("createHcodeProviderClient", () => {
  it("reads provider config and searches docs via the shared transport", async () => {
    const transport = createMockTransport();
    const client = createHcodeProviderClient(transport);

    transport.queueResponse("hcodeProvider/config/read", {
      configToml:
        '[providers.deepseek]\nmodel_provider = "hcode:deepseek"\nsecret_ref = "env:DEEPSEEK_API_KEY"',
      exists: true,
      issues: [],
      providerCount: 1,
      valid: true,
    });
    transport.queueResponse("hcodeDocs/search", {
      query: "aboutToAppear",
      results: [
        {
          headings: ["应用生命周期"],
          matchedTerms: ["aboutToAppear"],
          relativePath: "zh-cn/application-dev/ui/state-management.md",
          score: 18,
          snippet: "aboutToAppear 在页面即将展示时触发。",
          sourceUrl: "https://gitee.com/openharmony/docs",
          title: "应用生命周期",
        },
      ],
    });

    const provider = await client.readProviderConfig({});
    const docs = await client.searchDocs({
      indexJson: "knowledge/openharmony-docs-index.json",
      query: "aboutToAppear",
    });

    expect(provider.configToml).toContain("hcode:deepseek");
    expect(docs.results[0].title).toBe("应用生命周期");
  });
});
