# HCode Reasonix-Style Transcript Migration

## Goal

Replace only the HCode desktop chat transcript presentation with a React adaptation of the Reasonix message-workspace interaction model. Preserve the HCode Electron shell, app-server Runtime, task data, Composer, and empty-task experience.

## Scope

The migration applies to `apps/hcode-desktop/src/features/layout/Transcript.tsx`, `TranscriptItem.tsx`, and new, focused presentation components below `features/transcript/`.

The rendered transcript must support the existing HCode item kinds: user and agent messages, reasoning, plans, commands, tools, file changes, approvals, and HCode lifecycle events. Existing inspection and approval callbacks remain the sole behavior boundary.

## Explicit exclusions

- Do not migrate Reasonix `Composer.tsx` or any of its menus, draft model, attachment model, or submission behavior.
- Do not migrate Reasonix `Welcome.tsx`, including the creation landing, headline, or suggestion cards.
- Do not migrate Reasonix Go controller code, application state, WebSocket protocol, or provider logic.
- Do not change HCode app-server requests, task creation, streaming, approvals, or Composer callbacks.

## Design

The transcript becomes a quiet, single-column document surface. User turns use a compact, right-aligned authored-message treatment. Assistant content uses readable Markdown, bounded code blocks, and structured event cards with a consistent header, status, and disclosure behavior. The existing HCode Inspector remains the destination for detailed inspection.

All migrated CSS receives the `hcode-transcript-` prefix and uses existing HCode design tokens. No Reasonix global CSS is imported.

## Data and behavior

`TranscriptItem` remains the input contract. A pure view-model mapping determines the presentation variant for each item type. `onApprovalDecision` and `onInspectItem` are passed through unchanged. The scroll container continues to follow the newest message only while the reader is at the tail; otherwise it exposes a return-to-latest control.

## Acceptance criteria

1. A real HCode user message, agent response, and streaming update render exactly once.
2. Existing approval decisions still invoke the original HCode callback.
3. Existing inspector actions still receive the original `TranscriptItem`.
4. HCode Composer remains mounted and retains its existing send, stop, attachment, model, Skills, Files, and approval interactions.
5. Empty tasks retain the current HCode empty experience; no Reasonix welcome copy or suggestion cards appear.
6. The changed transcript unit tests and TypeScript check pass before the feature is considered complete.
