# HCode Desktop Timeline and Composer Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 把真实 app-server 任务事件稳定呈现为成熟时间线，并让 Composer 完整支持发送、运行中 steer、停止、附件和能力触发。

**Architecture:** Runtime Mapping 继续负责协议通知与 snapshot 的增量合并，新增纯展示 `TimelineItemViewModel` 隔离协议字段与卡片表现。`Transcript` 只负责时间线窗口、跟随尾部和空状态；`Composer` 通过纯状态映射选择 send/steer/stop 行为，所有执行仍调用单一 `AppServerRuntimeController`，不引入第二 Core 或 mock transport。

**Tech Stack:** React 19、TypeScript 5.9、Vitest、Testing Library、Codex/HCode app-server v2、现有 HCode UI tokens。

---

### Task 1: Prove timeline reconciliation across deltas and snapshots

**Files:**
- Create: `apps/hcode-desktop/src/app-server/runtimeMapping.test.ts`
- Modify: `apps/hcode-desktop/src/app-server/runtimeMapping.ts`

- [ ] **Step 1: Write failing reconciliation tests**

Add tests that construct a `ThreadState` with an optimistic user message, apply `turn/started`, two agent deltas, `item/completed`, and `turn/completed`, then compare the entire final `items` array. Assert one user message and one final agent message remain; the final item must use snapshot content/source without a duplicate delta node.

```ts
expect(finalState.items.map(({ source, text, type }) => ({ source, text, type }))).toEqual([
  { source: "snapshot", text: "修复登录问题", type: "userMessage" },
  { source: "snapshot", text: "已完成修复。", type: "agentMessage" },
]);
```

- [ ] **Step 2: Run the test and verify the duplicate/optimistic mismatch**

Run: `pnpm --filter @hcode/desktop test -- runtimeMapping.test.ts`

Expected: FAIL because snapshot reconciliation currently keys optimistic user messages differently and only de-duplicates identical agent text.

- [ ] **Step 3: Implement identity-aware reconciliation**

Update `reconcileTimelineItems` to prefer `protocolItemId`, then optimistic `clientUserMessageId`, and finally the stable key. When replacing a completed turn snapshot, retain unrelated turns and approvals, replace every matching turn item, and keep chronological order stable for equal timestamps.

- [ ] **Step 4: Verify and commit**

Run:

```powershell
pnpm --filter @hcode/desktop test -- runtimeMapping.test.ts
pnpm --filter @hcode/desktop typecheck
git add apps/hcode-desktop/src/app-server/runtimeMapping.ts apps/hcode-desktop/src/app-server/runtimeMapping.test.ts
git commit -m "fix(desktop): reconcile streamed timeline snapshots"
```

### Task 2: Add the TimelineItem ViewModel boundary

**Files:**
- Create: `apps/hcode-desktop/src/features/timeline/timelineItemViewModel.ts`
- Test: `apps/hcode-desktop/src/features/timeline/timelineItemViewModel.test.ts`
- Modify: `apps/hcode-desktop/src/features/layout/TranscriptItem.tsx`

- [ ] **Step 1: Write failing ViewModel tests**

Test complete mappings for user/agent messages, reasoning, plan, command, tool, diff, approval and event. Each result exposes `kind`, `title`, `summary`, `status`, `tone`, `isCollapsible`, `isRunning`, and the original item; no component should infer protocol statuses itself.

- [ ] **Step 2: Run and verify missing module failure**

Run: `pnpm --filter @hcode/desktop test -- timelineItemViewModel.test.ts`

Expected: FAIL because `timelineItemViewModel.ts` does not exist.

- [ ] **Step 3: Implement an exhaustive pure mapper**

Use an exhaustive switch over `TranscriptItem["type"]`. Map running command/tool items to `tone: "active"`, failed items to `tone: "danger"`, pending approvals to `tone: "attention"`, completed changes to `tone: "success"`, and informational messages to `tone: "neutral"`.

- [ ] **Step 4: Make TranscriptItem consume the ViewModel**

Pass the mapped status/tone through a common wrapper while preserving each specialized card. Keep `assertNever` so new app-server item types fail typecheck until intentionally presented.

- [ ] **Step 5: Verify and commit**

Run focused tests and `pnpm --filter @hcode/desktop typecheck`, then commit as `feat(desktop): add timeline presentation model`.

