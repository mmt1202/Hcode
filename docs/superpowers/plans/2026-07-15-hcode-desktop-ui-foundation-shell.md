# HCode Desktop UI Foundation and Shell Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 建立可持续扩展的 HCode UI Foundation 和新桌面 Shell，并恢复一个全绿、可打包的客户端基线。

**Architecture:** 保留现有 Runtime controller 和 feature 逻辑，新增纯展示 UI primitives、Shell ViewModel 和 ShellFrame。`AppShell` 继续负责状态与动作编排，但不再直接承担桌面网格和状态文案细节。

**Tech Stack:** React 19、TypeScript、CSS design tokens、Lucide React、Vitest、Testing Library、Electron。

---

### Task 1: Restore the authoritative client test baseline

**Files:**
- Modify: `apps/hcode-desktop/src/features/composer/triggers.test.ts`
- Modify: `apps/hcode-desktop/src/features/settings/SettingsCenter.test.tsx`
- Modify: `apps/hcode-desktop/src/App.smoke.test.tsx`
- Modify: `apps/hcode-desktop/src/features/layout/AppShell.test.tsx`

- [ ] **Step 1: Correct the cursor contract test**

Change the `$skill` case to place the cursor after the final character:

```ts
{ cursor: 9, query: "skill", trigger: "$", value: "修复-$skill" },
```

- [ ] **Step 2: Update product-language assertions**

Use the current task terminology and accessible names:

```ts
expect(labels).toContain("已归档任务");
expect(screen.getByRole("navigation", { name: "全局导航" })).toBeInTheDocument();
expect(screen.getByRole("main", { name: "任务工作区" })).toBeInTheDocument();
expect(screen.getByRole("complementary", { name: "项目与任务" })).toBeInTheDocument();
```

Replace the obsolete secondary-view navigation assertion with the currently exposed `插件` and `拉取请求` actions. Do not restore removed UI solely to satisfy the test.

- [ ] **Step 3: Run the focused tests**

Run:

```powershell
pnpm --filter @hcode/desktop test -- triggers.test.ts SettingsCenter.test.tsx App.smoke.test.tsx AppShell.test.tsx
```

Expected: all selected tests pass.

- [ ] **Step 4: Run the whole renderer baseline**

Run:

```powershell
pnpm --filter @hcode/desktop typecheck
pnpm --filter @hcode/desktop test
```

Expected: TypeScript succeeds and Vitest reports zero failures.

- [ ] **Step 5: Commit the baseline**

```powershell
git add apps/hcode-desktop/src/features/composer/triggers.test.ts apps/hcode-desktop/src/features/settings/SettingsCenter.test.tsx apps/hcode-desktop/src/App.smoke.test.tsx apps/hcode-desktop/src/features/layout/AppShell.test.tsx
git commit -m "test(desktop): restore UI baseline"
```

### Task 2: Complete the design token contract

**Files:**
- Modify: `apps/hcode-desktop/src/styles/tokens.css`
- Create: `apps/hcode-desktop/src/ui/theme/themeContract.ts`
- Test: `apps/hcode-desktop/src/ui/theme/themeContract.test.ts`

- [ ] **Step 1: Write a failing token contract test**

```ts
import { describe, expect, it } from "vitest";
import { requiredThemeTokens } from "./themeContract";

describe("theme contract", () => {
  it("defines the tokens required by the desktop shell", () => {
    expect(requiredThemeTokens).toEqual([
      "surface-canvas",
      "surface-sidebar",
      "surface-raised",
      "surface-overlay",
      "surface-hover",
      "surface-selected",
      "text-primary",
      "text-secondary",
      "text-muted",
      "border-subtle",
      "border-strong",
      "focus-ring",
      "accent",
      "accent-contrast",
      "danger",
      "success",
      "warning",
    ]);
  });
});
```

- [ ] **Step 2: Run the test and verify the module is missing**

Run:

```powershell
pnpm --filter @hcode/desktop test -- themeContract.test.ts
```

Expected: FAIL because `themeContract.ts` does not exist.

- [ ] **Step 3: Add the explicit token contract**

```ts
export const requiredThemeTokens = [
  "surface-canvas",
  "surface-sidebar",
  "surface-raised",
  "surface-overlay",
  "surface-hover",
  "surface-selected",
  "text-primary",
  "text-secondary",
  "text-muted",
  "border-subtle",
  "border-strong",
  "focus-ring",
  "accent",
  "accent-contrast",
  "danger",
  "success",
  "warning",
] as const;

export type ThemeToken = (typeof requiredThemeTokens)[number];
```

Add `--surface-overlay` and `--focus-ring` for both light and dark schemes. Add spacing, control-height and typography tokens used by later primitives; keep Harmony orange as a semantic accent rather than the global selection color.

