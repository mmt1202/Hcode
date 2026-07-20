import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { createRuntimeFixture } from "../../test/runtimeFixture";
import { Inspector } from "./Inspector";

afterEach(cleanup);

describe("Inspector", () => {
  it("opens real command output in the terminal workbench", () => {
    const runtime = createRuntimeFixture();
    runtime.selectedThread = {
      activeTurnId: null,
      items: [{
        command: "pnpm test",
        createdAt: 1,
        cwd: "D:/Hcode",
        durationMs: 830,
        exitCode: 0,
        id: "command-1",
        key: "thread-1:command-1",
        output: "62 tests passed",
        protocolItemId: "command-1",
        source: "snapshot",
        status: "completed",
        threadId: "thread-1",
        turnId: "turn-1",
        type: "commandExecution",
      }],
      threadId: "thread-1",
      title: "验证客户端",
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

    render(<Inspector runtime={runtime} target={{ kind: "timelineItem", key: "thread-1:command-1" }} />);

    expect(screen.getByRole("tab", { name: "终端" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByText("pnpm test")).toBeInTheDocument();
    expect(screen.getByText("62 tests passed")).toBeInTheDocument();
    expect(screen.getByText("退出码 0")).toBeInTheDocument();
  });
});
