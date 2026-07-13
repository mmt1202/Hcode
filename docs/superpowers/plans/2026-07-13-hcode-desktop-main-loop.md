# HCode Desktop Main Task Loop Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 将 HCode Desktop 收敛为真实连接 Codex app-server、具有项目/会话组织、流式执行时间线、结构化 Composer、审批与 diff 闭环、按需 Inspector 的成熟桌面 Agent 主任务工作区。

**Architecture:** 保留 `codex-rs` 的 Agent Core、turn、exec、patch、approval、sandbox 和 model-provider；Electron 只负责桌面生命周期与 IPC，React renderer 通过现有 JSON-RPC v2 runtime client 消费真实 app-server 状态。HarmonyOS 能力通过既有 HCode RPC 构建命令或生成结果，并进入同一任务时间线、审批和 Inspector，不建立第二套执行模型。

**Tech Stack:** Electron 28、React 19、TypeScript 5.9、Vite 7、Vitest、Codex app-server JSON-RPC v2、生成的 app-server TypeScript schema、纯 CSS design tokens。

---

## File responsibility map

### Runtime and state

- `apps/hcode-desktop/src/app-server/useAppServerRuntime.ts`: 仅保留连接生命周期和 domain hook 组合，不继续承载全部业务实现。
- `apps/hcode-desktop/src/app-server/runtime/threadRuntime.ts`: 会话 list/read/start/resume/rename/archive/delete/turn 生命周期。
- `apps/hcode-desktop/src/app-server/runtime/capabilityRuntime.ts`: model、skills、MCP、plugins、account、config 能力加载。
- `apps/hcode-desktop/src/app-server/runtime/hcodeRuntime.ts`: HCode project/docs/diagnostics/migration/tools/provider/bot/secrets RPC。
- `apps/hcode-desktop/src/app-server/runtime/notificationRuntime.ts`: app-server notification 到 reducer action 的唯一入口。
- `apps/hcode-desktop/src/app-server/runtimeMapping.ts`: 纯映射函数，不发请求、不保存 React state。
- `apps/hcode-desktop/src/features/threads/threadTypes.ts`: renderer 使用的规范化任务时间线模型。
- `apps/hcode-desktop/src/features/threads/threadReducer.ts`: 按稳定 identity 合并流式和最终快照。

### Main workspace

- `apps/hcode-desktop/src/features/layout/AppShell.tsx`: 三段式桌面 shell 与可见面板协调。
- `apps/hcode-desktop/src/features/layout/ThreadList.tsx`: 项目文件夹和项目内会话树。
- `apps/hcode-desktop/src/features/layout/TaskHeader.tsx`: 当前任务标题和任务级操作。
- `apps/hcode-desktop/src/features/layout/Transcript.tsx`: 空任务或真实时间线容器。
- `apps/hcode-desktop/src/features/layout/TranscriptItem.tsx`: 各类 timeline item 的视觉呈现。
- `apps/hcode-desktop/src/features/composer/Composer.tsx`: 输入、附件、mention、模型、推理强度和审批策略。
- `apps/hcode-desktop/src/features/layout/Inspector.tsx`: 文件、diff、环境和 HCode 结果的按需面板。
- `apps/hcode-desktop/src/features/layout/StatusBar.tsx`: 紧凑的连接、运行和上下文状态。
- `apps/hcode-desktop/src/styles.css`: 只保留 tokens、layout primitives 和组件区块，移除重复覆盖。

### Desktop boundary

- `apps/hcode-desktop/electron/main.ts`: 窗口、托盘、菜单、app-server 子进程和文件选择。
- `apps/hcode-desktop/electron/preload.cts`: 最小权限 IPC bridge。
- `apps/hcode-desktop/src/vite-env.d.ts`: renderer 可见 desktop API 类型。

---

### Task 1: Lock the canonical workspace navigation model