- [ ] **Step 4: Run the test and typecheck**

```powershell
pnpm --filter @hcode/desktop test -- themeContract.test.ts
pnpm --filter @hcode/desktop typecheck
```

Expected: both commands pass.

- [ ] **Step 5: Commit tokens**

```powershell
git add apps/hcode-desktop/src/styles/tokens.css apps/hcode-desktop/src/ui/theme
git commit -m "feat(desktop): define UI theme contract"
```

### Task 3: Add accessible Button and IconButton primitives

**Files:**
- Create: `apps/hcode-desktop/src/ui/controls/Button.tsx`
- Create: `apps/hcode-desktop/src/ui/controls/IconButton.tsx`
- Create: `apps/hcode-desktop/src/ui/controls/controls.css`
- Test: `apps/hcode-desktop/src/ui/controls/controls.test.tsx`
- Modify: `apps/hcode-desktop/src/main.tsx`

- [ ] **Step 1: Write failing interaction tests**

```tsx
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

  it("requires an accessible label for icon actions", () => {
    render(<IconButton label="关闭面板">×</IconButton>);
    expect(screen.getByRole("button", { name: "关闭面板" })).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Run the tests and verify imports fail**

```powershell
pnpm --filter @hcode/desktop test -- controls.test.tsx
```

Expected: FAIL because the primitives are missing.

- [ ] **Step 3: Implement small polymorphism-free controls**

Create `Button.tsx`:

```tsx
import { forwardRef, type ButtonHTMLAttributes } from "react";
import clsx from "clsx";

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  size?: "sm" | "md";
  variant?: "primary" | "secondary" | "ghost" | "danger";
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { className, size = "md", type = "button", variant = "secondary", ...props },
  ref,
) {
  return <button ref={ref} type={type} className={clsx("ui-button", `ui-button-${variant}`, `ui-button-${size}`, className)} {...props} />;
});
```

Create `IconButton.tsx`:

```tsx
import { forwardRef, type ButtonHTMLAttributes } from "react";
import clsx from "clsx";

export interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  label: string;
}

export const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(function IconButton(
  { className, label, title = label, type = "button", ...props },
  ref,
) {
  return <button ref={ref} type={type} aria-label={label} title={title} className={clsx("ui-icon-button", className)} {...props} />;
});
```

- [ ] **Step 4: Add token-based control styles and import them**

Add `import "./ui/controls/controls.css";` to `main.tsx`. Styles must include visible `:focus-visible`, disabled, hover and active states for light and dark themes.

- [ ] **Step 5: Verify and commit**

```powershell
pnpm --filter @hcode/desktop test -- controls.test.tsx
pnpm --filter @hcode/desktop typecheck
git add apps/hcode-desktop/src/ui/controls apps/hcode-desktop/src/main.tsx
git commit -m "feat(desktop): add accessible UI controls"
```

Expected: tests and typecheck pass before the commit.

### Task 4: Add a Shell ViewModel boundary

**Files:**
- Create: `apps/hcode-desktop/src/features/shell/shellViewModel.ts`
- Test: `apps/hcode-desktop/src/features/shell/shellViewModel.test.ts`
- Modify: `apps/hcode-desktop/src/features/layout/AppShell.tsx`

- [ ] **Step 1: Write the failing ViewModel test**

```ts
import { describe, expect, it } from "vitest";
import { createRuntimeFixture } from "../../test/runtimeFixture";
import { createShellViewModel } from "./shellViewModel";

describe("createShellViewModel", () => {
  it("maps runtime state into user-facing shell state", () => {
    const model = createShellViewModel(createRuntimeFixture());
    expect(model.connection.label).toBe("已连接");
    expect(model.pendingApprovalCount).toBe(0);
    expect(model.modelLabel).toBeTruthy();
  });
});
```

- [ ] **Step 2: Run the test and verify the module is missing**

```powershell
pnpm --filter @hcode/desktop test -- shellViewModel.test.ts
```

Expected: FAIL because `shellViewModel.ts` does not exist.

- [ ] **Step 3: Implement the pure mapping function**

Create the following pure mapping module:

```ts
import type { AppServerRuntimeController } from "../../app-server/runtimeTypes";

export interface ShellViewModel {
  connection: { kind: "connecting" | "connected" | "error"; label: string };
  currentTask: { id: string; title: string } | null;
  harmonyToolchainState: "available" | "unavailable" | "unknown";
  isTaskRunning: boolean;
  modelLabel: string;
  pendingApprovalCount: number;
  workspaceRoot: string | null;
}

const connectionLabels = {
  connected: "已连接",
  connecting: "正在连接",
  error: "连接异常",
} as const;

