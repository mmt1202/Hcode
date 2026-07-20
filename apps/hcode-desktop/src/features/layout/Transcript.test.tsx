import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { createRuntimeFixture } from "../../test/runtimeFixture";
import { Transcript } from "./Transcript";

describe("Transcript", () => {
  afterEach(cleanup);
  it("renders real turn work as a single process group", () => {
    Element.prototype.scrollTo = vi.fn();
    const runtime = createRuntimeFixture();
    runtime.selectedThread = {
      items: [
        {
          createdAt: 1, id: "reasoning-1", key: "thread-1:reasoning-1", protocolItemId: "reasoning-1",
          source: "notification", text: "分析项目", threadId: "thread-1", turnId: "turn-1", type: "reasoning",
        },
        {
          createdAt: 2, id: "tool-1", input: "src", key: "thread-1:tool-1", name: "search_files", output: "ok",
          protocolItemId: "tool-1", source: "notification", status: "completed", threadId: "thread-1", turnId: "turn-1", type: "toolCall",
        },
        {
          createdAt: 3, id: "answer-1", key: "thread-1:answer-1", protocolItemId: "answer-1",
          source: "snapshot", text: "分析完成", threadId: "thread-1", turnId: "turn-1", type: "agentMessage",
        },
      ],
      threadId: "thread-1",
      title: "任务",
      usage: { cacheReadTokens: 0, cacheWriteTokens: 0, completionTokens: 0, contextWindow: 128_000, promptTokens: 0, reasoningTokens: 0, totalCostUsd: 0 },
    };

    render(<Transcript lifecycleRuns={[]} onRunLifecycle={async () => "run-1"} runtime={runtime} />);

    expect(screen.getByTestId("process-group-turn-1:process:0")).toBeInTheDocument();
    expect(screen.getByText("分析完成")).toBeInTheDocument();
  });

  it("mounts a bounded tail window for long tasks", () => {
    Element.prototype.scrollTo = vi.fn();
    const runtime = createRuntimeFixture();
    runtime.selectedThread = {
      items: Array.from({ length: 200 }, (_, index) => ({
        createdAt: index,
        id: `agent-${index}`,
        key: `thread-1:agent-${index}`,
        protocolItemId: `agent-${index}`,
        source: "snapshot" as const,
        text: `消息 ${index}`,
        threadId: "thread-1",
        turnId: "turn-1",
        type: "agentMessage" as const,
      })),
      threadId: "thread-1",
      title: "长任务",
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

    render(<Transcript lifecycleRuns={[]} onRunLifecycle={async () => "run-1"} runtime={runtime} />);

    expect(screen.getAllByTestId(/^timeline-item-/)).toHaveLength(160);
    expect(screen.queryByText("消息 0")).not.toBeInTheDocument();
    expect(screen.getByText("消息 199")).toBeInTheDocument();
  });
});
