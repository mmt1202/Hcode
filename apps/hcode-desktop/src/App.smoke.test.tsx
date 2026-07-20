import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import App from "./App";

describe("App", () => {
  it("renders the HCode workspace shell", () => {
    render(<App />);

    expect(
      screen.getByRole("navigation", { name: "全局导航" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("main", { name: "任务工作区" })).toBeInTheDocument();
  });
});
