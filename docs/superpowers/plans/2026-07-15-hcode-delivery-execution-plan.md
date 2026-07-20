# HCode Delivery Execution Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Complete HCode as a real Codex Desktop-grade HarmonyOS/OpenHarmony AI development workbench with no mock runtime paths.

**Architecture:** Preserve the Codex Core and app-server as the sole runtime. Rebuild the Electron renderer around a project/task ViewModel layer, then connect Harmony, migration, extension, Bot and release workflows through the same thread/turn/approval chain.

**Tech Stack:** Rust/Codex app-server v2, Electron, React, TypeScript, Vite, Zustand, HCode Rust crates.

---

### Task 1: Establish traceability and freeze false completion claims

**Files:**
- Create: `docs/hcode-dev/requirements-traceability-matrix.md`
- Modify: `docs/hcode-dev/hcode-execution-report.md`

- [x] Record the code-first baseline and mark historical evidence that cannot be reproduced as unverified.
- [ ] After each vertical slice, append requirement IDs, implementation paths, targeted tests and real acceptance evidence.

### Task 2: Rebuild the Electron desktop foundation

**Files:**
- Modify: `codex-rs/apps/hcode-desktop/electron/main.cts`
- Modify: `codex-rs/apps/hcode-desktop/electron/preload.cts`
- Modify: `codex-rs/apps/hcode-desktop/src/features/layout/App.tsx`
- Create: `codex-rs/apps/hcode-desktop/src/features/layout/DesktopTitleBar.tsx`
- Create: `codex-rs/apps/hcode-desktop/src/features/layout/ProjectSidebar.tsx`

- [ ] Replace debug chrome with native Windows controls, macOS system chrome, menus, tray lifecycle and safe IPC.
- [ ] Replace thread-first navigation with project folders and materialized tasks only.
- [ ] Verify an Electron window starts a single local app-server and renderer uses the preload-supplied address.

### Task 3: Complete the real task workbench slice

**Files:**
- Modify: `codex-rs/apps/hcode-desktop/src/stores/appStore.ts`
- Modify: `codex-rs/apps/hcode-desktop/src/services/app-server/useAppServerRuntime.ts`
- Modify: `codex-rs/apps/hcode-desktop/src/features/threads/Transcript.tsx`
- Modify: `codex-rs/apps/hcode-desktop/src/features/threads/Composer.tsx`
- Create: `codex-rs/apps/hcode-desktop/src/features/threads/TaskSurface.tsx`

- [ ] Build a draft task locally; create `thread/start` only at first send.
- [ ] Deduplicate item deltas, completed events and final turn snapshots by stable item ID.
- [ ] Make attachments, mentions, model, reasoning and approval settings alter actual turn data/configuration.
- [ ] Handle approval, stop, steer, error and reconnect in the same task surface.

### Task 4: Connect Inspector and Harmony execution through Codex approval

**Files:**
- Modify: `codex-rs/apps/hcode-desktop/src/features/layout/Inspector.tsx`
- Modify: `codex-rs/apps/hcode-desktop/src/features/hcode/*.tsx`
- Modify: `codex-rs/apps/hcode-desktop/src/services/app-server/methods.ts`

- [ ] Display real files, changes, Diff and command output from the active task.
- [ ] Route Harmony execution through `hcodeTools/buildCommand` then existing `command/exec`.
- [ ] Return results to the task timeline and HCode Inspector; migration writes remain Patch/approval mediated.

### Task 5: Close configuration and extension product flows

**Files:**
- Modify: `codex-rs/apps/hcode-desktop/src/features/settings/*`
- Modify: `codex-rs/app-server/README.md`
- Modify: affected protocol, processor and JSON-RPC test files only when API gaps are identified.

- [ ] Connect Provider, Secret, Skills, MCP, Plugins, Memory, Bot and Harmony settings to actual APIs.
- [ ] Keep plaintext secrets out of APIs, UI state, logs and exports.
- [ ] Add README/schema/JSON-RPC/Desktop runtime/UI coverage for every new API.

### Task 6: Validate vertical product capabilities and release

**Files:**
- Modify: `docs/hcode-dev/hcode-execution-report.md`
- Modify: `docs/hcode-dev/requirements-traceability-matrix.md`
- Modify: `docs/需求文档/31-HCode项目需求与进度总览.md`
- Modify: `docs/需求文档/32-HCode全量功能需求清单.md`

- [ ] Run real Harmony analysis/build/diagnostic/repair/device-log acceptance on a DevEco-equipped environment.
- [ ] Establish Android/RN/Flutter/mini-program/H5 migration samples and validate generated Harmony builds.
- [ ] Validate Bot adapters and automation recovery with real accounts where credentials are supplied.
- [ ] Build, install, launch, upgrade and uninstall the latest Windows package; record results before claiming E4 completion.