### Task 3: Unify timeline card composition and states

**Files:**
- Create: `apps/hcode-desktop/src/features/timeline/TimelineCard.tsx`
- Test: `apps/hcode-desktop/src/features/timeline/TimelineCard.test.tsx`
- Create: `apps/hcode-desktop/src/features/timeline/timeline.css`
- Modify: `apps/hcode-desktop/src/features/timeline/AgentMessageItem.tsx`
- Modify: `apps/hcode-desktop/src/features/timeline/CommandItem.tsx`
- Modify: `apps/hcode-desktop/src/features/timeline/ToolCallItem.tsx`
- Modify: `apps/hcode-desktop/src/features/timeline/ReasoningItem.tsx`
- Modify: `apps/hcode-desktop/src/features/timeline/PlanItem.tsx`
- Modify: `apps/hcode-desktop/src/features/timeline/FileChangeItem.tsx`
- Modify: `apps/hcode-desktop/src/features/timeline/ApprovalItem.tsx`
- Modify: `apps/hcode-desktop/src/main.tsx`

- [ ] **Step 1: Write failing interaction tests**

Render running, failed and collapsible cards. Assert visible semantic status labels, keyboard-operable expand/collapse, approval buttons, and `aria-busy` for streaming/running work.

- [ ] **Step 2: Implement the shared card primitive**

`TimelineCard` owns header density, icon slot, semantic state rail, metadata, details disclosure and focus state. User and agent prose remain visually quiet; tools, commands and changes use compact bordered rows instead of oversized dashboard cards.

- [ ] **Step 3: Add token-only light/dark styles**

Use neutral surfaces, monospace only for commands/output, semantic colors only for status, and `--accent-harmony` only for Harmony capability markers. Include reduced-motion and high-contrast focus behavior.

- [ ] **Step 4: Verify and commit**

Run `TimelineCard.test.tsx`, `AppShell.test.tsx`, full typecheck, then commit as `feat(desktop): unify task timeline cards`.

### Task 4: Add bounded rendering and stable tail following

**Files:**
- Create: `apps/hcode-desktop/src/features/timeline/timelineWindow.ts`
- Test: `apps/hcode-desktop/src/features/timeline/timelineWindow.test.ts`
- Modify: `apps/hcode-desktop/src/features/layout/Transcript.tsx`

- [ ] **Step 1: Write failing window calculation tests**

Test fewer than 80 items, a 500-item tail window, expansion when scrolling upward, and preservation of a stable anchor key when completed snapshots replace streamed items.

- [ ] **Step 2: Implement the pure bounded-window calculator**

Return `{ start, end, topSpacerPx, bottomSpacerPx, anchorKey }` from item count, estimated row heights and viewport state. Keep a hard maximum of 160 mounted rows while allowing the visible window to move.

- [ ] **Step 3: Integrate ResizeObserver and tail policy**

Follow the tail only while within 96px of the bottom. When the user scrolls away, retain position across deltas and show one “回到最新” control with an unread count. Disable smooth motion under `prefers-reduced-motion`.

- [ ] **Step 4: Verify and commit**

Run the window tests, `AppShell.test.tsx`, typecheck, and commit as `feat(desktop): stabilize long task timelines`.

### Task 5: Model Composer submit, steer and stop behavior

**Files:**
- Create: `apps/hcode-desktop/src/features/composer/composerAction.ts`
- Test: `apps/hcode-desktop/src/features/composer/composerAction.test.ts`
- Modify: `apps/hcode-desktop/src/app-server/runtimeTypes.ts`
- Modify: `apps/hcode-desktop/src/app-server/runtime/threadRuntime.ts`

- [ ] **Step 1: Write failing action-state tests**

```ts
expect(deriveComposerAction({ hasContent: true, activeTurnId: null, sending: false })).toEqual({ kind: "send", label: "发送" });
expect(deriveComposerAction({ hasContent: true, activeTurnId: "turn-1", sending: false })).toEqual({ kind: "steer", label: "追加要求" });
expect(deriveComposerAction({ hasContent: false, activeTurnId: "turn-1", sending: false })).toEqual({ kind: "stop", label: "停止任务" });
```

- [ ] **Step 2: Implement the pure mapper and explicit Runtime methods**

