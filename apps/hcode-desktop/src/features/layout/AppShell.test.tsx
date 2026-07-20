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

    expect(screen.getByRole("complementary", { name: "项目与任务" })).toBeInTheDocument();
    expect(screen.getByRole("main", { name: "任务工作区" })).toBeInTheDocument();
    expect(screen.getByLabelText("HCode 输入区")).toBeInTheDocument();
    expect(screen.getByText("从一个明确目标开始，HCode 会在当前工作区规划、执行并验证。"))
      .toBeInTheDocument();
    expect(screen.queryByRole("navigation", { name: "HCode 导航" })).not.toBeInTheDocument();
    expect(screen.queryByRole("complementary", { name: "HCode Inspector" })).not.toBeInTheDocument();
    expect(
      screen.getByRole("contentinfo", { name: "HCode 状态栏" }),
    ).toBeInTheDocument();
  });

  it("switches supported secondary views from project navigation", async () => {
    const user = userEvent.setup();
    render(<AppShell runtime={createRuntimeFixture()} recentWorkspaces={[]} onOpenSettings={() => undefined} onOpenWorkspace={(_cwd) => undefined} />);

    await user.click(screen.getByRole("button", { name: "插件" }));
    expect(screen.getByRole("heading", { name: "插件" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "拉取请求" }));
    expect(screen.getByRole("heading", { name: "拉取请求" })).toBeInTheDocument();
  });

  it("opens the Inspector on the matching tab from a timeline item", async () => {
    const user = userEvent.setup();
    const runtime = createRuntimeFixture();
    runtime.selectedThreadId = "thread-1";
    runtime.selectedThread = {
      activeTurnId: null,
      items: [{
        createdAt: 1,
        filePath: "src/login.ts",
        hunks: ["+export const login = true"],
        id: "diff-1",
        key: "thread-1:diff-1",
        protocolItemId: "diff-1",
        source: "snapshot",
        status: "completed",
        threadId: "thread-1",
        turnId: "turn-1",
        type: "diff",
      }],
      threadId: "thread-1",
      title: "修复登录",
      usage: {
        cacheReadTokens: 0,
        cacheWriteTokens: 0,
        completionTokens: 0,
        contextWindow: 128_000,
        promptTokens: 0,
        reasoningTokens: 0,
        totalCostUsd: 0,
      },
    };
    render(<AppShell runtime={runtime} recentWorkspaces={[]} onOpenSettings={() => undefined} onOpenWorkspace={(_cwd) => undefined} />);

    await user.click(screen.getByRole("button", { name: "在详情中打开 文件变更" }));

    expect(screen.getByRole("complementary", { name: "HCode Inspector" })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "变更" })).toHaveAttribute("aria-selected", "true");
  });
});
