import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import { createRuntimeFixture } from "../../test/runtimeFixture";
import { AppShell } from "./AppShell";

afterEach(() => {
  cleanup();
});

describe("AppShell", () => {
  it("renders one project-session navigation and the canonical task workspace", () => {
    render(<AppShell runtime={createRuntimeFixture()} recentWorkspaces={[]} onOpenSettings={() => undefined} onOpenWorkspace={(_cwd) => undefined} />);

    expect(screen.getByRole("complementary", { name: "项目与会话" })).toBeInTheDocument();
    expect(screen.getByRole("main", { name: "任务工作区" })).toBeInTheDocument();
    expect(screen.getByLabelText("HCode 输入区")).toBeInTheDocument();
    expect(screen.queryByRole("navigation", { name: "HCode 导航" })).not.toBeInTheDocument();
    expect(screen.queryByRole("complementary", { name: "HCode Inspector" })).not.toBeInTheDocument();
    expect(
      screen.getByRole("contentinfo", { name: "HCode 状态栏" }),
    ).toBeInTheDocument();
  });

  it("switches supported secondary views from project navigation", async () => {
    const user = userEvent.setup();
    render(<AppShell runtime={createRuntimeFixture()} recentWorkspaces={[]} onOpenSettings={() => undefined} onOpenWorkspace={(_cwd) => undefined} />);

    await user.click(screen.getByRole("button", { name: "审批与更改" }));
    expect(screen.getByRole("heading", { name: "工具与审批" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "插件" }));
    expect(screen.getByRole("heading", { name: "扩展中心" })).toBeInTheDocument();
  });
});
