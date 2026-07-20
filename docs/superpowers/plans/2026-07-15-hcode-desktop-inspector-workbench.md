# HCode Desktop Inspector Workbench Implementation Plan

**Goal:** Turn the right-side Inspector into a task-aware engineering workbench for approvals, structured diffs, files, command output, environment state, and honest preview entry points.

**Architecture:** Keep the single HCode/Codex app-server runtime as the source of truth. Derive bounded presentation models from runtime state and selected timeline items; do not introduce a second agent core or fabricate terminals, files, URLs, or repository state.

**Tech Stack:** React 19, TypeScript, Vitest, Testing Library, lucide-react, Electron renderer, HCode app-server v2.

---

### Task 1: Structured diff model

- Add a pure unified-diff parser with file, hunk, added-line, and removed-line summaries.
- Cover multi-file, rename/binary metadata, empty input, and bounded source rendering.
- Replace the monolithic raw `<pre>` in Changes Inspector with file navigation and semantic line rendering.

### Task 2: Approval and review workspace

- Keep approvals adjacent to the change they authorize.
- Show explicit submitting/accepted/declined/error states and prevent duplicate decisions.
- Expose the real review action without synthesizing a result before app-server responds.

### Task 3: Task-aware Inspector routing

- Connect timeline selection to `InspectorTarget` and open the appropriate tab.
- Preserve keyboard focus, tab semantics, close behavior, and responsive overlay behavior.
- Keep Agents as observability for the single Core; do not imply multiple Core instances.

### Task 4: Files workbench

- Read the real workspace directory through app-server FS APIs.
- Provide bounded directory navigation, text preview, copy/reference actions, and explicit binary/truncated/error states.
- Reuse the existing safe FS runtime methods instead of renderer-side direct filesystem access.

### Task 5: Command output and terminal workbench

- Derive command sessions from real task transcript items.
- Show command, cwd, live/completed/failed state, output, exit information, copy, and stop/interrupt affordances where supported.
- Never display a shell prompt or terminal session that was not returned by app-server.

### Task 6: Preview entry points and validation

- Detect preview candidates only from real command output or verified configured URLs.
- Route local web previews to the existing browser surface and native outputs to explicit open-path actions.
- Add component tests, run the full desktop suite and typecheck, build the renderer, then verify the packaged desktop artifact.
