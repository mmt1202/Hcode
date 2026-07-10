import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { createRuntimeFixture } from "../../test/runtimeFixture";
import { settingsSections } from "./settingsCatalog";
import { SettingsCenter } from "./SettingsCenter";

describe("SettingsCenter", () => {
  it("contains the complete HCode settings catalog", () => {
    const labels = settingsSections.flatMap((section) =>
      section.pages.map((page) => page.label),
    );

    expect(labels).toEqual([
      "常规",
      "外观",
      "配置",
      "个性化",
      "键盘快捷键",
      "MCP 服务器",
      "浏览器",
      "电脑操控",
      "插件",
      "机器人接入",
      "模型与 Provider",
      "密钥与安全",
      "权限与审批",
      "上下文与成本",
      "Git",
      "环境",
      "工作区",
      "Hooks",
      "Harmony 工具链",
      "OpenHarmony 文档",
      "Skills",
      "知识与记忆",
      "迁移复刻",
      "AppGallery",
      "已归档对话",
      "数据导入导出",
      "日志和诊断",
      "更新",
      "许可证",
      "版本",
      "遥测",
    ]);
  });

  it("renders a Codex-like full-page settings center", () => {
    render(
      <SettingsCenter
        runtime={createRuntimeFixture()}
        onBackToWorkspace={() => undefined}
        onOpenWorkspace={() => undefined}
      />,
    );

    expect(screen.getByRole("navigation", { name: "设置分类" })).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "设置内容" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "模型与 Provider" })).toBeInTheDocument();
  });
});
