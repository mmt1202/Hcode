import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { TimelineCard } from "./TimelineCard";

describe("TimelineCard", () => {
  it("exposes running status and toggles details from the keyboard", async () => {
    const user = userEvent.setup();
    render(
      <TimelineCard
        collapsible
        icon={<span aria-hidden="true">$</span>}
        isRunning
        status="运行中"
        summary="pnpm test"
        title="执行命令"
        tone="active"
      >
        <pre>test output</pre>
      </TimelineCard>,
    );

    const card = screen.getByRole("article", { name: "执行命令" });
    expect(card).toHaveAttribute("aria-busy", "true");
    expect(card).toHaveAttribute("data-tone", "active");
    expect(screen.getByText("运行中")).toBeInTheDocument();
    expect(screen.queryByText("test output")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "展开 执行命令" }));
    expect(screen.getByText("test output")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "收起 执行命令" })).toHaveAttribute("aria-expanded", "true");
  });

  it("renders non-collapsible content without a disclosure button", () => {
    const { container } = render(
      <TimelineCard status="等待审批" title="执行构建" tone="attention">
        <p>允许执行 hvigor</p>
      </TimelineCard>,
    );

    const card = within(container);
    expect(card.queryByRole("button")).not.toBeInTheDocument();
    expect(card.getByText("允许执行 hvigor")).toBeInTheDocument();
  });
});