**Files:**
- Modify: `apps/hcode-desktop/src/features/layout/AppShell.tsx`
- Modify: `apps/hcode-desktop/src/features/workspacePages/WorkspacePageSwitcher.tsx`
- Modify: `apps/hcode-desktop/src/features/layout/SideRail.tsx`
- Modify: `apps/hcode-desktop/src/features/layout/AppShell.test.tsx`

- [ ] **Step 1: Encode the main-shell invariant in the existing AppShell test**

Add assertions that the default view contains one project/session sidebar, one task surface, and no persistent HCode dashboard rail:

```tsx
expect(screen.getByRole("navigation", { name: "项目与会话" })).toBeInTheDocument();
expect(screen.getByRole("main", { name: "任务工作区" })).toBeInTheDocument();
expect(screen.queryByRole("navigation", { name: "HCode 功能" })).not.toBeInTheDocument();
```

- [ ] **Step 2: Reduce AppShell to one canonical layout state**

Use the following view state instead of independent page/rail/dashboard switches:

```ts
type MainSurface = "task" | "settings" | "deep-page";

interface ShellLayoutState {
  surface: MainSurface;
  sidebarOpen: boolean;
  inspectorOpen: boolean;
  deepPage: WorkspaceView | null;
}
```

The task surface must always render `ThreadList`, `TaskHeader`, `Transcript`, `Composer`, optional `Inspector`, and `StatusBar` exactly once.

- [ ] **Step 3: Demote deep HCode pages from persistent navigation**

Keep `WorkspacePageSwitcher` callable from commands and settings, but remove the permanent 10+ item `SideRail` from the default task shell. Preserve `SideRail` only if a deep-page host still needs a compact back affordance.

- [ ] **Step 4: Verify renderer compilation**

Run: `pnpm typecheck`

Expected: TypeScript exits with code 0 and no duplicated `WorkspaceView` branches.

---

### Task 2: Make projects the sidebar root and sessions their children

**Files:**
- Modify: `apps/hcode-desktop/src/features/layout/ThreadList.tsx`
- Create: `apps/hcode-desktop/src/features/threads/projectTree.ts`
- Create: `apps/hcode-desktop/src/features/threads/projectTree.test.ts`
- Modify: `apps/hcode-desktop/src/features/layout/AppShell.test.tsx`

- [ ] **Step 1: Define project-tree types and deterministic grouping**

```ts
export interface ProjectSessionNode {
  id: string;
  title: string | null;
  preview: string | null;
  updatedAt: number;
  archived: boolean;
}

export interface ProjectNode {
  cwd: string;
  name: string;
  sessions: ProjectSessionNode[];
}

export function groupThreadsByProject(threads: Thread[]): ProjectNode[] {
  // Normalize cwd separators, group by full cwd, sort projects by most recent
  // session and sessions by updatedAt descending.
}
```

- [ ] **Step 2: Cover Windows, macOS and Linux path grouping**

Add table-driven cases proving `D:\\Hcode` and `D:/Hcode` share one project while `/Users/me/HCode` remains distinct. Assert the entire `ProjectNode[]` value, not individual fields.

- [ ] **Step 3: Render semantic project/session navigation**

Each project row is a collapsible folder. Sessions appear only below the owning project. Empty projects display `无会话`; the UI never labels a session as “线程”.

- [ ] **Step 4: Keep an unsent new task out of persisted session lists**

Do not insert a local placeholder thread into `threadList`. Show the new-task surface from draft workspace state until app-server materializes a thread after the first submitted user message.

- [ ] **Step 5: Verify renderer compilation**

Run: `pnpm typecheck`

Expected: TypeScript exits with code 0; `ThreadList` consumes `ProjectNode[]` rather than building groups in JSX.

---

### Task 3: Split the monolithic runtime into domain controllers

**Files:**
- Create: `apps/hcode-desktop/src/app-server/runtime/runtimeContext.ts`
- Create: `apps/hcode-desktop/src/app-server/runtime/threadRuntime.ts`
- Create: `apps/hcode-desktop/src/app-server/runtime/capabilityRuntime.ts`
- Create: `apps/hcode-desktop/src/app-server/runtime/hcodeRuntime.ts`
- Create: `apps/hcode-desktop/src/app-server/runtime/notificationRuntime.ts`
- Modify: `apps/hcode-desktop/src/app-server/useAppServerRuntime.ts`
- Modify: `apps/hcode-desktop/src/app-server/runtimeTypes.ts`

