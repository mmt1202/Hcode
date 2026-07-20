import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { createRuntimeFixture } from "../../test/runtimeFixture";
import { Composer } from "./Composer";

afterEach(cleanup);

function renderComposer(activeTurnId: string | null = null) {
  const runtime = createRuntimeFixture();
  runtime.selectedThread = {
    activeTurnId,
    items: [],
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
  runtime.selectedThreadId = "thread-1";
  runtime.interruptSelectedTurn = vi.fn().mockResolvedValue({});
  runtime.steerSelectedTurn = vi.fn().mockResolvedValue({ turnId: activeTurnId ?? "turn-1" });
  const onSend = vi.fn().mockResolvedValue(undefined);
  render(
    <Composer
      modelLabel="gpt-5"
      onRunLifecycle={vi.fn().mockResolvedValue("")}
      onSend={onSend}
      runtime={runtime}
    />,
  );
  return { onSend, runtime };
}

describe("Composer", () => {
  it("stops an active task from the empty composer", async () => {
    const user = userEvent.setup();
    const { runtime } = renderComposer("turn-1");

    await user.click(screen.getByRole("button", { name: "停止任务" }));

    expect(runtime.interruptSelectedTurn).toHaveBeenCalledOnce();
  });

  it("steers an active turn instead of starting another task", async () => {
    const user = userEvent.setup();
    const { onSend, runtime } = renderComposer("turn-1");
    await user.type(screen.getByRole("textbox"), "先修表单校验");

    await user.click(screen.getByRole("button", { name: "追加要求" }));

    expect(runtime.steerSelectedTurn).toHaveBeenCalledWith("先修表单校验");
    expect(onSend).not.toHaveBeenCalled();
  });

  it("sends a new turn from the idle composer", async () => {
    const user = userEvent.setup();
    const { onSend } = renderComposer();
    await user.type(screen.getByRole("textbox"), "分析项目{Enter}");

    expect(onSend).toHaveBeenCalledWith("分析项目");
  });
});
