import { afterEach, describe, expect, it } from "vitest";
import { settingsFieldDefinitions } from "./settingsSchema";
import { findSettingsFieldTarget, settingsFieldTargetIds, settingsFieldTargetSelector } from "./settingsFieldTargets";

const phaseTwoPages = new Set([
  "plugins",
  "bots",
  "hooks",
  "harmony",
  "openharmonyDocs",
  "data",
  "telemetry",
  "updates",
  "licenses",
  "version",
]);

afterEach(() => {
  document.body.replaceChildren();
});

describe("settings field targets", () => {
  it("provides a stable target for every phase-two field", () => {
    const fields = settingsFieldDefinitions.filter((definition) => phaseTwoPages.has(definition.pageId));
    expect(fields.length).toBeGreaterThan(0);
    for (const field of fields) {
      expect(settingsFieldTargetSelector(field.id), field.id).toBeTruthy();
    }
  });

  it("does not contain unknown field ids", () => {
    const knownIds = new Set(settingsFieldDefinitions.map((definition) => definition.id));
    for (const fieldId of settingsFieldTargetIds()) {
      expect(knownIds.has(fieldId), fieldId).toBe(true);
    }
  });

  it("prefers the real workbench region over the search-location banner", () => {
    document.body.innerHTML = `
      <section data-setting-id="plugins.installed" id="search-banner"></section>
      <section class="settings-plugin-catalog" id="plugin-workbench"></section>
    `;
    expect(findSettingsFieldTarget("plugins.installed")?.id).toBe("plugin-workbench");
  });

  it("falls back to an explicit data-setting-id for pages without a mapped selector", () => {
    document.body.innerHTML = `<section data-setting-id="general.language" id="language-setting"></section>`;
    expect(findSettingsFieldTarget("general.language")?.id).toBe("language-setting");
  });

  it("returns null when neither a mapping target nor explicit anchor exists", () => {
    expect(findSettingsFieldTarget("plugins.installed")).toBeNull();
  });
});
