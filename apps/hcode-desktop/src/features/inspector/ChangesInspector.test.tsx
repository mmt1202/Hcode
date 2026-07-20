import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { createRuntimeFixture } from "../../test/runtimeFixture";
import { ChangesInspector } from "./ChangesInspector";

afterEach(cleanup);

describe("ChangesInspector", () => {
  it("renders a navigable semantic diff instead of one raw pre block", async () => {
    const user = userEvent.setup();
    const runtime = createRuntimeFixture();
    runtime.gitDiffToRemote = {
      diff: `diff --git a/src/a.ts b/src/a.ts
--- a/src/a.ts
+++ b/src/a.ts
@@ -1 +1 @@
-old
+new
diff --git a/src/b.ts b/src/b.ts
--- a/src/b.ts
+++ b/src/b.ts
@@ -1 +1,2 @@
 keep
+added`,
      sha: "abc123",
    };

    render(<ChangesInspector runtime={runtime} />);

    expect(screen.getAllByText("2 个文件")).toHaveLength(2);
    expect(screen.getByLabelText("变更统计")).toHaveTextContent("+2");
    expect(screen.getByLabelText("变更统计")).toHaveTextContent("−1");
    await user.click(screen.getByRole("button", { name: /src\/b.ts/ }));
    expect(screen.getByText(/added/)).toBeInTheDocument();
    expect(screen.queryByText("old")).not.toBeInTheDocument();
    expect(document.querySelector(".inspector-diff")).toBeNull();
  });

  it("keeps approval and review actions adjacent to the real change", async () => {
    const user = userEvent.setup();
    const runtime = createRuntimeFixture();
    runtime.selectedThreadId = "thread-1";
    runtime.pendingApprovals = [{
      description: "允许修改登录文件",
      error: null,
      id: "approval-1",
      itemId: "item-1",
      kind: "fileChange",
      method: "item/fileChange/requestApproval",
      payload: {},
      requestId: "request-1",
      status: "resolved",
      threadId: "thread-1",
      title: "修改 src/login.ts",
      turnId: "turn-1",
    }];
    runtime.reviewCurrentThread = vi.fn().mockResolvedValue({ reviewThreadId: "thread-1", turn: {} });

    render(<ChangesInspector runtime={runtime} />);

    expect(screen.getByRole("button", { name: "允许 修改 src/login.ts" })).toBeDisabled();
    await user.click(screen.getByRole("button", { name: "审查未提交变更" }));
    expect(runtime.reviewCurrentThread).toHaveBeenCalledWith({
      delivery: "inline",
      target: { type: "uncommittedChanges" },
    });
  });
});
