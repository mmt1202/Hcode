import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { ProcessGroup } from "./ProcessGroup";

describe("ProcessGroup", () => {
  it("summarizes completed work and reveals its real timeline items", () => {
    render(<ProcessGroup group={{
      id: "turn-1:process:0",
      items: [{
        createdAt: 1,
        id: "tool-1",
        input: "{\"path\":\"src/main.ts\"}",
        key: "thread-1:tool-1",
        name: "read_file",
        output: "ok",
        protocolItemId: "tool-1",
        source: "notification",
        status: "completed",
        threadId: "thread-1",
        turnId: "turn-1",
        type: "toolCall",
      }],
      label: "已探索",
      status: "completed",
      thoughtCount: 0,
      toolCount: 1,
      explorationCount: 1,
      modificationCount: 0,
      shellCount: 0,
      delegationCount: 0,
      turnId: "turn-1",
    }} />);

    const disclosure = screen.getByRole("button", { name: "展开 已探索" });
    expect(disclosure).toHaveTextContent("1 次工具调用");
    expect(screen.queryByText("read_file")).not.toBeInTheDocument();
    fireEvent.click(disclosure);
    expect(screen.getByText("read_file")).toBeInTheDocument();
  });
});
