import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { createRuntimeFixture } from "../../test/runtimeFixture";
import { AppShell } from "./AppShell";

describe("AppShell", () => {
  it("renders navigation, transcript, composer, inspector, and status bar", () => {
    render(<AppShell runtime={createRuntimeFixture()} onOpenSettings={() => undefined} />);

    expect(
      screen.getByRole("navigation", { name: "HCode 导航" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("main", { name: "任务对话" })).toBeInTheDocument();
    expect(screen.getByLabelText("HCode 输入区")).toBeInTheDocument();
    expect(
      screen.getByRole("complementary", { name: "HCode Inspector" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("contentinfo", { name: "HCode 状态栏" }),
    ).toBeInTheDocument();
  });
});
