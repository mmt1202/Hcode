import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { Button } from "./Button";
import { IconButton } from "./IconButton";

describe("UI controls", () => {
  it("invokes a button action", async () => {
    const action = vi.fn();
    render(<Button onClick={action}>打开项目</Button>);

    await userEvent.click(screen.getByRole("button", { name: "打开项目" }));

    expect(action).toHaveBeenCalledOnce();
  });

  it("exposes an accessible label for icon actions", () => {
    render(<IconButton label="关闭面板">×</IconButton>);

    const button = screen.getByRole("button", { name: "关闭面板" });
    expect(button).toHaveAttribute("title", "关闭面板");
    expect(button).toHaveAttribute("type", "button");
  });

  it("uses a native disabled state", async () => {
    const action = vi.fn();
    render(<Button disabled onClick={action}>正在保存</Button>);

    await userEvent.click(screen.getByRole("button", { name: "正在保存" }));

    expect(action).not.toHaveBeenCalled();
  });
});