- [ ] **Step 1: Define the shared runtime context**

```ts
export interface RuntimeContext {
  client: RuntimeClient;
  getState(): AppServerRuntimeState;
  updateState(updater: (current: AppServerRuntimeState) => AppServerRuntimeState): void;
  reportError(scope: RuntimeErrorScope, error: unknown): void;
}
```

`RuntimeErrorScope` is a string union of `connection | thread | turn | approval | capability | hcode | desktop` so errors retain ownership.

- [ ] **Step 2: Move thread methods without changing RPC behavior**

Move list/read/start/resume/fork/archive/delete/rename/goal/compact/shell/interrupt functions into `createThreadRuntime(context)`. Keep current generated request and response types unchanged.

- [ ] **Step 3: Move capability and HCode methods**

Move model/skills/MCP/plugins/account/config functions into `createCapabilityRuntime`; move project/docs/diagnostics/migration/tools/provider/bot/secrets functions into `createHcodeRuntime`.

- [ ] **Step 4: Centralize notification routing**

`createNotificationRuntime(context).handle(notification)` must be the only switch over app-server notification method names. It delegates pure state transitions to `runtimeMapping.ts` and `threadReducer.ts`.

- [ ] **Step 5: Make the hook composition-only**

`useAppServerRuntime` owns WebSocket lifecycle, state initialization and memoized controller composition. Target under 600 lines; no generated request construction should remain inline in the hook.

- [ ] **Step 6: Verify renderer compilation**

Run: `pnpm typecheck`

Expected: TypeScript exits with code 0 and public `AppServerRuntimeController` call sites remain source-compatible.

---

### Task 4: Establish stable timeline item identity and eliminate duplicate replies

**Files:**
- Modify: `apps/hcode-desktop/src/features/threads/threadTypes.ts`
- Modify: `apps/hcode-desktop/src/features/threads/threadReducer.ts`
- Modify: `apps/hcode-desktop/src/app-server/runtimeMapping.ts`
- Modify: `apps/hcode-desktop/src/features/threads/threadReducer.test.ts`

- [ ] **Step 1: Add protocol-backed identity metadata**

Every timeline item must include:

```ts
interface TimelineIdentity {
  key: string;
  threadId: string;
  turnId: string | null;
  protocolItemId: string | null;
  source: "snapshot" | "notification" | "optimistic";
}
```

`key` priority is protocol item ID, then `{turnId}:{kind}:{ordinal}`, then optimistic client ID.

- [ ] **Step 2: Replace append-only merging with reconcile semantics**

```ts
export function reconcileTimelineItems(
  current: TranscriptItem[],
  incoming: TranscriptItem[],
  scope: { turnId: string; replaceTurnSnapshot: boolean },
): TranscriptItem[];
```

Live deltas update their existing item. `turn/completed` replaces only that turn's live slice with the authoritative final snapshot. Previous turns remain untouched.

- [ ] **Step 3: Add the exact duplicate-reply regression case**

Build one test sequence: optimistic user item → `turn/started` → agent item notification → agent delta → `turn/completed` containing the same agent response. The final state must contain one user item and one assistant item with the full text.

- [ ] **Step 4: Cover command and file-change finalization**

Use the same sequence for running command output and file-change items, proving status/output update in place instead of producing duplicate cards.

- [ ] **Step 5: Verify renderer compilation**

Run: `pnpm typecheck`

Expected: TypeScript exits with code 0 and all timeline constructors provide `TimelineIdentity`.

---

### Task 5: Render a Codex-grade execution timeline

