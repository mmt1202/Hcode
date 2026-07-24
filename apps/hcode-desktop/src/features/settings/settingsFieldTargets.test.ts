import { describe, expect, it } from "vitest";
import { settingsFieldDefinitions } from "./settingsSchema";
import { settingsFieldTargetIds, settingsFieldTargetSelector } from "./settingsFieldTargets";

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
});
