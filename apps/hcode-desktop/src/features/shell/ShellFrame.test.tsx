import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { ShellFrame } from "./ShellFrame";

describe("ShellFrame", () => {
  it("renders desktop regions with stable accessible names", () => {
    render(
      <ShellFrame
        inspector={<div>inspector</div>}
        sidebar={<div>sidebar</div>}
        statusBar={<div>status</div>}
        task={<div>task</div>}
        titleBar={<div>title</div>}
      />,
    );

    expect(screen.getByRole("application", { name: "HCode Desktop" })).toBeInTheDocument();
    expect(screen.getByRole("main", { name: "任务工作区" })).toBeInTheDocument();
    expect(screen.getByRole("complementary", { name: "项目与任务" })).toBeInTheDocument();
    expect(screen.getByRole("complementary", { name: "HCode Inspector" })).toBeInTheDocument();
    expect(screen.getByRole("contentinfo", { name: "HCode 状态栏" })).toBeInTheDocument();
  });

  it("omits optional panels without leaving empty landmarks", () => {
    const { container } = render(
      <ShellFrame
        sidebar={null}
        statusBar={<div>status</div>}
        task={<div>task</div>}
        titleBar={<div>title</div>}
      />,
    );

    const frame = within(container);
    expect(frame.queryByRole("complementary")).not.toBeInTheDocument();
    expect(frame.getByRole("main", { name: "任务工作区" })).toBeInTheDocument();
  });
});