Keep `sendMessage` compatible, but expose `steerSelectedTurn(text)` and `interruptSelectedTurn()` as named actions so the UI never relies on a boolean/implicit branch. Both methods must keep optimistic user messages and surface failures through `lastActionError`.

- [ ] **Step 3: Add Runtime integration tests with the fake transport**

Assert idle content sends `turn/start`, active content sends `turn/steer` with `expectedTurnId`, and empty active content calls `turn/interrupt`. Do not add a product mock entry point.

- [ ] **Step 4: Verify and commit**

Run composer action and app-server tests, typecheck, then commit as `feat(desktop): model composer runtime actions`.

### Task 6: Rebuild Composer interaction and layout

**Files:**
- Create: `apps/hcode-desktop/src/features/composer/Composer.test.tsx`
- Modify: `apps/hcode-desktop/src/features/composer/Composer.tsx`
- Modify: `apps/hcode-desktop/src/features/composer/ComposerAttachment.tsx`
- Modify: `apps/hcode-desktop/src/styles/composer.css`
- Modify: `apps/hcode-desktop/src/features/layout/AppShell.tsx`

- [ ] **Step 1: Write failing user-flow tests**

Cover: Enter sends, Shift+Enter inserts a newline, IME composition does not send, active empty Composer stops, active non-empty Composer steers, failed send restores text and attachments, pasted/dropped file paths de-duplicate, trigger menus are keyboard navigable, and disabled runtime explains why.

- [ ] **Step 2: Split Composer into focused internal sections**

Keep `Composer.tsx` as orchestration and extract only reusable stateful sections when they are used more than once. The surface must show attachment chips, editable multiline input, command/mention/skill popup, approval mode, model/reasoning selector, Harmony entry and one context-aware primary action.

- [ ] **Step 3: Implement drop and paste intake**

Accept Electron file paths only from `DataTransfer.files`; never read or upload file content in the renderer. Preserve explicit `@"path with spaces"` serialization when sending.

- [ ] **Step 4: Replace the floating-pill visual**

Dock Composer to the task surface with a constrained readable width, subtle raised surface, compact control row and clear focus-within state. At narrow widths collapse secondary labels before hiding capabilities.

- [ ] **Step 5: Verify and commit**

Run Composer, trigger, AppShell and smoke tests plus typecheck, then commit as `feat(desktop): mature task composer`.

### Task 7: Validate the phase-2 real task slice

**Files:**
- Modify only defects exposed by validation.

- [ ] **Step 1: Run all renderer gates**

```powershell
pnpm --filter @hcode/desktop typecheck
pnpm --filter @hcode/desktop test
pnpm --filter @hcode/desktop desktop:build
pnpm --filter @hcode/desktop runtime:verify
```

- [ ] **Step 2: Build an unpacked current artifact**

Run `pnpm --filter @hcode/desktop exec electron-builder --config electron-builder.config.cjs --dir --publish never` and verify the process path is `D:\Hcode\apps\hcode-desktop\release\win-unpacked\HCode.exe`, not the installed copy.

- [ ] **Step 3: Execute a real app-server task**

With a configured Provider and real workspace, create a task, observe streamed reasoning/command/tool output, steer while active, stop one run, continue it, handle one approval, and confirm completion snapshot produces no duplicate nodes.

- [ ] **Step 4: Capture evidence and close the phase**

Capture new task, running timeline, approval, stopped state, completed timeline, dark scheme and narrow-window screenshots. Record any unavailable Provider/Harmony precondition as an explicit external prerequisite, not fake success.

- [ ] **Step 5: Commit validation-only fixes**

If validation changes code, rerun affected tests and commit as `fix(desktop): close phase two validation gaps`.

## Self-review

- Spec coverage: protocol reconciliation, all required timeline item families, bounded long history, stable tail following, attachments, `/`/`@`/`$skill`, model, reasoning, approval, send, steer and stop each map to an implementation task and a validation step.
- Placeholder scan: no TBD/TODO or unspecified implementation steps remain.
- Type consistency: the plan keeps `TranscriptItem`, `ThreadState`, `AppServerRuntimeController`, `activeTurnId`, `turn/start`, `turn/steer` and `turn/interrupt` names aligned with current source and generated v2 protocol.
