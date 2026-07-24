import { describe, expect, it } from "vitest";
import { modelSettingsTabForField } from "./ModelSettingsWorkbench";

describe("modelSettingsTabForField", () => {
  it.each([
    ["models.providers", "providers"],
    ["models.modelList", "models"],
    ["models.defaultModel", "routing"],
    ["models.planningModel", "routing"],
    ["models.routing", "routing"],
    ["models.apiKey", "secrets"],
  ] as const)("routes %s to %s", (fieldId, expected) => {
    expect(modelSettingsTabForField(fieldId, false)).toBe(expected);
  });

  it("only opens provider advanced configuration in advanced mode", () => {
    expect(modelSettingsTabForField("models.providerConfig", false)).toBe("providers");
    expect(modelSettingsTabForField("models.providerConfig", true)).toBe("advanced");
  });

  it("returns null for unrelated fields", () => {
    expect(modelSettingsTabForField("permissions.network", true)).toBeNull();
    expect(modelSettingsTabForField(null, true)).toBeNull();
  });
});
