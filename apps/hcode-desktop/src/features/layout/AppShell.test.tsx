import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import { createRuntimeFixture } from "../../test/runtimeFixture";
import { AppShell } from "./AppShell";

afterEach(() => {
  cleanup();
});

describe("AppShell", () => {
  it("renders navigation, transcript, composer, inspector, and status bar", () => {
    render(<AppShell runtime={createRuntimeFixture()} recentWorkspaces={[]} onOpenSettings={() => undefined} onOpenWorkspace={(_cwd) => undefined} />);

    expect(
      screen.getByRole("navigation", { name: "HCode 导航" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("main", { name: "任务对话" })).toBeInTheDocument();
    expect(screen.getByLabelText("HCode 输入区")).toBeInTheDocument();
    expect(
      screen.getByRole("complementary", { name: "HCode Inspector" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("contentinfo", { name: "HCode 状态栏" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "搜索" })).toBeInTheDocument();
  });

  it("switches desktop workspace pages from the side rail", async () => {
    const user = userEvent.setup();
    render(<AppShell runtime={createRuntimeFixture()} recentWorkspaces={[]} onOpenSettings={() => undefined} onOpenWorkspace={(_cwd) => undefined} />);

    await user.click(screen.getByRole("button", { name: "搜索" }));
    expect(screen.getByRole("heading", { name: "全局搜索" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "审批" }));
    expect(screen.getByRole("heading", { name: "工具与审批" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "统计" }));
    expect(screen.getByRole("heading", { name: "运行统计" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "插件" }));
    expect(screen.getByRole("heading", { name: "扩展中心" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "分析" }));
    expect(screen.getByRole("heading", { name: "项目分析报告" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "诊断" }));
    expect(screen.getByRole("heading", { name: "构建诊断" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "文档" }));
    expect(screen.getByRole("heading", { name: "OpenHarmony Docs" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "迁移" }));
    expect(screen.getByRole("heading", { name: "迁移复刻" })).toBeInTheDocument();
  });
});
