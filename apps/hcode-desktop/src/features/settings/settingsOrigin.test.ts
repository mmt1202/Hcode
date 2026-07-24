import { describe, expect, it } from "vitest";
import type { SettingsFieldDefinition } from "./settingsSchema";
import {
  configLayerSourceLabel,
  originInfoForField,
  settingsSourceFromConfigLayer,
} from "./settingsOrigin";

const field: SettingsFieldDefinition = {
  id: "models.defaultModel",
  pageId: "models",
  label: "默认执行模型",
  description: "测试字段",
  configKeys: ["model"],
  scopes: ["user", "workspace"],
  defaultScope: "user",
};

describe("settingsOrigin", () => {
  it("maps runtime layer sources to product scopes", () => {
    expect(settingsSourceFromConfigLayer({ type: "project", dotCodexFolder: "D:/HCode/.hcode" })).toBe("workspace");
    expect(settingsSourceFromConfigLayer({ type: "user", file: "C:/Users/test/.hcode/config.toml", profile: null })).toBe("user");
    expect(settingsSourceFromConfigLayer({ type: "sessionFlags" })).toBe("local");
    expect(settingsSourceFromConfigLayer({ type: "enterpriseManaged", id: "policy-1", name: "Company policy" })).toBe("managed");
  });

  it("marks managed origins as locked", () => {
    expect(originInfoForField(field, {
      model: {
        name: { type: "enterpriseManaged", id: "policy-1", name: "Company policy" },
        version: "3",
      },
    })).toEqual({
      label: "企业策略 · Company policy",
      locked: true,
      source: "managed",
      version: "3",
    });
  });

  it("resolves parent or child origin keys for nested settings", () => {
    const nestedField = { ...field, configKeys: ["sandbox_workspace_write.network_access"] };
    expect(originInfoForField(nestedField, {
      sandbox_workspace_write: {
        name: { type: "project", dotCodexFolder: "D:/HCode/.hcode" },
        version: "1",
      },
    })?.source).toBe("workspace");
  });

  it("formats user profile origins", () => {
    expect(configLayerSourceLabel({
      type: "user",
      file: "C:/Users/test/.hcode/config.toml",
      profile: "Harmony",
    })).toBe("用户配置 · Harmony");
  });
});
