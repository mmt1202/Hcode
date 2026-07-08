import { describe, expect, it } from "vitest";
import { createDefaultProviderDraft, validateProviderDraft } from "./settingsModels";

describe("settingsModels", () => {
  it("creates provider drafts that use hcode modelProvider IDs", () => {
    const draft = createDefaultProviderDraft("deepseek");

    expect(draft.modelProvider).toBe("hcode:deepseek");
    expect(draft.secretRef).toBe("env:DEEPSEEK_API_KEY");
  });

  it("rejects inline API key fields", () => {
    const draft = { ...createDefaultProviderDraft("qwen"), apiKey: "sk-live" };

    expect(validateProviderDraft(draft)).toEqual([
      "Provider secrets must use secretRef or envKey, not inline apiKey.",
    ]);
  });
});
