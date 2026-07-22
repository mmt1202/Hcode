import type { DictKey, Translator } from "../i18n/i18n";
import type { SettingsPageDefinition, SettingsPageId, SettingsSectionDefinition } from "./settingsTypes";

const sectionKeys: Record<string, DictKey> = {
  personal: "settings.section.personal",
  coding: "settings.section.coding",
  integrations: "settings.section.integrations",
  hcode: "settings.section.hcode",
  privacy: "settings.section.privacy",
  about: "settings.section.about",
};

const pageKeys: Partial<Record<SettingsPageId, { label: DictKey; description: DictKey }>> = {
  general: { label: "settings.page.general.label", description: "settings.page.general.description" },
  appearance: { label: "settings.page.appearance.label", description: "settings.page.appearance.description" },
  keyboard: { label: "settings.page.keyboard.label", description: "settings.page.keyboard.description" },
  models: { label: "settings.page.models.label", description: "settings.page.models.description" },
  permissions: { label: "settings.page.permissions.label", description: "settings.page.permissions.description" },
  mcp: { label: "settings.page.mcp.label", description: "settings.page.mcp.description" },
  plugins: { label: "settings.page.plugins.label", description: "settings.page.plugins.description" },
  bots: { label: "settings.page.bots.label", description: "settings.page.bots.description" },
  hooks: { label: "settings.page.hooks.label", description: "settings.page.hooks.description" },
  harmony: { label: "settings.page.harmony.label", description: "settings.page.harmony.description" },
  openharmonyDocs: { label: "settings.page.openharmonyDocs.label", description: "settings.page.openharmonyDocs.description" },
  skills: { label: "settings.page.skills.label", description: "settings.page.skills.description" },
  data: { label: "settings.page.data.label", description: "settings.page.data.description" },
  telemetry: { label: "settings.page.telemetry.label", description: "settings.page.telemetry.description" },
  updates: { label: "settings.page.updates.label", description: "settings.page.updates.description" },
  licenses: { label: "settings.page.licenses.label", description: "settings.page.licenses.description" },
  version: { label: "settings.page.version.label", description: "settings.page.version.description" },
};

export function settingsSectionLabel(section: SettingsSectionDefinition, t: Translator): string {
  const key = sectionKeys[section.id];
  return key ? t(key) : section.label;
}

export function settingsPageLabel(page: SettingsPageDefinition, t: Translator): string {
  const keys = pageKeys[page.id];
  return keys ? t(keys.label) : page.label;
}

export function settingsPageDescription(page: SettingsPageDefinition, t: Translator): string {
  const keys = pageKeys[page.id];
  return keys ? t(keys.description) : page.description;
}
