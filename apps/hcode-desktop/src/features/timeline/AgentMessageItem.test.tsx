import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { AgentMessageItem } from "./AgentMessageItem";

describe("AgentMessageItem", () => {
  afterEach(cleanup);
  it("renders a compact authored user turn and a readable assistant document", () => {
    const { rerender } = render(
      <AgentMessageItem
        item={{
          createdAt: 1,
          id: "user-1",
          key: "thread-1:user-1",
          pending: true,
          protocolItemId: "user-1",
          source: "optimistic",
          text: "修复构建错误",
          threadId: "thread-1",
          turnId: "turn-1",
          type: "userMessage",
        }}
      />,
    );

    expect(screen.getByTestId("conversation-message-user-1")).toHaveClass("hcode-conversation-message--user");
    expect(screen.getByText("发送中")).toBeInTheDocument();

    rerender(
      <AgentMessageItem
        item={{
          createdAt: 2,
          id: "agent-1",
          key: "thread-1:agent-1",
          protocolItemId: "agent-1",
          source: "notification",
          text: "已定位问题。\n\n```ts\nconst answer = true;\n```",
          threadId: "thread-1",
          turnId: "turn-1",
          type: "agentMessage",
        }}
      />,
    );

    const assistant = screen.getByTestId("conversation-message-agent-1");
    expect(assistant).toHaveClass("hcode-conversation-message--assistant");
    expect(assistant).toHaveTextContent("const answer = true;");
    expect(assistant.querySelector("pre code")).not.toBeNull();
  });

  it("renders GFM and copies fenced code", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText } });
    render(
      <AgentMessageItem
        item={{
          createdAt: 2,
          id: "agent-markdown",
          key: "thread-1:agent-markdown",
          protocolItemId: "agent-markdown",
          source: "snapshot",
          text: "| 文件 | 状态 |\n| --- | --- |\n| app.ts | 完成 |\n\n- [x] 已修复\n\n```ts\nconst ready = true;\n```",
          threadId: "thread-1",
          turnId: "turn-1",
          type: "agentMessage",
        }}
      />,
    );

    expect(screen.getByRole("table")).toBeInTheDocument();
    expect(screen.getByRole("checkbox")).toBeChecked();
    fireEvent.click(screen.getByRole("button", { name: "复制代码" }));
    expect(writeText).toHaveBeenCalledWith("const ready = true;");
  });

  it("copies the complete Agent answer", () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText } });
    render(
      <AgentMessageItem item={{
        createdAt: 2, id: "agent-copy", key: "thread-1:agent-copy", protocolItemId: "agent-copy",
        source: "snapshot", text: "完整回答", threadId: "thread-1", turnId: "turn-1", type: "agentMessage",
      }} />,
    );

    fireEvent.click(screen.getByRole("button", { name: "复制消息" }));
    expect(writeText).toHaveBeenCalledWith("完整回答");
  });

  it("renders persisted files, images, skills, and mentions from the real user message", () => {
    render(
      <AgentMessageItem item={{
        attachments: [
          { kind: "localImage", label: "screen.png", source: "D:/project/screen.png" },
          { kind: "skill", label: "harmony-build", source: "D:/skills/harmony-build/SKILL.md" },
          { kind: "mention", label: "EntryAbility.ets", source: "D:/project/EntryAbility.ets" },
        ],
        createdAt: 1, id: "user-files", key: "thread-1:user-files", protocolItemId: "user-files",
        source: "snapshot", text: "检查这些内容", threadId: "thread-1", turnId: "turn-1", type: "userMessage",
      }} />,
    );

    expect(screen.getByText("screen.png")).toBeInTheDocument();
    expect(screen.getByText("harmony-build")).toBeInTheDocument();
    expect(screen.getByText("EntryAbility.ets")).toBeInTheDocument();
  });
});