**Files:**
- Modify: `apps/hcode-desktop/src/features/layout/Transcript.tsx`
- Modify: `apps/hcode-desktop/src/features/layout/TranscriptItem.tsx`
- Create: `apps/hcode-desktop/src/features/timeline/AgentMessageItem.tsx`
- Create: `apps/hcode-desktop/src/features/timeline/CommandItem.tsx`
- Create: `apps/hcode-desktop/src/features/timeline/FileChangeItem.tsx`
- Create: `apps/hcode-desktop/src/features/timeline/ReasoningItem.tsx`
- Create: `apps/hcode-desktop/src/features/timeline/PlanItem.tsx`
- Create: `apps/hcode-desktop/src/features/timeline/ToolCallItem.tsx`
- Create: `apps/hcode-desktop/src/features/timeline/ApprovalItem.tsx`
- Modify: `apps/hcode-desktop/src/features/layout/AppShell.test.tsx`

- [ ] **Step 1: Preserve a true new-task state**

When there is no materialized session and no timeline items, render the centered prompt “我们该构建什么？” with four actionable suggestion cards. Do not render “未命名会话”, an empty transcript error, or a fabricated task ID.

- [ ] **Step 2: Split item rendering by protocol responsibility**

`TranscriptItem` becomes an exhaustive dispatcher over the `TranscriptItem["type"]` union. Each component renders compact metadata, expandable detail and status motion appropriate to its item type.

- [ ] **Step 3: Add follow-tail behavior without stealing scroll**

Auto-scroll only when the viewport was already near the bottom. When the user scrolls upward, show a “回到最新” control and preserve their reading position while deltas arrive.

- [ ] **Step 4: Make running state visible but restrained**

Use one animated progress accent on the active item, a streaming caret for agent text, and smooth height transitions. Respect `prefers-reduced-motion`.

- [ ] **Step 5: Verify renderer compilation**

Run: `pnpm typecheck`

Expected: TypeScript exits with code 0 and the dispatcher has no wildcard fallback for known item variants.

---

### Task 6: Make Composer a structured, responsive task input

**Files:**
- Modify: `apps/hcode-desktop/src/features/composer/Composer.tsx`
- Modify: `apps/hcode-desktop/src/features/composer/composerTypes.ts`
- Modify: `apps/hcode-desktop/src/features/composer/triggers.ts`
- Modify: `apps/hcode-desktop/src/features/composer/triggers.test.ts`
- Create: `apps/hcode-desktop/src/features/composer/ComposerAttachment.tsx`
- Create: `apps/hcode-desktop/src/features/composer/ComposerPicker.tsx`
- Create: `apps/hcode-desktop/src/features/composer/ModelMenu.tsx`
- Create: `apps/hcode-desktop/src/features/composer/ApprovalMenu.tsx`

- [ ] **Step 1: Replace parallel local arrays with one draft model**

```ts
export interface ComposerDraft {
  text: string;
  attachments: ComposerAttachment[];
  mentions: ComposerMention[];
  selectedSkillPaths: string[];
}

export type ComposerAttachment =
  | { kind: "file"; path: string; name: string }
  | { kind: "image"; path: string; name: string; previewUrl: string };
```

- [ ] **Step 2: Preserve cursor-aware mention replacement**

`findComposerTrigger` returns `{ kind, query, range: { start, end } }`. Choosing a file, skill or MCP result replaces exactly that range and records a structured mention; it must not append an unrelated token at the end.

- [ ] **Step 3: Build the attachment strip**

Images use thumbnails; source/config/docs files use distinct icon and extension treatment. Removal revokes any object URL and preserves remaining attachment order.

- [ ] **Step 4: Use real runtime options for model, effort and approval**

Model entries come from `runtime.modelList`; reasoning options are limited by selected model capability; approval mode updates the actual turn/thread settings used by `turn/start`. No hard-coded provider/model list may be displayed as connected data.

- [ ] **Step 5: Implement responsive textarea growth**

Grow from 52px to the smaller of 240px or 35vh, then scroll internally. Enter submits, Shift+Enter inserts a newline, IME composition never submits, and submit is disabled only when both text and attachments are empty or a turn is already starting.

