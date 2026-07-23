import { describe, expect, it } from "vitest";
import { buildComposerModelCatalog } from "./composerModelCatalog";

describe("buildComposerModelCatalog", () => {
  it("includes the configured DeepSeek model when Runtime only returns GPT models", () => {
    const catalog = buildComposerModelCatalog({
      activeProviderId: "deepseek",
      configuredModel: "deepseek-v4-pro",
      providers: [{ id: "deepseek", name: "DeepSeek", defaultModel: "deepseek-v4-pro" }],
      runtimeModels: [{
        id: "gpt-5.4",
        model: "gpt-5.4",
        displayName: "GPT-5.4",
        description: "Runtime GPT model",
        isDefault: true,
        supportedReasoningEfforts: [{ reasoningEffort: "low" }, { reasoningEffort: "high" }],
      }],
      userModels: [],
    });

    expect(catalog.map((model) => model.model)).toEqual(expect.arrayContaining(["deepseek-v4-pro", "gpt-5.4"]));
    expect(catalog[0]).toMatchObject({ model: "deepseek-v4-pro", providerId: "deepseek" });
  });

  it("adds user models and preserves their custom reasoning levels", () => {
    const catalog = buildComposerModelCatalog({
      activeProviderId: "deepseek",
      configuredModel: "",
      providers: [],
      runtimeModels: [],
      userModels: [{
        id: "user:deepseek-reasoner",
        model: "deepseek-reasoner",
        displayName: "DeepSeek Reasoner",
        description: "Custom DeepSeek model",
        reasoningEfforts: ["minimal", "low", "medium", "high", "xhigh"],
      }],
    });

    expect(catalog).toHaveLength(1);
    expect(catalog[0]).toMatchObject({
      model: "deepseek-reasoner",
      providerId: "deepseek",
      source: "user",
      supportedReasoningEfforts: ["minimal", "low", "medium", "high", "xhigh"],
    });
  });

  it("infers DeepSeek routing for a user model while another provider is active", () => {
    const catalog = buildComposerModelCatalog({
      activeProviderId: "openai",
      configuredModel: "gpt-5.4",
      providers: [
        { id: "openai", name: "OpenAI", defaultModel: "gpt-5.4" },
        { id: "deepseek", name: "DeepSeek", defaultModel: null },
      ],
      runtimeModels: [],
      userModels: [{
        id: "user:deepseek-v4-pro",
        model: "deepseek-v4-pro",
        displayName: "DeepSeek V4 Pro",
        description: "User-added DeepSeek model",
        reasoningEfforts: ["low", "medium", "high"],
      }],
    });

    expect(catalog.find((model) => model.model === "deepseek-v4-pro")?.providerId).toBe("deepseek");
  });

  it("deduplicates models case-insensitively and prefers Runtime metadata", () => {
    const catalog = buildComposerModelCatalog({
      activeProviderId: "deepseek",
      configuredModel: "DeepSeek-Chat",
      providers: [{ id: "deepseek", name: "DeepSeek", defaultModel: "deepseek-chat" }],
      userModels: [{
        id: "user:deepseek-chat",
        model: "DEEPSEEK-CHAT",
        displayName: "User DeepSeek",
        description: "User metadata",
        reasoningEfforts: ["low", "medium", "high"],
      }],
      runtimeModels: [{
        id: "runtime-deepseek-chat",
        model: "deepseek-chat",
        displayName: "DeepSeek Chat",
        description: "Runtime metadata",
        isDefault: false,
        supportedReasoningEfforts: [{ reasoningEffort: "medium" }],
      }],
    });

    expect(catalog).toHaveLength(1);
    expect(catalog[0]).toMatchObject({ displayName: "DeepSeek Chat", providerId: "deepseek", source: "runtime" });
  });

  it("keeps the provider id for non-active provider default models", () => {
    const catalog = buildComposerModelCatalog({
      activeProviderId: "openai",
      configuredModel: "gpt-5.4",
      providers: [
        { id: "openai", name: "OpenAI", defaultModel: "gpt-5.4" },
        { id: "deepseek", name: "DeepSeek", defaultModel: "deepseek-v4-pro" },
      ],
      runtimeModels: [],
      userModels: [],
    });

    expect(catalog.find((model) => model.model === "deepseek-v4-pro")?.providerId).toBe("deepseek");
  });
});
