import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { TranscriptItem } from "./TranscriptItem";

describe("TranscriptItem", () => {
  it("exposes shared presentation state around a specialized item", () => {
    render(
      <TranscriptItem
        item={{
          command: "pnpm test",
          createdAt: 1,
          id: "command-1",
          key: "thread-1:command-1",
          output: "",
          protocolItemId: "command-1",
          source: "notification",
          status: "running",
          threadId: "thread-1",
          turnId: "turn-1",
          type: "commandExecution",
        }}
      />,
    );

    const item = screen.getByTestId("timeline-item-command-1");
    expect(item).toHaveAttribute("aria-busy", "true");
    expect(item).toHaveAttribute("data-timeline-kind", "command");
    expect(item).toHaveAttribute("data-tone", "active");
    expect(item).toHaveAttribute("data-status", "running");
    expect(screen.getByRole("article", { name: "pnpm test" })).toBeInTheDocument();
    expect(screen.getByText("运行中")).toBeInTheDocument();
  });
});
