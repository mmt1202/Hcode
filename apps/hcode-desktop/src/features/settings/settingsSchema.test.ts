import { describe, expect, it } from "vitest";
import {
  defaultScopeForPage,
  resolveEffectiveSettingValue,
  searchSettingsFields,
  supportedScopesForPage,
} from "./settingsSchema";

describe("settingsSchema", () => {
  it("按字段名称、别名和配置键搜索设置", () => {
    expect(searchSettingsFields("DeepSeek")[0]?.id).toBe("models.providers");
    expect(searchSettingsFields("approval_policy").map((item) => item.id)).toContain("permissions.executionMode");
    expect(searchSettingsFields("字体").map((item) => item.id)).toEqual(expect.arrayContaining([
      "appearance.fontFamily",
      "appearance.monoFontFamily",
    ]));
    expect(searchSettingsFields("勿扰")[0]?.id).toBe("notifications.quietHours");
    expect(searchSettingsFields("任务完成").map((item) => item.id)).toContain("notifications.events");
  });

  it("普通模式隐藏高级设置，高级模式可以搜索", () => {
    expect(searchSettingsFields("TOML").some((item) => item.id === "models.providerConfig")).toBe(false);
    expect(searchSettingsFields("TOML", true).some((item) => item.id === "models.providerConfig")).toBe(true);
  });

  it("汇总页面支持的作用域并返回默认作用域", () => {
    expect(supportedScopesForPage("appearance")).toEqual(["user"]);
    expect(supportedScopesForPage("notifications")).toEqual(["user", "local"]);
    expect(supportedScopesForPage("hooks")).toEqual(["workspace", "managed"]);
    expect(defaultScopeForPage("hooks")).toBe("workspace");
  });

  it("按 managed、local、workspace、user、default 的优先级解析有效值", () => {
    expect(resolveEffectiveSettingValue({
      defaultValue: "default",
      user: { value: "user" },
      workspace: { value: "workspace" },
      local: { value: "local" },
      managed: { value: "managed" },
    })).toEqual({ value: "managed", source: "managed", locked: true });

    expect(resolveEffectiveSettingValue({
      defaultValue: false,
      user: { value: true },
      workspace: { value: false },
    })).toEqual({ value: false, source: "workspace", locked: false });

    expect(resolveEffectiveSettingValue({ defaultValue: 14 })).toEqual({
      value: 14,
      source: "default",
      locked: false,
    });
  });
});
