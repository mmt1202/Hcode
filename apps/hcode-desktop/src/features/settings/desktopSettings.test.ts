import { describe, expect, it } from "vitest";
import { detectLocale, normalizeLocalePreference, translateForLocale } from "../i18n/i18n";
import {
  apiKeyEnvFromProviderName,
  inferredVisionModels,
  isLikelyChatModel,
  providerModelCandidates,
} from "../providers/providerModels";
import {
  formatShortcutCombo,
  normalizeShortcutBindings,
  parseShortcutString,
  resolvedShortcutCombo,
  shortcutAcceptsCombo,
  shortcutConflicts,
  shortcutDefinition,
} from "../shortcuts/keyboardShortcuts";
import { settingsSections } from "./settingsCatalog";

describe("Reasonix settings foundation migration", () => {
  it("migrates legacy string shortcuts into typed combos", () => {
    const bindings = normalizeShortcutBindings({
      commandPalette: "Shift + Control + P",
      openSettings: "Command + Comma",
      newThread: { key: "N", ctrl: true },
    });
    expect(bindings["commandPalette.open"]).toEqual({ key: "p", ctrl: true, meta: false, alt: false, shift: true });
    expect(bindings["settings.open"]).toEqual({ key: ",", ctrl: false, meta: true, alt: false, shift: false });
    expect(bindings["app.newThread"]).toEqual({ key: "n", ctrl: true, meta: false, alt: false, shift: false });
  });

  it("formats shortcuts by platform and keeps defaults conflict-free", () => {
    expect(formatShortcutCombo(parseShortcutString("Meta+Shift+P"), "darwin")).toBe("⌘⇧P");
    expect(formatShortcutCombo(parseShortcutString("Ctrl+Shift+P"), "windows")).toBe("Ctrl+Shift+P");
    expect(shortcutConflicts({}, "windows")).toEqual([]);
    expect(formatShortcutCombo(resolvedShortcutCombo("view.inbox", {}, "windows"), "windows")).toBe("Ctrl+Shift+U");
  });

  it("allows customizing every action consumed by AppShell", () => {
    expect(shortcutDefinition("workspace.open").configurable).toBe(true);
    expect(shortcutDefinition("sidebar.toggle").configurable).toBe(true);
    expect(shortcutDefinition("inspector.toggle").configurable).toBe(true);
    expect(shortcutDefinition("view.search").configurable).toBe(true);
  });

  it("enforces action-specific key constraints", () => {
    expect(shortcutAcceptsCombo("navigation.back", { key: "ArrowLeft", alt: true })).toBe(true);
    expect(shortcutAcceptsCombo("navigation.back", { key: "ArrowRight", alt: true })).toBe(false);
    expect(shortcutAcceptsCombo("composer.focus", { key: "Enter", ctrl: true })).toBe(true);
    expect(shortcutAcceptsCombo("composer.focus", { key: "x", ctrl: true })).toBe(false);
    expect(shortcutAcceptsCombo("settings.open", { key: "k", ctrl: true })).toBe(true);
  });

  it("detects desktop locale preferences and interpolates translations", () => {
    expect(normalizeLocalePreference("zh")).toBe("zh-CN");
    expect(detectLocale("system", "zh-Hant-HK")).toBe("zh-TW");
    expect(detectLocale("system", "en-GB")).toBe("en-US");
    expect(translateForLocale("en-US", "settings.update.available", { version: "1.2.3" })).toContain("1.2.3");
  });

  it("builds stable API key environment names", () => {
    expect(apiKeyEnvFromProviderName("OpenRouter")).toBe("OPENROUTER_API_KEY");
    expect(apiKeyEnvFromProviderName("9Router")).toBe("CUSTOM_9ROUTER_API_KEY");
    expect(apiKeyEnvFromProviderName("中文供应商")).toMatch(/^CUSTOM_[0-9a-f]{8}_API_KEY$/);
  });

  it("filters non-chat models and infers vision candidates", () => {
    expect(isLikelyChatModel("text-embedding-3-large")).toBe(false);
    expect(providerModelCandidates([], ["deepseek-chat", "text-embedding-3-large", "gpt-4o-mini"]))
      .toEqual(["deepseek-chat", "gpt-4o-mini"]);
    expect(inferredVisionModels(["deepseek-chat", "gpt-4o-mini", "qwen-vl-max"]))
      .toEqual(["gpt-4o-mini", "qwen-vl-max"]);
  });

  it("keeps duplicate workbenches out of settings navigation", () => {
    const ids = settingsSections.flatMap((section) => section.pages.map((page) => page.id));
    expect(ids).not.toContain("memory");
    expect(ids).not.toContain("migration");
    expect(ids).not.toContain("diagnostics");
    expect(ids).not.toContain("appgallery");
    expect(ids).not.toContain("secrets");
    expect(ids).toEqual(expect.arrayContaining(["general", "appearance", "keyboard", "models", "mcp", "bots", "hooks", "data", "telemetry", "updates"]));
  });
});