export function createShellViewModel(runtime: AppServerRuntimeController): ShellViewModel {
  const selectedTask = runtime.selectedThread;
  const configuredModel = runtime.config?.config.model
    ?? selectedTask?.modelProvider
    ?? runtime.config?.config.model_provider;
  const detectedTools = runtime.hcodeSettings?.toolchainReports ?? [];

  return {
    connection: {
      kind: runtime.connection.status,
      label: connectionLabels[runtime.connection.status],
    },
    currentTask: selectedTask ? { id: selectedTask.threadId, title: selectedTask.title } : null,
    harmonyToolchainState: detectedTools.length === 0
      ? "unknown"
      : detectedTools.some((tool) => tool.status === "available") ? "available" : "unavailable",
    isTaskRunning: Boolean(selectedTask?.activeTurnId),
    modelLabel: configuredModel ?? "未配置 Provider",
    pendingApprovalCount: runtime.pendingApprovals.length,
    workspaceRoot: selectedTask?.cwd
      ?? runtime.connection.workspaceRoot
      ?? runtime.hcodeSettings?.toolchainWorkspaceRoot
      ?? null,
  };
}
```

- [ ] **Step 4: Replace duplicated shell labels in AppShell**

Create the model with `useMemo(() => createShellViewModel(runtime), [runtime])` and use it for title, workspace, model, connection and approval state. Runtime actions remain in `AppShell`.

- [ ] **Step 5: Verify and commit**

```powershell
pnpm --filter @hcode/desktop test -- shellViewModel.test.ts AppShell.test.tsx
pnpm --filter @hcode/desktop typecheck
git add apps/hcode-desktop/src/features/shell apps/hcode-desktop/src/features/layout/AppShell.tsx
git commit -m "refactor(desktop): add shell view model"
```

Expected: tests and typecheck pass.

### Task 5: Introduce the presentation-only ShellFrame

**Files:**
- Create: `apps/hcode-desktop/src/features/shell/ShellFrame.tsx`
- Create: `apps/hcode-desktop/src/features/shell/ShellFrame.test.tsx`
- Create: `apps/hcode-desktop/src/features/shell/shellFrame.css`
- Modify: `apps/hcode-desktop/src/features/layout/AppShell.tsx`
- Modify: `apps/hcode-desktop/src/main.tsx`

- [ ] **Step 1: Write the failing layout contract test**

```tsx
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ShellFrame } from "./ShellFrame";