- [ ] **Step 6: Verify renderer compilation**

Run: `pnpm typecheck`

Expected: TypeScript exits with code 0 and Composer submits a typed `ComposerDraft`.

---

### Task 7: Close the approval, command and diff interaction loop

**Files:**
- Modify: `apps/hcode-desktop/src/app-server/runtime/threadRuntime.ts`
- Modify: `apps/hcode-desktop/src/features/threads/threadTypes.ts`
- Modify: `apps/hcode-desktop/src/features/timeline/ApprovalItem.tsx`
- Modify: `apps/hcode-desktop/src/features/timeline/CommandItem.tsx`
- Modify: `apps/hcode-desktop/src/features/timeline/FileChangeItem.tsx`
- Modify: `apps/hcode-desktop/src/features/workspacePages/ApprovalsDiffPage.tsx`
- Modify: `apps/hcode-desktop/src/features/layout/Inspector.tsx`

- [ ] **Step 1: Normalize approval requests by request ID**

```ts
export interface ApprovalRequestState {
  requestId: string | number;
  threadId: string;
  turnId: string | null;
  kind: "command" | "fileChange" | "permissions" | "toolUserInput";
  status: "pending" | "submitting" | "resolved" | "failed";
  payload: unknown;
  error: string | null;
}
```

- [ ] **Step 2: Route each decision to the matching app-server response**

Command decisions use `commandExecution/requestApproval`; file changes use `fileChange/requestApproval`; permission requests and tool user input use their generated response methods. UI state becomes resolved only after the JSON-RPC response succeeds.

- [ ] **Step 3: Present decisions in context**

The active timeline card shows the concise risk and primary actions. Inspector shows full command, cwd, permission profile or unified diff. Approvals are not duplicated into a separate permanent dashboard.

- [ ] **Step 4: Keep existing exec/sandbox semantics**

HCode-built commands are sent through existing `command/exec` or task tool execution. Do not spawn commands from the renderer or add Electron shell execution IPC.

- [ ] **Step 5: Verify renderer compilation**

Run: `pnpm typecheck`

Expected: TypeScript exits with code 0 and approval handlers are exhaustive over `ApprovalRequestState["kind"]`.

---

### Task 8: Convert Inspector into contextual detail instead of a dashboard

**Files:**
- Modify: `apps/hcode-desktop/src/features/layout/Inspector.tsx`
- Create: `apps/hcode-desktop/src/features/inspector/InspectorTabs.tsx`
- Create: `apps/hcode-desktop/src/features/inspector/FilesInspector.tsx`
- Create: `apps/hcode-desktop/src/features/inspector/ChangesInspector.tsx`
- Create: `apps/hcode-desktop/src/features/inspector/EnvironmentInspector.tsx`
- Create: `apps/hcode-desktop/src/features/inspector/HarmonyInspector.tsx`
- Modify: `apps/hcode-desktop/src/features/layout/AppShell.tsx`

- [ ] **Step 1: Define selection-driven inspector state**

```ts
export type InspectorTarget =
  | { kind: "workspace" }
  | { kind: "timelineItem"; key: string }
  | { kind: "file"; path: string }
  | { kind: "hcodeResult"; resultId: string };
```

The shell owns only `open` and `target`; individual panels derive their content from runtime state.

- [ ] **Step 2: Default the Inspector to closed**

Open it from task-header controls, selecting a file/diff/tool result, or an approval's “查看详情”. On narrow windows it becomes an overlay drawer; on wide windows it occupies a resizable right column.

- [ ] **Step 3: Remove duplicate global statistics**

Keep environment/toolchain diagnostics under the environment or Harmony tab. Usage remains compact in StatusBar and expands only when requested.

- [ ] **Step 4: Verify renderer compilation**

Run: `pnpm typecheck`

Expected: TypeScript exits with code 0 and `Inspector.tsx` is below 150 lines.

---

### Task 9: Embed Harmony workflows in the real task loop

