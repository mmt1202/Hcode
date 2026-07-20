# HCode Reasonix-Style Transcript Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give HCode a Reasonix-inspired message timeline while preserving its existing Composer and app-server behavior.

**Architecture:** Keep `TranscriptItem` as the only data contract. Introduce focused presentation components under `features/transcript/`, then have the existing layout `TranscriptItem` delegate rendering to them. Keep non-message items on HCode's existing `TimelineCard` behavior and preserve all existing callbacks.

**Tech Stack:** React, TypeScript, Vitest, Testing Library, existing HCode design tokens.

---

### Task 1: Lock the runtime behavior with a transcript integration test

**Files:**
- Modify: `apps/hcode-desktop/src/features/layout/Transcript.test.tsx`
- Modify: `apps/hcode-desktop/src/features/layout/TranscriptItem.test.tsx`

- [ ] **Step 1: Write a failing test for the retained behavior**

Add a test rendering a selected thread containing a user message, agent message, and pending approval. Assert that each item has one `data-testid`, the approval action calls `runtime.answerApproval`, and the existing Composer is not imported by `Transcript`.

- [ ] **Step 2: Run the focused test to verify it fails**

Run: `pnpm vitest run src/features/layout/Transcript.test.tsx src/features/layout/TranscriptItem.test.tsx`

Expected: failure until the migrated presentation exposes the new transcript semantics.

- [ ] **Step 3: Implement only the required presentation hooks**

Keep `Transcript`'s `runtime.selectedThread.items`, `pendingApprovals`, `onInspectItem`, and `runtime.answerApproval` wiring intact. Add semantic classes and roles only where the failing test requires them.

- [ ] **Step 4: Re-run the focused test**

Run: `pnpm vitest run src/features/layout/Transcript.test.tsx src/features/layout/TranscriptItem.test.tsx`

Expected: PASS.

### Task 2: Add Reasonix-style message surfaces without importing its Runtime

**Files:**
- Create: `apps/hcode-desktop/src/features/transcript/ConversationMessage.tsx`
- Create: `apps/hcode-desktop/src/features/transcript/ConversationMessage.test.tsx`
- Modify: `apps/hcode-desktop/src/features/layout/TranscriptItem.tsx`

- [ ] **Step 1: Write failing message-surface tests**

Test that a `userMessage` becomes a labelled authored message and an `agentMessage` becomes a labelled assistant document surface. Include multi-line code text so the test verifies preservation of message text rather than a synthetic replacement.

- [ ] **Step 2: Run the new test to verify it fails**

Run: `pnpm vitest run src/features/transcript/ConversationMessage.test.tsx`

Expected: failure because `ConversationMessage` does not exist.

- [ ] **Step 3: Implement `ConversationMessage`**

Accept only `Extract<TranscriptItem, { type: "userMessage" | "agentMessage" }>` as input. Render message role, content, pending state, and stable `data-testid`. Do not call the app-server or introduce a draft state.

- [ ] **Step 4: Delegate message items from `TranscriptItem`**

Replace only the `userMessage` and `agentMessage` switch arm with `ConversationMessage`; retain all non-message switch arms and `TimelineCard` behavior unchanged.

- [ ] **Step 5: Re-run focused tests**

Run: `pnpm vitest run src/features/transcript/ConversationMessage.test.tsx src/features/layout/TranscriptItem.test.tsx`

Expected: PASS.

### Task 3: Apply scoped transcript styling and preserve empty-task behavior

**Files:**
- Create: `apps/hcode-desktop/src/features/transcript/conversation.css`
- Modify: `apps/hcode-desktop/src/features/layout/Transcript.tsx`
- Modify: `apps/hcode-desktop/src/styles.css`

- [ ] **Step 1: Write failing layout tests**

Add assertions that a non-empty transcript has `hcode-transcript--conversation`, while an empty selected task still renders `new-session-welcome` and does not contain Reasonix welcome copy.

- [ ] **Step 2: Run the layout test to verify it fails**

Run: `pnpm vitest run src/features/layout/Transcript.test.tsx`

Expected: failure because the conversation class is absent.

- [ ] **Step 3: Add prefixed CSS**

Use `hcode-transcript-*` selectors only. Create a readable centred document column, authored-message alignment, assistant Markdown/code hierarchy, responsive width rules, and reduced-motion fallback. Import the CSS from the transcript presentation boundary.

- [ ] **Step 4: Add the non-empty class in `Transcript`**

Set `hcode-transcript--conversation` only after the existing empty-state return branch. Do not alter `NewSessionWelcome`, its text, or suggestion behavior.

- [ ] **Step 5: Re-run focused tests**

Run: `pnpm vitest run src/features/layout/Transcript.test.tsx src/features/transcript/ConversationMessage.test.tsx`

Expected: PASS.

### Task 4: Validate the full desktop surface

**Files:**
- Verify: `apps/hcode-desktop/src/features/layout/AppShell.tsx`
- Verify: `apps/hcode-desktop/src/features/composer/Composer.tsx`

- [ ] **Step 1: Run affected tests and TypeScript check**

Run: `pnpm vitest run src/features/layout/Transcript.test.tsx src/features/layout/TranscriptItem.test.tsx src/features/transcript/ConversationMessage.test.tsx && pnpm typecheck`

Expected: all focused tests and TypeScript check pass.

- [ ] **Step 2: Run the desktop application**

Run: `pnpm desktop:dev`

Expected: HCode opens with the existing Composer unchanged; an existing task renders the new conversation surface; an empty task renders HCode's existing welcome surface.

- [ ] **Step 3: Verify a real conversation manually**

Send one prompt through the existing Composer. Confirm one user message and one agent message appear; confirm no duplicate message and that pending approvals remain actionable.
