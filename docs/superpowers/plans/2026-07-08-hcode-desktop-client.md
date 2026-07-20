# HCode Desktop Client Implementation Plan（历史基础计划）

> **状态：基础任务已并入成熟功能迁移计划。** 正式客户端仍是 `codex-rs/apps/hcode-desktop`；后续不再从零补 UI，而按 `2026-07-15-hcode-desktop-ui-rebuild-roadmap.md` 直接迁入 Agentcode 成熟客户端功能。本文件保留 Runtime、协议和历史任务参考。

## Product Target

HCode Desktop is a full desktop client for HCode. It must feel and operate like the Codex desktop client: desktop window, left navigation, thread list, centered agent transcript, bottom composer, right inspector, full settings center, approval/diff/tool-call workflow, and real app-server event handling.

The client is not a browser product and not a local web preview. React and Vite are implementation details for the renderer layer only. Product launch must go through a desktop shell, and the renderer must connect to real Codex app-server / HCode app-server APIs.

HCode keeps CodexCLI / Codex app-server as the core agent runtime. HCode-specific behavior is added through HCode provider configuration, HCode docs/search/workflow APIs, settings pages, and UI affordances. Reasonix is only a feature reference for context statistics, token/cost status, richer model/provider settings, and Bot connection settings. It is not the visual or runtime architecture.

## Non-Negotiable Constraints

- Do not deliver `localhost` or Vite preview as the product.
- Do not use fake runtime data, seeded threads, or mock transports in application runtime.
- Do not frame the product as a reduced first pass, demo, minimum loop, or staged substitute for the final client.
- Do not require Codex/OpenAI account login for HCode's default usage path.
- Do not store inline plaintext API keys in HCode config.
- Do not duplicate Codex Agent Core, patch, approval, exec, sandbox, MCP, Skills, or Plugins runtimes.
- Do not copy Reasonix source into the HCode mainline.

## Canonical App Location

Use `apps/hcode-desktop` as the canonical HCode Desktop app.

The existing `codex-rs/apps/hcode-desktop` tree is not the canonical product location. Its Electron files may be inspected for ideas, but the production app must live under the root workspace package so root scripts, pnpm workspace configuration, generated app-server schema, and current renderer code stay consistent.

## Required Architecture

- Electron desktop shell owns the product window and app lifecycle.
- Vite builds the React renderer only.
- In development, Electron may load the Vite renderer server, but the launched product surface is still the Electron window.
- In production, Electron loads `dist/index.html` from the renderer build.
- Electron starts or connects to a real app-server using `codex app-server --listen ws://127.0.0.1:<port>` unless the user provides `HCODE_APP_SERVER_WS_URL`.
- Renderer obtains the app-server WebSocket URL from preload when running in the desktop shell.
- Renderer falls back to `ws://127.0.0.1:4222` for direct debugging only, not product delivery.
- Vite proxy can remain for renderer debugging, but it is not a product runtime path.

## Implementation Tasks

### Task 1: Correct The Directional Docs

- Rewrite this plan so it describes the real desktop client target.
- Update `docs/hcode-dev/hcode-desktop-design.md` to explicitly state that Vite/browser preview is not product delivery.
- Ensure any old references to web-workbench runtime, seeded runtime data, or mock runtime data are removed from this plan.

### Task 2: Establish Desktop Shell In `apps/hcode-desktop`

- Add `apps/hcode-desktop/electron/main.ts`.
- Add `apps/hcode-desktop/electron/preload.ts`.
- Add `apps/hcode-desktop/tsconfig.node.json` for Electron sources.
- Add desktop scripts to `apps/hcode-desktop/package.json`:
  - `desktop:dev`
  - `desktop:build`
  - `desktop:start`
  - `desktop:package`
- Add root scripts:
  - `hcode-desktop:desktop:dev`
  - `hcode-desktop:desktop:build`
  - `hcode-desktop:desktop:start`
- The desktop shell must start a real app-server or connect to the configured one.

### Task 3: Make App-server URL Resolution Desktop-first

- Extend renderer type declarations for the preload bridge.
- Resolve WebSocket URL in this order:
  1. preload-provided desktop URL
  2. `VITE_HCODE_APP_SERVER_WS_URL`
  3. direct `ws://127.0.0.1:4222`
- Keep Vite proxy support only for explicit renderer debugging.

### Task 4: Remove Runtime Reliance On Seeded Or Mock Data

- Runtime app composition must use `useAppServerRuntime` and real app-server state.
- Test-only fake transports may remain inside tests, but application runtime must not import them.
- Development seed files must not be imported by `App.tsx` or any production shell path.

### Task 5: Fix Codex-like Desktop Layout

- Constrain `html`, `body`, and `#root` to `100vw` / `100vh` with hidden outer overflow.
- Make `.hcode-shell` a fixed desktop-window grid with explicit rail, workspace, inspector, and status areas.
- Keep transcript and settings scrolling inside their own regions.
- Prevent composer, status bar, inspector, and thread list overlap at desktop and narrow widths.
- Keep the visual hierarchy close to Codex: quiet dark UI, left rail, thread column, centered transcript, bottom composer, right inspector.

### Task 6: Replace Dumped Settings Fields With Real Settings Rows

- Generic settings pages must render structured rows, status badges, and action areas, not readonly input dumps.
- Missing backend capabilities must be shown as integration status rows, not scattered placeholder inputs.
- Model/provider, secrets, memory/knowledge, MCP, Skills, Plugins, and Bot pages must remain first-class settings pages.

### Task 7: Preserve Full Product Surface

- Keep session/thread/workspace management.
- Keep model/provider/key routing configuration.
- Keep MCP/Skills/Plugins management.
- Keep tool calls, approvals, diffs, and context rendering.
- Keep token/cache/cost status from real usage events where available.
- Keep Bot/QQ/WeChat/Feishu settings as formal product settings backed by real or planned app-server capabilities.

### Task 8: Coherent Verification After The Module Is Implemented

After the desktop shell, desktop-first app-server URL, layout containment, and settings cleanup are implemented, run a focused verification batch:

- `pnpm --filter @hcode/desktop typecheck`
- `pnpm --filter @hcode/desktop build`
- Electron build/start command only if dependencies are installed and the command can run without requiring unrelated network installation.

Do not run tests after every small edit. Verify after a coherent module is complete.

## Completion Evidence

This plan is not complete until current-state evidence shows:

- HCode Desktop launches through a desktop shell.
- The renderer connects to real app-server data and does not use seeded runtime data.
- Product docs and implementation plan no longer steer development toward web preview, mock runtime, or reduced demo framing.
- Main UI and settings layout are stable desktop layouts without overlapping panels.
- App-server URL resolution works for desktop and keeps direct renderer debugging separate from product launch.
