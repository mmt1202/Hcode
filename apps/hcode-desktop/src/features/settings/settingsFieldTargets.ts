const SETTINGS_FIELD_TARGET_SELECTORS: Record<string, string> = {
  "plugins.marketplaces": ".settings-plugin-sources",
  "plugins.installed": ".settings-plugin-catalog",
  "plugins.permissions": ".settings-plugin-detail",

  "bots.gateway": ".settings-bot-overview",
  "bots.platform": ".settings-bot-platforms",
  "bots.token": ".settings-bot-connection-form label:nth-of-type(4)",
  "bots.pairing": ".settings-bot-platforms > header button",
  "bots.access": ".settings-bot-access",

  "hooks.scope": ".settings-automation-overview",
  "hooks.event": ".settings-automation-editor .settings-control-field",
  "hooks.matcher": ".settings-automation-editor .settings-control-grid > label:nth-of-type(1)",
  "hooks.timeout": ".settings-automation-editor .settings-control-grid > label:nth-of-type(2)",
  "hooks.script": ".settings-automation-editor .settings-control-grid > label:nth-of-type(4)",

  "harmony.workspace": ".settings-harmony-context",
  "harmony.toolchain": ".settings-harmony-tools",
  "harmony.projectAnalysis": ".settings-harmony-analysis",

  "openharmonyDocs.source": ".settings-docs-source",
  "openharmonyDocs.index": ".settings-docs-lifecycle",
  "openharmonyDocs.search": ".settings-docs-search",

  "data.exportAll": ".settings-data-exports article:nth-child(1)",
  "data.exportConversation": ".settings-data-exports article:nth-child(2)",
  "data.exportConfiguration": ".settings-data-exports article:nth-child(3)",
  "data.exportMemory": ".settings-data-exports article:nth-child(4)",
  "data.cache": ".settings-data-retention",

  "telemetry.enabled": ".settings-telemetry-master",
  "telemetry.errors": ".settings-telemetry-categories article:nth-child(1)",
  "telemetry.performance": ".settings-telemetry-categories article:nth-child(2)",
  "telemetry.usage": ".settings-telemetry-categories article:nth-child(3)",

  "updates.channel": ".settings-update-channel",
  "updates.autoCheck": ".settings-update-toggles label:nth-child(1)",
  "updates.autoDownload": ".settings-update-toggles label:nth-child(2)",
  "updates.manifest": ".settings-update-manifest",

  "licenses.product": ".settings-license-boundary",
  "licenses.thirdParty": ".settings-license-inventory",

  "version.components": ".settings-version-build",
  "version.runtime": ".settings-version-runtime",
  "version.supportBundle": ".settings-version-actions",
};

export function settingsFieldTargetSelector(fieldId: string) {
  return SETTINGS_FIELD_TARGET_SELECTORS[fieldId] ?? null;
}

export function settingsFieldTargetIds() {
  return Object.keys(SETTINGS_FIELD_TARGET_SELECTORS);
}

export function findSettingsFieldTarget(fieldId: string, root: ParentNode = document): HTMLElement | null {
  const mappedSelector = settingsFieldTargetSelector(fieldId);
  const mappedTarget = mappedSelector ? root.querySelector<HTMLElement>(mappedSelector) : null;
  if (mappedTarget) return mappedTarget;
  const escaped = fieldId.replace(/"/g, "\\\"");
  return root.querySelector<HTMLElement>(`[data-setting-id="${escaped}"]`);
}