describe("ShellFrame", () => {
  it("renders desktop regions with stable accessible names", () => {
    render(
      <ShellFrame
        titleBar={<div>title</div>}
        sidebar={<div>sidebar</div>}
        task={<div>task</div>}
        inspector={<div>inspector</div>}
        statusBar={<div>status</div>}
      />,
    );
    expect(screen.getByRole("application", { name: "HCode Desktop" })).toBeInTheDocument();
    expect(screen.getByRole("main", { name: "任务工作区" })).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Run the test and verify the component is missing**

```powershell
pnpm --filter @hcode/desktop test -- ShellFrame.test.tsx
```

Expected: FAIL because `ShellFrame` does not exist.

- [ ] **Step 3: Implement ShellFrame as slots**

The component accepts `titleBar`, `sidebar`, `task`, optional `inspector`, and `statusBar`. It renders only semantic regions and CSS classes; it imports no Runtime type and calls no action.

- [ ] **Step 4: Move AppShell grid assembly into ShellFrame**

Keep navigation and callbacks in `AppShell`; pass `DesktopTitleBar`, `ThreadList`, the task surface, optional `Inspector` and `StatusBar` as slots. Preserve the existing `任务工作区`, `项目与任务`, `HCode Inspector` and `HCode 状态栏` accessible contracts.

- [ ] **Step 5: Add responsive layout styles**

Use CSS grid with the existing sidebar and inspector tokens. At `<=1120px`, inspector becomes a fixed overlay panel; at `<=820px`, sidebar is toggled rather than permanently hidden. Include `prefers-reduced-motion` behavior.

- [ ] **Step 6: Verify and commit**

```powershell
pnpm --filter @hcode/desktop test -- ShellFrame.test.tsx AppShell.test.tsx App.smoke.test.tsx
pnpm --filter @hcode/desktop typecheck
git add apps/hcode-desktop/src/features/shell apps/hcode-desktop/src/features/layout/AppShell.tsx apps/hcode-desktop/src/main.tsx
git commit -m "feat(desktop): introduce mature shell frame"
```

Expected: focused tests and typecheck pass.

### Task 6: Upgrade the project-task sidebar states

**Files:**
- Create: `apps/hcode-desktop/src/features/sidebar/taskActivity.ts`
- Test: `apps/hcode-desktop/src/features/sidebar/taskActivity.test.ts`
- Create: `apps/hcode-desktop/src/features/sidebar/TaskStateDot.tsx`
- Modify: `apps/hcode-desktop/src/features/layout/ThreadList.tsx`
- Create: `apps/hcode-desktop/src/features/sidebar/sidebar.css`
- Modify: `apps/hcode-desktop/src/main.tsx`

- [ ] **Step 1: Write failing task-state tests**

```ts
import { describe, expect, it } from "vitest";
import { deriveTaskActivity } from "./taskActivity";

describe("deriveTaskActivity", () => {
  it.each([
    [{ activeTurnId: "turn-1", hasPendingApproval: false, status: "active" }, { kind: "running", label: "任务运行中" }],
    [{ activeTurnId: null, hasPendingApproval: true, status: "idle" }, { kind: "approval", label: "等待审批" }],
    [{ activeTurnId: null, hasPendingApproval: false, status: "error" }, { kind: "error", label: "任务失败" }],
    [{ activeTurnId: null, hasPendingApproval: false, status: "idle" }, { kind: "idle", label: "任务空闲" }],
  ] as const)("maps %o", (input, expected) => {
    expect(deriveTaskActivity(input)).toEqual(expected);
  });
});
```

- [ ] **Step 2: Run and verify failure**

```powershell
pnpm --filter @hcode/desktop test -- taskActivity.test.ts
```

Expected: FAIL because the state mapper is missing.

- [ ] **Step 3: Implement a pure state mapper and visual dot**

Create `taskActivity.ts`:

```ts
export type TaskActivityKind = "running" | "approval" | "error" | "idle";

export interface TaskActivityInput {
  activeTurnId: string | null;
  hasPendingApproval: boolean;
  status: "active" | "idle" | "error";
}

export interface TaskActivity {
  kind: TaskActivityKind;
  label: string;
}

export function deriveTaskActivity(input: TaskActivityInput): TaskActivity {
  if (input.hasPendingApproval) return { kind: "approval", label: "等待审批" };
  if (input.activeTurnId || input.status === "active") return { kind: "running", label: "任务运行中" };
  if (input.status === "error") return { kind: "error", label: "任务失败" };
  return { kind: "idle", label: "任务空闲" };
}
```

Create `TaskStateDot.tsx`:

```tsx
import type { TaskActivity } from "./taskActivity";

export function TaskStateDot({ activity }: { activity: TaskActivity }) {
  return <span aria-label={activity.label} className={`task-state-dot task-state-${activity.kind}`} role="img" />;
}
```

- [ ] **Step 4: Integrate state and product terminology**

Render the state dot before each task title, rename local `session` variables and user text to `task`, change empty text to `无任务`, and preserve server API names where they are protocol identifiers.

- [ ] **Step 5: Add sidebar hover, selected, context and focus states**

Use design tokens only. Project rows, task rows, archive mode, search, footer and operation feedback must have consistent density and visible focus.

- [ ] **Step 6: Verify and commit**

```powershell
pnpm --filter @hcode/desktop test -- taskActivity.test.ts projectTree.test.ts AppShell.test.tsx
pnpm --filter @hcode/desktop typecheck
git add apps/hcode-desktop/src/features/sidebar apps/hcode-desktop/src/features/layout/ThreadList.tsx apps/hcode-desktop/src/main.tsx
git commit -m "feat(desktop): mature project task sidebar"
```

Expected: tests and typecheck pass.

### Task 7: Validate the first-phase desktop artifact

**Files:**
- Modify only if validation exposes a defect in files changed by Tasks 1-6.

- [ ] **Step 1: Run the full renderer checks**

```powershell
pnpm --filter @hcode/desktop typecheck
pnpm --filter @hcode/desktop test
pnpm --filter @hcode/desktop desktop:build
```

Expected: all commands exit 0.

- [ ] **Step 2: Run the packaged-runtime verifier**

```powershell
pnpm --filter @hcode/desktop runtime:verify
```

Expected: the staged HCode runtime and required app-server binary are reported valid.

- [ ] **Step 3: Launch Electron and inspect critical states**

Run:

```powershell
pnpm --filter @hcode/desktop desktop:start
```

Verify in the actual Electron window: new task, populated project tree, selected task, inspector open, dark scheme, narrow window, disconnected runtime and Provider onboarding.

- [ ] **Step 4: Record the phase result**

Add the first-phase command results and screenshot paths to the implementation handoff. Do not commit generated `dist-electron` output.

- [ ] **Step 5: Commit validation-only fixes if any**

```powershell
git add apps/hcode-desktop
git commit -m "fix(desktop): close shell validation gaps"
```

Skip this commit when validation required no source changes.
