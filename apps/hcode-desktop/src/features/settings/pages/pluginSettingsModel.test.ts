import { describe, expect, it } from "vitest";
import type { PluginSummary } from "../../../generated/app-server/v2/PluginSummary";
import {
  filterPluginEntries,
  pluginHasUpdate,
  pluginPermissionPreview,
  type PluginWorkbenchEntry,
} from "./pluginSettingsModel";

function plugin(overrides: Partial<PluginSummary> = {}): PluginSummary {
  return {
    id: "demo",
    remotePluginId: null,
    name: "demo",
    installed: false,
    enabled: false,
    version: "1.0.0",
    localVersion: null,
    availability: "AVAILABLE",
    installPolicy: "AVAILABLE",
    authPolicy: "ON_INSTALL",
    keywords: [],
    shareContext: null,
    source: { type: "npm", package: "demo", version: "1.0.0", registry: null },
    interface: {
      displayName: "Demo",
      shortDescription: "示例插件",
      longDescription: null,
      developerName: null,
      category: "tools",
      capabilities: ["skills"],
      websiteUrl: null,
      privacyPolicyUrl: null,
      termsOfServiceUrl: null,
      defaultPrompt: null,
      brandColor: null,
      composerIcon: null,
      composerIconUrl: null,
      logo: null,
      logoDark: null,
      logoUrl: null,
      logoUrlDark: null,
      screenshots: [],
      screenshotUrls: [],
    },
    ...overrides,
  };
}

function entry(item: PluginSummary): PluginWorkbenchEntry {
  return { marketplaceName: "official", marketplacePath: null, plugin: item };
}

describe("plugin settings model", () => {
  it("detects installed plugins with a newer remote version", () => {
    expect(pluginHasUpdate(plugin({ installed: true, localVersion: "1.0.0", version: "1.1.0" }))).toBe(true);
    expect(pluginHasUpdate(plugin({ installed: true, localVersion: "1.0.0", version: "1.0.0" }))).toBe(false);
  });

  it("filters installed, update and recommended plugins", () => {
    const installed = plugin({ id: "installed", installed: true, localVersion: "1.0.0" });
    const update = plugin({ id: "update", installed: true, localVersion: "1.0.0", version: "2.0.0" });
    const featured = plugin({ id: "featured", name: "featured" });
    const entries = [entry(installed), entry(update), entry(featured)];
    expect(filterPluginEntries(entries, "installed", "", new Set())).toHaveLength(2);
    expect(filterPluginEntries(entries, "updates", "", new Set())).toEqual([entries[1]]);
    expect(filterPluginEntries(entries, "recommended", "", new Set(["featured"]))).toEqual([entries[2]]);
  });

  it("searches names, descriptions and capabilities", () => {
    const current = plugin();
    const item = entry(plugin({
      name: "reviewer",
      interface: current.interface ? {
        ...current.interface,
        displayName: "代码审查",
        shortDescription: "检查风险",
        category: "quality",
        capabilities: ["hooks"],
      } : null,
    }));
    expect(filterPluginEntries([item], "marketplace", "审查", new Set())).toHaveLength(1);
    expect(filterPluginEntries([item], "marketplace", "hooks", new Set())).toHaveLength(1);
  });

  it("summarizes permissions from details", () => {
    const summary = plugin({ authPolicy: "ON_USE" });
    const preview = pluginPermissionPreview({
      summary,
      description: null,
      marketplaceName: "official",
      marketplacePath: null,
      skills: [{} as never],
      hooks: [{} as never, {} as never],
      apps: [],
      appTemplates: [],
      mcpServers: ["server"],
      shareUrl: null,
    }, summary);
    expect(preview.authRequired).toBe(true);
    expect(preview.authPolicy).toBe("ON_USE");
    expect(preview.skills).toBe(1);
    expect(preview.hooks).toBe(2);
    expect(preview.mcpServers).toBe(1);
  });
});
