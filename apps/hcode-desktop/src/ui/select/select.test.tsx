import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { ChoiceCards } from "./ChoiceCards";
import { HCodeSelect } from "./HCodeSelect";
import { SegmentedControl } from "./SegmentedControl";

function SelectHarness({ searchable = false }: { searchable?: boolean }) {
  const [value, setValue] = useState("on-request");
  return (
    <HCodeSelect
      ariaLabel="审批模式"
      searchable={searchable}
      searchPlaceholder="搜索审批模式"
      value={value}
      onChange={setValue}
      options={[
        { value: "untrusted", label: "始终请求批准", description: "所有操作都确认", group: "安全" },
        { value: "on-request", label: "风险操作时批准", description: "按需确认", badge: "推荐", group: "安全" },
        { value: "never", label: "不请求批准", description: "完全访问", group: "高级" },
      ]}
    />
  );
}

describe("HCodeSelect", () => {
  it("opens a custom listbox and commits a pointer selection", async () => {
    const user = userEvent.setup();
    render(<SelectHarness />);

    const trigger = screen.getByRole("button", { name: "审批模式" });
    expect(trigger).toHaveTextContent("风险操作时批准");

    await user.click(trigger);
    expect(await screen.findByRole("listbox", { name: "审批模式" })).toBeInTheDocument();
    await user.click(screen.getByRole("option", { name: /始终请求批准/ }));

    expect(trigger).toHaveTextContent("始终请求批准");
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
  });

  it("supports keyboard navigation and enter selection", async () => {
    const user = userEvent.setup();
    render(<SelectHarness />);

    const trigger = screen.getByRole("button", { name: "审批模式" });
    trigger.focus();
    await user.keyboard("{ArrowDown}{ArrowDown}{Enter}");

    expect(trigger).toHaveTextContent("不请求批准");
  });

  it("filters searchable options without using a native select", async () => {
    const user = userEvent.setup();
    render(<SelectHarness searchable />);

    await user.click(screen.getByRole("button", { name: "审批模式" }));
    const search = await screen.findByRole("textbox", { name: "搜索审批模式" });
    await user.type(search, "完全访问");

    expect(screen.getByRole("option", { name: /不请求批准/ })).toBeInTheDocument();
    expect(screen.queryByRole("option", { name: /始终请求批准/ })).not.toBeInTheDocument();
    expect(document.querySelector("select")).toBeNull();
  });
});

describe("shared choice controls", () => {
  it("emits segmented-control changes", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <SegmentedControl
        ariaLabel="Transport"
        value="stdio"
        onChange={onChange}
        options={[
          { value: "stdio", label: "stdio" },
          { value: "http", label: "HTTP / SSE" },
        ]}
      />,
    );

    await user.click(screen.getByRole("radio", { name: "HTTP / SSE" }));
    expect(onChange).toHaveBeenCalledWith("http");
  });

  it("emits choice-card changes and exposes selected state", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <ChoiceCards
        ariaLabel="Sandbox"
        value="workspace-write"
        onChange={onChange}
        options={[
          { value: "read-only", label: "只读", description: "不能修改文件" },
          { value: "workspace-write", label: "工作区写入", description: "可修改当前项目" },
        ]}
      />,
    );

    expect(screen.getByRole("radio", { name: /工作区写入/ })).toHaveAttribute("aria-checked", "true");
    await user.click(screen.getByRole("radio", { name: /只读/ }));
    expect(onChange).toHaveBeenCalledWith("read-only");
  });
});