**Files:**
- Modify: `apps/hcode-desktop/src/app-server/runtime/hcodeRuntime.ts`
- Create: `apps/hcode-desktop/src/features/hcode/hcodeActions.ts`
- Modify: `apps/hcode-desktop/src/features/hcode/HarmonyInspector.tsx`
- Modify: `apps/hcode-desktop/src/features/composer/Composer.tsx`
- Modify: `apps/hcode-desktop/src/features/layout/Transcript.tsx`

- [ ] **Step 1: Define user-facing Harmony actions**

```ts
export type HcodeAction =
  | { type: "analyzeProject"; workspaceRoot: string }
  | { type: "build"; workspaceRoot: string; product?: string }
  | { type: "test"; workspaceRoot: string; product?: string }
  | { type: "diagnose"; workspaceRoot: string; rawOutput: string }
  | { type: "searchDocs"; query: string }
  | { type: "planMigration"; sourceRoot: string; targetProject: string };
```

- [ ] **Step 2: Expose actions through Composer and command entry**

New-task suggestion cards and slash/command options dispatch typed `HcodeAction` values. They do not navigate to a static feature page by default.

- [ ] **Step 3: Use build-command then existing exec**

For build/test/device/log actions: call `hcodeTools/buildCommand`, present the command as a task/timeline action, then execute through existing Codex approval and command facilities. The HCode layer never directly invokes a process.

- [ ] **Step 4: Attach structured results to the task**

Project analysis, diagnostics, docs and migration results become timeline tool-result items with stable result IDs. Selecting one opens `HarmonyInspector`; full detail remains accessible without crowding the transcript.

- [ ] **Step 5: Verify renderer compilation**

Run: `pnpm typecheck`

Expected: TypeScript exits with code 0 and no HCode action uses local fake data or renderer process execution.

---

### Task 10: Consolidate desktop chrome, responsive layout and motion

**Files:**
- Modify: `apps/hcode-desktop/src/features/layout/DesktopTitleBar.tsx`
- Modify: `apps/hcode-desktop/src/features/layout/TaskHeader.tsx`
- Modify: `apps/hcode-desktop/src/features/layout/StatusBar.tsx`
- Modify: `apps/hcode-desktop/src/styles.css`
- Create: `apps/hcode-desktop/src/styles/tokens.css`
- Create: `apps/hcode-desktop/src/styles/shell.css`
- Create: `apps/hcode-desktop/src/styles/timeline.css`
- Create: `apps/hcode-desktop/src/styles/composer.css`
- Modify: `apps/hcode-desktop/src/App.tsx`

- [ ] **Step 1: Extract one token layer**

Define color, typography, spacing, radius, shadow, motion and z-index tokens in `tokens.css`. Components use semantic custom properties such as `--surface-canvas`, `--surface-raised`, `--text-primary`, `--border-subtle`, and `--accent-harmony`.

- [ ] **Step 2: Remove repeated late-file overrides**

Move shell, timeline and composer rules into their focused files and import them once from `App.tsx`. Delete obsolete selectors instead of appending another override. Keep `styles.css` as the compatibility entry point under 300 lines.

- [ ] **Step 3: Preserve platform-native desktop behavior**

Windows/Linux use the custom right-aligned minimize/maximize/close controls and interactive File/Edit/View/Help menus. macOS uses native traffic lights and reserves draggable space; do not render duplicate custom controls.

- [ ] **Step 4: Add three responsive breakpoints**

At widths below 1180px Inspector overlays; below 860px project sidebar becomes a drawer; below 620px task-header secondary actions collapse into the overflow menu. Composer and timeline remain usable at every breakpoint.

- [ ] **Step 5: Add restrained motion and accessibility**

Use 120–180ms opacity/translate/height transitions for menus, panels and timeline updates. Under `prefers-reduced-motion: reduce`, disable nonessential animation. Preserve keyboard focus rings and minimum 32px desktop hit targets.

- [ ] **Step 6: Verify desktop compilation**

Run: `pnpm desktop:build`

Expected: Electron TypeScript and Vite production build exit with code 0.

---

### Task 11: Harden Electron/app-server lifecycle and startup truthfulness

**Files:**
- Modify: `apps/hcode-desktop/electron/main.ts`
- Modify: `apps/hcode-desktop/electron/preload.cts`
- Modify: `apps/hcode-desktop/src/vite-env.d.ts`
- Modify: `apps/hcode-desktop/src/app-server/webSocketTransport.ts`
- Modify: `apps/hcode-desktop/src/app-server/useAppServerRuntime.ts`

- [ ] **Step 1: Distinguish owned and external app-server instances**

```ts
type AppServerOwnership =
  | { kind: "owned"; process: ChildProcess; endpoint: string }
  | { kind: "external"; endpoint: string }
  | { kind: "unavailable"; reason: string };
```

Before spawning, probe the configured endpoint. If a compatible server already answers, connect as `external` and do not report the failed bind of a second process as a product error.

- [ ] **Step 2: Make startup/reconnect state explicit**

Renderer connection state is `starting | connecting | connected | reconnecting | unavailable`. The UI must never display “connected” from a timer or mock fixture.

- [ ] **Step 3: Keep IPC minimal and typed**

Expose only window actions, menu events, file/directory selection, clipboard-safe operations and app-server endpoint/status. Do not expose Node integration or generic command execution.

- [ ] **Step 4: Verify desktop compilation**

Run: `pnpm desktop:build`

Expected: Electron TypeScript and Vite build exit with code 0.

---

### Task 12: Verify the complete main-loop artifact without fake runtime data

**Files:**
- Modify: `apps/hcode-desktop/src/App.smoke.test.tsx`
- Modify: `apps/hcode-desktop/src/features/layout/AppShell.test.tsx`
- Modify: `apps/hcode-desktop/README.md`

- [ ] **Step 1: Add static anti-mock assertions to the smoke fixture**

The production entry must not import `src/test/fakeTransport.ts` or `src/test/runtimeFixture.ts`. Test fixtures stay reachable only from test files.

- [ ] **Step 2: Document the real desktop startup path**

Document these commands and their distinct purpose:

```powershell
pnpm desktop:build
pnpm desktop:start
pnpm runtime:verify
```

State that `desktop:start` launches Electron and connects to the bundled or already-running compatible app-server.

- [ ] **Step 3: Run the production build**

Run: `pnpm desktop:build`

Expected: TypeScript and Vite production build exit with code 0.

- [ ] **Step 4: Run runtime binary verification**

Run: `pnpm runtime:verify`

Expected: all required desktop runtime binaries are present for the current platform and architecture.

- [ ] **Step 5: Start the Electron client and inspect the critical path**

Run: `pnpm desktop:start`

Expected visible sequence: desktop chrome → real connection state → project/session sidebar → new-task welcome → send one task → one user item and one streamed assistant response → command/file approval shown in context → Inspector detail opens on demand.

- [ ] **Step 6: Record evidence and remaining product phases**

Update the implementation report with build output and runtime observations. Do not claim the full HCode product objective complete: settings parity, full Harmony lifecycle workflows, migration generation/application, multi-agent workspace, bots/remote/team/commercial capabilities remain subsequent independently verified phases.

---

## Execution constraints

- Do not create commits unless the user explicitly requests them.
- Do not run the Vitest suite while the user's current “先完成开发、不要让测试阻塞开发” instruction remains active; keep regression cases authored and use `pnpm typecheck` / `pnpm desktop:build` during implementation.
- Never execute Harmony commands from Electron or renderer directly; route through existing Codex command/exec and approval semantics.
- Never store plaintext provider or bot secrets in renderer state persistence or config files.
- Preserve unrelated dirty-worktree changes.

## Completion boundary for this plan

This plan is complete only when the main desktop task loop works against a real app-server and the critical path has been visually inspected. It is the first product spine toward the active full-product goal; it does not redefine the full goal as complete.
