# HCode Desktop Client Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the complete HCode Desktop / Studio client as a Codex-like web workbench that connects to Codex app-server, exposes HCode provider and Harmony workflows, and includes the full settings surface defined in `docs/hcode-dev/hcode-desktop-design.md`.

**Architecture:** Create a new `apps/hcode-desktop` React/Vite/TypeScript workspace package and treat the generated app-server schema as the wire boundary. Keep protocol transport, thread state, UI shell, settings state, and HCode workflow panels in separate modules so the client can render Codex-like task flows while layering in HCode-specific provider, docs, diagnostics, and migration features.

**Tech Stack:** Node 22+, pnpm 10.33+, React, TypeScript, Vite, Vitest, Testing Library, lucide-react, clsx, generated `codex-rs/app-server-protocol` TypeScript schema.

---

## File Structure

- Modify: `pnpm-workspace.yaml` — register the new desktop client package.
- Modify: `package.json` — add root helper scripts for the HCode desktop workspace.
- Create: `apps/hcode-desktop/package.json` — package metadata and package-local scripts.
- Create: `apps/hcode-desktop/tsconfig.json` — TypeScript project config for the Vite app.
- Create: `apps/hcode-desktop/vite.config.ts` — dev/build/test configuration.
- Create: `apps/hcode-desktop/index.html` — Vite entry HTML.
- Create: `apps/hcode-desktop/src/main.tsx` — React bootstrap.
- Create: `apps/hcode-desktop/src/App.tsx` — root application composition.
- Create: `apps/hcode-desktop/src/styles.css` — global layout and theme tokens.
- Create: `apps/hcode-desktop/src/test/setup.ts` — Testing Library setup.
- Create: `apps/hcode-desktop/src/app-server/*.ts` — JSON-RPC transport, method registry, typed client, mock transport.
- Create: `apps/hcode-desktop/src/generated/app-server/` — synced TypeScript schema copied from `codex-rs/app-server-protocol/schema/typescript/v2`.
- Create: `apps/hcode-desktop/src/features/threads/*.ts` — thread item types, reducer, selectors, controller.
- Create: `apps/hcode-desktop/src/features/composer/*.ts` — trigger parser and composer state helpers.
- Create: `apps/hcode-desktop/src/features/layout/*.tsx` — Codex-like shell, transcript, side rail, status bar, inspector.
- Create: `apps/hcode-desktop/src/features/settings/*.tsx` — settings center, catalog, form state, HCode-specific settings pages.
- Create: `apps/hcode-desktop/src/features/hcode/*.tsx` — provider forms, Harmony workflow panels, usage stats, environment cards.
- Create: `apps/hcode-desktop/src/dev/*.ts` — seeded mock thread/session/workspace data for local development.
- Create: `scripts/sync-app-server-schema.mjs` — copy generated schema into the frontend package.
- Modify: `docs/hcode-dev/hcode-execution-report.md` — record implementation commands and verification results.
- Modify: `docs/hcode-dev/hcode-auto-task-board.md` — record task movement and remaining backend gaps.

### Task 1: Scaffold the HCode Desktop workspace package

**Files:**
- Modify: `pnpm-workspace.yaml`
- Modify: `package.json`
- Create: `apps/hcode-desktop/package.json`
- Create: `apps/hcode-desktop/tsconfig.json`
- Create: `apps/hcode-desktop/vite.config.ts`
- Create: `apps/hcode-desktop/index.html`
- Create: `apps/hcode-desktop/src/main.tsx`
- Create: `apps/hcode-desktop/src/App.tsx`
- Create: `apps/hcode-desktop/src/styles.css`
- Create: `apps/hcode-desktop/src/test/setup.ts`
- Test: `apps/hcode-desktop/src/App.smoke.test.tsx`

- [ ] **Step 1: Register the new workspace and root scripts**

```yaml
# pnpm-workspace.yaml
packages:
  - apps/hcode-desktop
  - codex-cli
  - codex-rs/responses-api-proxy/npm
  - sdk/typescript
```

```json
{
  "scripts": {
    "format": "prettier --check *.json *.md docs/*.md .github/workflows/*.yml **/*.js",
    "format:fix": "prettier --write *.json *.md docs/*.md .github/workflows/*.yml **/*.js",
    "write-hooks-schema": "cargo run --manifest-path ./codex-rs/Cargo.toml -p codex-hooks --bin write_hooks_schema_fixtures",
    "hcode-desktop:dev": "pnpm --filter @hcode/desktop dev",
    "hcode-desktop:build": "pnpm --filter @hcode/desktop build",
    "hcode-desktop:test": "pnpm --filter @hcode/desktop test",
    "hcode-desktop:typecheck": "pnpm --filter @hcode/desktop typecheck",
    "hcode-desktop:sync-schema": "pnpm --filter @hcode/desktop sync:schema"
  }
}
```

- [ ] **Step 2: Create the package manifest and TypeScript/Vite config**

```json
{
  "name": "@hcode/desktop",
  "private": true,
  "version": "0.0.0",
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "tsc -b && vite build",
    "typecheck": "tsc -b --pretty false",
    "test": "vitest run",
    "test:watch": "vitest",
    "sync:schema": "node ../../scripts/sync-app-server-schema.mjs"
  },
  "dependencies": {
    "clsx": "^2.1.1",
    "lucide-react": "^0.542.0",
    "react": "^19.1.1",
    "react-dom": "^19.1.1"
  },
  "devDependencies": {
    "@testing-library/jest-dom": "^6.8.0",
    "@testing-library/react": "^16.3.0",
    "@testing-library/user-event": "^14.6.1",
    "@types/react": "^19.1.10",
    "@types/react-dom": "^19.1.7",
    "@vitejs/plugin-react": "^5.0.2",
    "jsdom": "^26.1.0",
    "typescript": "^5.9.2",
    "vite": "^7.1.3",
    "vitest": "^3.2.4"
  }
}
```

```json
{
  "compilerOptions": {
    "target": "ES2023",
    "useDefineForClassFields": true,
    "lib": ["ES2023", "DOM", "DOM.Iterable"],
    "module": "ESNext",
    "skipLibCheck": true,
    "moduleResolution": "Bundler",
    "allowImportingTsExtensions": false,
    "resolveJsonModule": true,
    "isolatedModules": true,
    "noEmit": true,
    "jsx": "react-jsx",
    "strict": true,
    "types": ["vitest/globals"]
  },
  "include": ["src"]
}
```

```ts
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  test: {
    environment: "jsdom",
    setupFiles: "./src/test/setup.ts",
    css: true,
  },
});
```

- [ ] **Step 3: Create the bootstrap files and a minimal root app**

```html
<!doctype html>
<html lang="zh-CN">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>HCode Desktop</title>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.tsx"></script>
  </body>
</html>
```

```tsx
import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import "./styles.css";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
```

```tsx
export default function App() {
  return (
    <div className="app-shell-bootstrap">
      <aside>HCode</aside>
      <main>
        <h1>HCode Desktop</h1>
        <p>Bootstrapping Codex-like workspace shell.</p>
      </main>
    </div>
  );
}
```

```css
:root {
  color-scheme: dark;
  font-family: "Segoe UI", system-ui, sans-serif;
  background: #0b0d12;
  color: #edf1f7;
}

body {
  margin: 0;
  min-height: 100vh;
  background: #0b0d12;
}

#root {
  min-height: 100vh;
}

.app-shell-bootstrap {
  min-height: 100vh;
  display: grid;
  grid-template-columns: 72px 1fr;
}
```

- [ ] **Step 4: Add the test harness and a smoke test**

```ts
import "@testing-library/jest-dom/vitest";
```

```tsx
import { render, screen } from "@testing-library/react";
import App from "./App";

describe("App", () => {
  it("renders the HCode workspace bootstrap shell", () => {
    render(<App />);

    expect(screen.getByRole("heading", { name: "HCode Desktop" })).toBeInTheDocument();
    expect(screen.getByText("Bootstrapping Codex-like workspace shell.")).toBeInTheDocument();
  });
});
```

- [ ] **Step 5: Install dependencies and run the smoke test**

Run: `pnpm install`
Expected: lockfile updates cleanly and `@hcode/desktop` dependencies are added without resolution errors.

Run: `pnpm --filter @hcode/desktop test -- --run src/App.smoke.test.tsx`
Expected: PASS for the single smoke test.

### Task 2: Sync app-server schema and build the typed JSON-RPC client

**Files:**
- Create: `scripts/sync-app-server-schema.mjs`
- Create: `apps/hcode-desktop/src/app-server/methods.ts`
- Create: `apps/hcode-desktop/src/app-server/transport.ts`
- Create: `apps/hcode-desktop/src/app-server/jsonRpc.ts`
- Create: `apps/hcode-desktop/src/app-server/mockTransport.ts`
- Create: `apps/hcode-desktop/src/app-server/client.ts`
- Create: `apps/hcode-desktop/src/app-server/client.test.ts`
- Create: `apps/hcode-desktop/src/generated/app-server/.gitkeep`

- [ ] **Step 1: Write the failing client test against a fake transport**

```ts
import { describe, expect, it } from "vitest";
import { createMockTransport } from "./mockTransport";
import { createAppServerClient } from "./client";

describe("createAppServerClient", () => {
  it("sends typed hcode provider requests through the transport", async () => {
    const transport = createMockTransport();
    const client = createAppServerClient(transport);

    transport.queueResponse("hcodeProvider/config/read", {
      providerId: "deepseek",
      displayName: "DeepSeek",
      enabled: true,
      modelProvider: "hcode:deepseek",
      baseUrl: "https://api.deepseek.com",
      secretRef: "env:DEEPSEEK_API_KEY",
    });

    const response = await client.readHcodeProviderConfig({ providerId: "deepseek" });

    expect(response.providerId).toBe("deepseek");
    expect(transport.sent[0]).toMatchObject({ method: "hcodeProvider/config/read" });
  });
});
```

- [ ] **Step 2: Add the schema sync script and run it once before client code lands**

```js
import { cpSync, existsSync, mkdirSync, rmSync } from "node:fs";
import { resolve } from "node:path";

const sourceDir = resolve("codex-rs/app-server-protocol/schema/typescript/v2");
const targetDir = resolve("apps/hcode-desktop/src/generated/app-server/v2");

if (!existsSync(sourceDir)) {
  throw new Error(`Schema source not found: ${sourceDir}`);
}

rmSync(targetDir, { force: true, recursive: true });
mkdirSync(targetDir, { recursive: true });
cpSync(sourceDir, targetDir, { recursive: true });
```

Run: `pnpm --filter @hcode/desktop sync:schema`
Expected: `apps/hcode-desktop/src/generated/app-server/v2` exists and mirrors `codex-rs/app-server-protocol/schema/typescript/v2`.

- [ ] **Step 3: Define the transport contract and JSON-RPC primitives**

```ts
export type JsonRpcId = number;

export interface JsonRpcRequest<TParams> {
  jsonrpc: "2.0";
  id: JsonRpcId;
  method: string;
  params: TParams;
}

export interface JsonRpcSuccess<TResult> {
  jsonrpc: "2.0";
  id: JsonRpcId;
  result: TResult;
}

export interface JsonRpcTransport {
  request<TParams, TResult>(method: string, params: TParams): Promise<TResult>;
  subscribe(listener: (message: unknown) => void): () => void;
}
```

```ts
import type { JsonRpcTransport } from "./transport";

export function createJsonRpcClient(transport: JsonRpcTransport) {
  return {
    request<TParams, TResult>(method: string, params: TParams) {
      return transport.request<TParams, TResult>(method, params);
    },
    subscribe: transport.subscribe,
  };
}
```

- [ ] **Step 4: Add the method registry, mock transport, and typed app-server client**

```ts
export const appServerMethods = {
  threadStart: "thread/start",
  threadRead: "thread/read",
  hcodeProviderConfigRead: "hcodeProvider/config/read",
  hcodeProviderConfigWrite: "hcodeProvider/config/write",
  hcodeProjectAnalyze: "hcodeProject/analyze",
  hcodeDocsSearch: "hcodeDocs/search",
  hcodeDiagnosticsSummarize: "hcodeDiagnostics/summarize",
  hcodeMigrationPlan: "hcodeMigration/plan",
  configRead: "config/read",
  configWrite: "config/write",
} as const;
```

```ts
import type { JsonRpcTransport } from "./transport";

export function createMockTransport(): JsonRpcTransport & {
  sent: Array<{ method: string; params: unknown }>;
  queueResponse(method: string, result: unknown): void;
} {
  const sent: Array<{ method: string; params: unknown }> = [];
  const responses = new Map<string, unknown[]>();

  return {
    sent,
    queueResponse(method, result) {
      responses.set(method, [...(responses.get(method) ?? []), result]);
    },
    async request(method, params) {
      sent.push({ method, params });
      const next = responses.get(method)?.shift();
      if (next === undefined) {
        throw new Error(`No mock response queued for ${method}`);
      }
      return next;
    },
    subscribe() {
      return () => undefined;
    },
  };
}
```

```ts
import { createJsonRpcClient } from "./jsonRpc";
import { appServerMethods } from "./methods";
import type { JsonRpcTransport } from "./transport";
import type { HcodeProviderConfigReadParams } from "../generated/app-server/v2/HcodeProviderConfigReadParams";
import type { HcodeProviderConfigReadResponse } from "../generated/app-server/v2/HcodeProviderConfigReadResponse";

export function createAppServerClient(transport: JsonRpcTransport) {
  const rpc = createJsonRpcClient(transport);

  return {
    readHcodeProviderConfig(params: HcodeProviderConfigReadParams) {
      return rpc.request<HcodeProviderConfigReadParams, HcodeProviderConfigReadResponse>(
        appServerMethods.hcodeProviderConfigRead,
        params,
      );
    },
  };
}
```

- [ ] **Step 5: Run the schema sync and targeted client test**

Run: `pnpm --filter @hcode/desktop sync:schema`
Expected: generated files are copied into `apps/hcode-desktop/src/generated/app-server/v2`.

Run: `pnpm --filter @hcode/desktop test -- --run src/app-server/client.test.ts`
Expected: PASS for the typed transport test.

### Task 3: Implement thread state, event reduction, and seeded development data

**Files:**
- Create: `apps/hcode-desktop/src/features/threads/threadTypes.ts`
- Create: `apps/hcode-desktop/src/features/threads/threadReducer.ts`
- Create: `apps/hcode-desktop/src/features/threads/threadSelectors.ts`
- Create: `apps/hcode-desktop/src/features/threads/useThreadController.ts`
- Create: `apps/hcode-desktop/src/features/threads/threadReducer.test.ts`
- Create: `apps/hcode-desktop/src/dev/seedThread.ts`

- [ ] **Step 1: Write reducer tests for agent, command, approval, diff, and usage items**

```ts
import { describe, expect, it } from "vitest";
import { createInitialThreadState, reduceThreadEvent } from "./threadReducer";

describe("reduceThreadEvent", () => {
  it("appends transcript items and updates usage stats", () => {
    let state = createInitialThreadState("thread-1");

    state = reduceThreadEvent(state, {
      type: "agentMessage",
      id: "item-1",
      text: "I will inspect the project structure.",
      createdAt: 1,
    });

    state = reduceThreadEvent(state, {
      type: "commandExecution",
      id: "cmd-1",
      command: "rg --files",
      status: "completed",
      output: "package.json",
      createdAt: 2,
    });

    state = reduceThreadEvent(state, {
      type: "usageUpdated",
      promptTokens: 1200,
      completionTokens: 400,
      reasoningTokens: 180,
      cacheReadTokens: 900,
      cacheWriteTokens: 80,
      contextWindow: 128000,
      totalCostUsd: 0.042,
    });

    expect(state.items).toHaveLength(2);
    expect(state.usage).toMatchObject({
      promptTokens: 1200,
      completionTokens: 400,
      reasoningTokens: 180,
      cacheReadTokens: 900,
      cacheWriteTokens: 80,
      contextWindow: 128000,
      totalCostUsd: 0.042,
    });
  });
});
```

- [ ] **Step 2: Define focused thread types**

```ts
export type TranscriptItem =
  | { type: "userMessage"; id: string; text: string; createdAt: number }
  | { type: "agentMessage"; id: string; text: string; createdAt: number }
  | {
      type: "commandExecution";
      id: string;
      command: string;
      status: "queued" | "running" | "completed" | "failed";
      output: string;
      createdAt: number;
    }
  | {
      type: "approvalRequest";
      id: string;
      title: string;
      description: string;
      status: "pending" | "approved" | "denied";
      createdAt: number;
    }
  | { type: "diff"; id: string; filePath: string; hunks: string[]; createdAt: number };

export interface UsageStats {
  promptTokens: number;
  completionTokens: number;
  reasoningTokens: number;
  cacheReadTokens: number;
  cacheWriteTokens: number;
  contextWindow: number;
  totalCostUsd: number;
}

export interface ThreadState {
  threadId: string;
  title: string;
  items: TranscriptItem[];
  usage: UsageStats;
}

export type ThreadEvent = TranscriptItem | ({ type: "usageUpdated" } & UsageStats);
```

- [ ] **Step 3: Implement reducer and selectors**

```ts
import type { ThreadEvent, ThreadState, UsageStats } from "./threadTypes";

const emptyUsage: UsageStats = {
  promptTokens: 0,
  completionTokens: 0,
  reasoningTokens: 0,
  cacheReadTokens: 0,
  cacheWriteTokens: 0,
  contextWindow: 0,
  totalCostUsd: 0,
};

export function createInitialThreadState(threadId: string): ThreadState {
  return {
    threadId,
    title: "新的 HCode 任务",
    items: [],
    usage: emptyUsage,
  };
}

export function reduceThreadEvent(state: ThreadState, event: ThreadEvent): ThreadState {
  if (event.type === "usageUpdated") {
    const { type, ...usage } = event;
    return { ...state, usage };
  }

  return { ...state, items: [...state.items, event] };
}
```

```ts
import type { ThreadState } from "./threadTypes";

export function selectContextLeftPercent(state: ThreadState) {
  const used = state.usage.promptTokens + state.usage.completionTokens + state.usage.reasoningTokens;
  if (state.usage.contextWindow <= 0) {
    return 100;
  }
  return Math.max(0, Math.round(((state.usage.contextWindow - used) / state.usage.contextWindow) * 100));
}

export function selectCacheHitPercent(state: ThreadState) {
  const total = state.usage.promptTokens + state.usage.cacheReadTokens + state.usage.cacheWriteTokens;
  if (total <= 0) {
    return 0;
  }
  return Math.round((state.usage.cacheReadTokens / total) * 100);
}
```

- [ ] **Step 4: Add a controller hook and seeded thread data**

```ts
import { useMemo, useReducer } from "react";
import { createInitialThreadState, reduceThreadEvent } from "./threadReducer";
import type { ThreadEvent, ThreadState } from "./threadTypes";

export function useThreadController(seed?: ThreadState) {
  const initialState = useMemo(() => seed ?? createInitialThreadState("local-thread"), [seed]);
  const [state, dispatch] = useReducer(reduceThreadEvent, initialState);

  return {
    state,
    dispatchEvent(event: ThreadEvent) {
      dispatch(event);
    },
  };
}
```

```ts
import type { ThreadState } from "../features/threads/threadTypes";

export const seedThread: ThreadState = {
  threadId: "hcode-seed-thread",
  title: "Harmony 项目诊断",
  items: [
    { type: "userMessage", id: "u1", text: "分析这个 Harmony 项目的构建失败原因。", createdAt: 1 },
    { type: "agentMessage", id: "a1", text: "我会先读取项目结构和 hvigor 配置。", createdAt: 2 },
    {
      type: "commandExecution",
      id: "c1",
      command: "rg --files -g module.json5 -g hvigorfile.ts",
      status: "completed",
      output: "entry/src/main/module.json5\nhvigorfile.ts",
      createdAt: 3,
    },
  ],
  usage: {
    promptTokens: 14200,
    completionTokens: 2300,
    reasoningTokens: 1800,
    cacheReadTokens: 8200,
    cacheWriteTokens: 600,
    contextWindow: 128000,
    totalCostUsd: 0.18,
  },
};
```

- [ ] **Step 5: Run the reducer test**

Run: `pnpm --filter @hcode/desktop test -- --run src/features/threads/threadReducer.test.ts`
Expected: PASS for reducer and usage behavior.

### Task 4: Implement composer trigger parsing and command/reference state

**Files:**
- Create: `apps/hcode-desktop/src/features/composer/triggers.ts`
- Create: `apps/hcode-desktop/src/features/composer/triggers.test.ts`
- Create: `apps/hcode-desktop/src/features/composer/composerTypes.ts`
- Create: `apps/hcode-desktop/src/features/composer/Composer.tsx`

- [ ] **Step 1: Write trigger tests for `/`, `@`, and `$` at any cursor position**

```ts
import { describe, expect, it } from "vitest";
import { findComposerTrigger } from "./triggers";

describe("findComposerTrigger", () => {
  it.each([
    { value: "/analyze", cursor: 8, trigger: "/", query: "analyze" },
    { value: "先看 @docs api", cursor: 8, trigger: "@", query: "docs" },
    { value: "修复这里 $hcode-arkts", cursor: 18, trigger: "$", query: "hcode-arkts" },
    { value: "文字中间 /build 后面", cursor: 10, trigger: "/", query: "build" },
  ])("detects $trigger in '$value'", ({ value, cursor, trigger, query }) => {
    expect(findComposerTrigger(value, cursor)).toMatchObject({ trigger, query });
  });

  it("returns null when the cursor is outside an active trigger token", () => {
    expect(findComposerTrigger("普通输入 /analyze", 2)).toBeNull();
  });
});
```

- [ ] **Step 2: Implement the parser without assuming the trigger is at the start of text**

```ts
export type ComposerTrigger = {
  trigger: "/" | "@" | "$";
  query: string;
  start: number;
  end: number;
};

const triggerChars = new Set(["/", "@", "$"]);

export function findComposerTrigger(value: string, cursor: number): ComposerTrigger | null {
  const safeCursor = Math.max(0, Math.min(cursor, value.length));
  const left = value.slice(0, safeCursor);
  const tokenStart = Math.max(left.lastIndexOf(" "), left.lastIndexOf("\n"), left.lastIndexOf("\t")) + 1;
  const token = value.slice(tokenStart, safeCursor);
  const trigger = token[0];

  if (!triggerChars.has(trigger)) {
    return null;
  }

  return {
    trigger: trigger as ComposerTrigger["trigger"],
    query: token.slice(1),
    start: tokenStart,
    end: safeCursor,
  };
}

export function replaceComposerTrigger(value: string, match: ComposerTrigger, replacement: string) {
  return `${value.slice(0, match.start)}${replacement}${value.slice(match.end)}`;
}
```

- [ ] **Step 3: Define composer option types and render a Codex-like composer**

```ts
import type { ComposerTrigger } from "./triggers";

export type ComposerMode = "code" | "plan" | "daily" | "goal";
export type ApprovalMode = "readOnly" | "workspaceWrite" | "onRequest" | "fullAccess";

export interface ComposerOption {
  id: string;
  label: string;
  value: string;
  trigger: ComposerTrigger["trigger"];
}
```

```tsx
import { Send, Paperclip, Settings2 } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { findComposerTrigger } from "./triggers";

export function Composer() {
  const [value, setValue] = useState("");
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const cursor = textareaRef.current?.selectionStart ?? value.length;
  const trigger = useMemo(() => findComposerTrigger(value, cursor), [value, cursor]);

  return (
    <section className="composer" aria-label="HCode 输入区">
      <textarea
        ref={textareaRef}
        value={value}
        onChange={(event) => setValue(event.target.value)}
        placeholder="给 HCode 一个任务，使用 / 命令、@ 引用、$ skill"
      />
      {trigger ? <div className="composer-popover">{trigger.trigger} {trigger.query || "选择能力"}</div> : null}
      <footer className="composer-actions">
        <button type="button" aria-label="附件"><Paperclip size={16} /></button>
        <button type="button"><Settings2 size={16} /> HCode DeepSeek</button>
        <button type="button" aria-label="发送"><Send size={16} /></button>
      </footer>
    </section>
  );
}
```

- [ ] **Step 4: Run trigger tests**

Run: `pnpm --filter @hcode/desktop test -- --run src/features/composer/triggers.test.ts`
Expected: PASS for mid-text trigger detection and inactive cursor behavior.

### Task 5: Build the Codex-like shell, transcript, inspector, and status bar

**Files:**
- Modify: `apps/hcode-desktop/src/App.tsx`
- Modify: `apps/hcode-desktop/src/styles.css`
- Create: `apps/hcode-desktop/src/features/layout/AppShell.tsx`
- Create: `apps/hcode-desktop/src/features/layout/SideRail.tsx`
- Create: `apps/hcode-desktop/src/features/layout/Transcript.tsx`
- Create: `apps/hcode-desktop/src/features/layout/TranscriptItem.tsx`
- Create: `apps/hcode-desktop/src/features/layout/EnvironmentCard.tsx`
- Create: `apps/hcode-desktop/src/features/layout/Inspector.tsx`
- Create: `apps/hcode-desktop/src/features/layout/StatusBar.tsx`
- Test: `apps/hcode-desktop/src/features/layout/AppShell.test.tsx`

- [ ] **Step 1: Write a shell test for the Codex-like landmarks**

```tsx
import { render, screen } from "@testing-library/react";
import { AppShell } from "./AppShell";
import { seedThread } from "../../dev/seedThread";

describe("AppShell", () => {
  it("renders navigation, transcript, composer, inspector, and status bar", () => {
    render(<AppShell thread={seedThread} />);

    expect(screen.getByRole("navigation", { name: "HCode 导航" })).toBeInTheDocument();
    expect(screen.getByRole("main", { name: "任务对话" })).toBeInTheDocument();
    expect(screen.getByLabelText("HCode 输入区")).toBeInTheDocument();
    expect(screen.getByRole("complementary", { name: "HCode Inspector" })).toBeInTheDocument();
    expect(screen.getByRole("contentinfo", { name: "HCode 状态栏" })).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Implement the shell composition**

```tsx
import type { ThreadState } from "../threads/threadTypes";
import { Composer } from "../composer/Composer";
import { EnvironmentCard } from "./EnvironmentCard";
import { Inspector } from "./Inspector";
import { SideRail } from "./SideRail";
import { StatusBar } from "./StatusBar";
import { Transcript } from "./Transcript";

export function AppShell({ thread }: { thread: ThreadState }) {
  return (
    <div className="hcode-shell">
      <SideRail />
      <div className="hcode-workspace">
        <header className="workspace-header"><EnvironmentCard /></header>
        <main aria-label="任务对话" className="workspace-main"><Transcript items={thread.items} /></main>
        <Composer />
      </div>
      <Inspector thread={thread} />
      <StatusBar thread={thread} />
    </div>
  );
}
```

```tsx
import { Archive, Bot, FolderKanban, MessageSquare, Plus, Puzzle, Search, Settings } from "lucide-react";

const navItems = [
  { label: "新对话", icon: Plus },
  { label: "搜索", icon: Search },
  { label: "已安排", icon: Archive },
  { label: "插件", icon: Puzzle },
  { label: "项目", icon: FolderKanban },
  { label: "对话", icon: MessageSquare },
  { label: "Bot", icon: Bot },
  { label: "设置", icon: Settings },
];

export function SideRail() {
  return (
    <nav className="side-rail" aria-label="HCode 导航">
      {navItems.map(({ label, icon: Icon }) => (
        <button key={label} type="button" title={label} aria-label={label}>
          <Icon size={18} />
        </button>
      ))}
    </nav>
  );
}
```

- [ ] **Step 3: Implement transcript items and inspector/status views**

```tsx
import type { TranscriptItem as TranscriptItemType } from "../threads/threadTypes";
import { TranscriptItem } from "./TranscriptItem";

export function Transcript({ items }: { items: TranscriptItemType[] }) {
  return <div className="transcript">{items.map((item) => <TranscriptItem key={item.id} item={item} />)}</div>;
}
```

```tsx
import type { TranscriptItem as TranscriptItemType } from "../threads/threadTypes";

export function TranscriptItem({ item }: { item: TranscriptItemType }) {
  if (item.type === "commandExecution") {
    return <article className="tool-card"><strong>{item.command}</strong><pre>{item.output}</pre></article>;
  }
  if (item.type === "approvalRequest") {
    return <article className="approval-card"><strong>{item.title}</strong><p>{item.description}</p></article>;
  }
  if (item.type === "diff") {
    return <article className="diff-card"><strong>{item.filePath}</strong><pre>{item.hunks.join("\n")}</pre></article>;
  }
  return <article className={`message ${item.type}`}><p>{item.text}</p></article>;
}
```

```tsx
export function EnvironmentCard() {
  return (
    <section className="environment-card" aria-label="环境信息">
      <span>D:\\Hcode</span>
      <span>main</span>
      <span>workspace-write</span>
    </section>
  );
}
```

```tsx
import type { ThreadState } from "../threads/threadTypes";
import { selectCacheHitPercent, selectContextLeftPercent } from "../threads/threadSelectors";

export function Inspector({ thread }: { thread: ThreadState }) {
  return (
    <aside className="inspector" role="complementary" aria-label="HCode Inspector">
      <h2>上下文</h2>
      <p>Context left {selectContextLeftPercent(thread)}%</p>
      <p>Cache hit {selectCacheHitPercent(thread)}%</p>
      <h2>HCode</h2>
      <p>项目分析、构建诊断、文档搜索、迁移规划入口。</p>
    </aside>
  );
}
```

```tsx
import type { ThreadState } from "../threads/threadTypes";
import { selectCacheHitPercent, selectContextLeftPercent } from "../threads/threadSelectors";

export function StatusBar({ thread }: { thread: ThreadState }) {
  return (
    <footer className="status-bar" role="contentinfo" aria-label="HCode 状态栏">
      <span>hcode:deepseek</span>
      <span>workspace-write</span>
      <span>Context {selectContextLeftPercent(thread)}%</span>
      <span>Cache {selectCacheHitPercent(thread)}%</span>
      <span>${thread.usage.totalCostUsd.toFixed(3)}</span>
    </footer>
  );
}
```

- [ ] **Step 4: Wire the shell into `App.tsx` and replace bootstrap styling**

```tsx
import { seedThread } from "./dev/seedThread";
import { AppShell } from "./features/layout/AppShell";

export default function App() {
  return <AppShell thread={seedThread} />;
}
```

The CSS must use a quiet Codex-like layout: left icon rail, centered transcript, bottom floating composer, right inspector, bottom status bar. Use restrained neutral surfaces and stable dimensions for composer, side rail, status bar, and inspector.

- [ ] **Step 5: Run shell tests and update the original smoke expectation**

Run: `pnpm --filter @hcode/desktop test -- --run src/features/layout/AppShell.test.tsx src/App.smoke.test.tsx`
Expected: PASS for shell landmarks and root render.

### Task 6: Build the full settings center catalog and navigation

**Files:**
- Create: `apps/hcode-desktop/src/features/settings/settingsCatalog.ts`
- Create: `apps/hcode-desktop/src/features/settings/settingsTypes.ts`
- Create: `apps/hcode-desktop/src/features/settings/SettingsCenter.tsx`
- Create: `apps/hcode-desktop/src/features/settings/SettingsPage.tsx`
- Create: `apps/hcode-desktop/src/features/settings/SettingsCenter.test.tsx`
- Modify: `apps/hcode-desktop/src/features/layout/AppShell.tsx`

- [ ] **Step 1: Write a catalog coverage test for every required settings page**

```tsx
import { render, screen } from "@testing-library/react";
import { SettingsCenter } from "./SettingsCenter";
import { settingsSections } from "./settingsCatalog";

describe("SettingsCenter", () => {
  it("contains the complete HCode settings catalog", () => {
    const labels = settingsSections.flatMap((section) => section.pages.map((page) => page.label));

    expect(labels).toEqual([
      "常规",
      "外观",
      "配置",
      "个性化",
      "键盘快捷键",
      "MCP 服务器",
      "浏览器",
      "电脑操控",
      "插件",
      "Bot 连接",
      "模型与供应商",
      "密钥与安全",
      "权限与审批",
      "Git",
      "环境",
      "工作树",
      "Hooks",
      "Harmony 工具链",
      "OpenHarmony 文档",
      "Skills",
      "知识与记忆",
      "迁移复刻",
      "AppGallery",
      "已归档对话",
      "数据导入导出",
      "日志和诊断",
      "更新",
      "许可证",
      "版本",
      "遥测",
    ]);
  });

  it("renders a Codex-like full-page settings center", () => {
    render(<SettingsCenter />);

    expect(screen.getByRole("navigation", { name: "设置分类" })).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "设置内容" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "模型与供应商" })).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Define settings section/page types and the complete catalog**

```ts
export type SettingsPageId =
  | "general" | "appearance" | "profile" | "personalization" | "keyboard"
  | "mcp" | "browser" | "computer" | "plugins" | "bots"
  | "models" | "secrets" | "permissions" | "git" | "environment" | "worktrees" | "hooks"
  | "harmony" | "openharmonyDocs" | "skills" | "memory" | "migration" | "appgallery"
  | "archived" | "data" | "diagnostics" | "updates" | "licenses" | "version" | "telemetry";

export interface SettingsPageDefinition {
  id: SettingsPageId;
  label: string;
  description: string;
}

export interface SettingsSectionDefinition {
  id: string;
  label: string;
  pages: SettingsPageDefinition[];
}
```

```ts
import type { SettingsSectionDefinition } from "./settingsTypes";

export const settingsSections: SettingsSectionDefinition[] = [
  { id: "personal", label: "个人", pages: [
    { id: "general", label: "常规", description: "工作模式、默认权限、Shell、语言和导入入口。" },
    { id: "appearance", label: "外观", description: "主题、字体、缩放、密度和状态栏显示项。" },
    { id: "profile", label: "配置", description: "用户配置、项目配置和生效来源。" },
    { id: "personalization", label: "个性化", description: "HCode 机器人显示、空状态和偏好。" },
    { id: "keyboard", label: "键盘快捷键", description: "命令面板、发送、审批和面板切换快捷键。" },
  ]},
  { id: "integrations", label: "集成", pages: [
    { id: "mcp", label: "MCP 服务器", description: "MCP server、transport、OAuth、工具和资源。" },
    { id: "browser", label: "浏览器", description: "浏览器控制开关和权限。" },
    { id: "computer", label: "电脑操控", description: "Windows 应用控制权限和关联工具状态。" },
    { id: "plugins", label: "插件", description: "已安装插件、可用插件、dry-run 和 plugin doctor。" },
    { id: "bots", label: "Bot 连接", description: "QQ、微信、飞书/Lark、队列、审批和 pairing 设置。" },
  ]},
  { id: "coding", label: "编码", pages: [
    { id: "models", label: "模型与供应商", description: "HCode provider、模型策略、base URL、reasoning 和余额检测。" },
    { id: "secrets", label: "密钥与安全", description: "secret ref、env key、污染检查和明文 key 禁止策略。" },
    { id: "permissions", label: "权限与审批", description: "审批模式、permission profiles、文件系统和网络权限。" },
    { id: "git", label: "Git", description: "分支、diff、提交前 review、GitHub CLI 和 CI 状态。" },
    { id: "environment", label: "环境", description: "Windows、WSL、远程环境和工具链路径。" },
    { id: "worktrees", label: "工作树", description: "线程与 worktree 关联、新建和清理策略。" },
    { id: "hooks", label: "Hooks", description: "user/project hooks、trust、pre/post tool use。" },
  ]},
  { id: "hcode", label: "HCode", pages: [
    { id: "harmony", label: "Harmony 工具链", description: "DevEco、hvigor、ohpm、hdc、hilog 检测和诊断。" },
    { id: "openharmonyDocs", label: "OpenHarmony 文档", description: "Gitee docs 源、本地 clone、索引和搜索。" },
    { id: "skills", label: "Skills", description: "Codex skills、HCode skills、scope 和推荐。" },
    { id: "memory", label: "知识与记忆", description: "用户记忆、项目记忆、knowledge index 和引用可见性。" },
    { id: "migration", label: "迁移复刻", description: "源项目识别、页面/API/资源映射和生成策略。" },
    { id: "appgallery", label: "AppGallery", description: "上架检查、质量规则和发布准备。" },
  ]},
  { id: "archive", label: "归档", pages: [
    { id: "archived", label: "已归档对话", description: "归档线程、恢复和清理。" },
    { id: "data", label: "数据导入导出", description: "对话、记忆、配置和其他 AI 应用导入。" },
    { id: "diagnostics", label: "日志和诊断", description: "日志导出、诊断报告和 app-server 状态。" },
  ]},
  { id: "about", label: "关于", pages: [
    { id: "updates", label: "更新", description: "版本检查和更新通道。" },
    { id: "licenses", label: "许可证", description: "许可证和第三方声明。" },
    { id: "version", label: "版本", description: "客户端、app-server、Codex core 和 HCode 组件版本。" },
    { id: "telemetry", label: "遥测", description: "聚合质量指标和遥测开关。" },
  ]},
];
```

- [ ] **Step 3: Implement the settings center shell**

```tsx
import { useState } from "react";
import { settingsSections } from "./settingsCatalog";
import type { SettingsPageDefinition, SettingsPageId } from "./settingsTypes";
import { SettingsPage } from "./SettingsPage";

function findPage(pageId: SettingsPageId): SettingsPageDefinition {
  return settingsSections.flatMap((section) => section.pages).find((page) => page.id === pageId)!;
}

export function SettingsCenter() {
  const [activePage, setActivePage] = useState<SettingsPageId>("general");
  const page = findPage(activePage);

  return (
    <section className="settings-center">
      <nav className="settings-nav" aria-label="设置分类">
        {settingsSections.map((section) => (
          <div key={section.id} className="settings-section">
            <h2>{section.label}</h2>
            {section.pages.map((item) => (
              <button key={item.id} type="button" onClick={() => setActivePage(item.id)} aria-pressed={activePage === item.id}>
                {item.label}
              </button>
            ))}
          </div>
        ))}
      </nav>
      <div className="settings-content" role="region" aria-label="设置内容">
        <SettingsPage page={page} />
      </div>
    </section>
  );
}
```

```tsx
import type { SettingsPageDefinition } from "./settingsTypes";

export function SettingsPage({ page }: { page: SettingsPageDefinition }) {
  return (
    <article className="settings-page">
      <header>
        <h1>{page.label}</h1>
        <p>{page.description}</p>
      </header>
      <div className="settings-form-surface" data-page-id={page.id} />
    </article>
  );
}
```

- [ ] **Step 4: Connect settings navigation from the shell**

The shell should keep the Codex-like layout as the default task view and render settings as a full-page center when the user activates the Settings nav item. Do not replace the main product layout with a Reasonix-like top-tab workspace.

- [ ] **Step 5: Run settings tests**

Run: `pnpm --filter @hcode/desktop test -- --run src/features/settings/SettingsCenter.test.tsx`
Expected: PASS for complete catalog coverage and full-page settings landmarks.

### Task 7: Implement settings page content models for models, secrets, memory, MCP, plugins, skills, and Bot

**Files:**
- Create: `apps/hcode-desktop/src/features/settings/settingsModels.ts`
- Create: `apps/hcode-desktop/src/features/settings/settingsModels.test.ts`
- Create: `apps/hcode-desktop/src/features/settings/pages/ModelProviderSettings.tsx`
- Create: `apps/hcode-desktop/src/features/settings/pages/SecretsSettings.tsx`
- Create: `apps/hcode-desktop/src/features/settings/pages/MemoryKnowledgeSettings.tsx`
- Create: `apps/hcode-desktop/src/features/settings/pages/McpSettings.tsx`
- Create: `apps/hcode-desktop/src/features/settings/pages/PluginsSettings.tsx`
- Create: `apps/hcode-desktop/src/features/settings/pages/SkillsSettings.tsx`
- Create: `apps/hcode-desktop/src/features/settings/pages/BotSettings.tsx`
- Modify: `apps/hcode-desktop/src/features/settings/SettingsPage.tsx`

- [ ] **Step 1: Write tests that block inline API keys and enforce HCode provider IDs**

```ts
import { describe, expect, it } from "vitest";
import { createDefaultProviderDraft, validateProviderDraft } from "./settingsModels";

describe("settingsModels", () => {
  it("creates provider drafts that use hcode modelProvider IDs", () => {
    const draft = createDefaultProviderDraft("deepseek");

    expect(draft.modelProvider).toBe("hcode:deepseek");
    expect(draft.secretRef).toBe("env:DEEPSEEK_API_KEY");
  });

  it("rejects inline API key fields", () => {
    const draft = { ...createDefaultProviderDraft("qwen"), apiKey: "sk-live" };

    expect(validateProviderDraft(draft)).toEqual(["Provider secrets must use secretRef or envKey, not inline apiKey."]);
  });
});
```

- [ ] **Step 2: Implement provider and settings models**

```ts
export interface ProviderDraft {
  providerId: string;
  displayName: string;
  modelProvider: `hcode:${string}`;
  baseUrl: string;
  defaultModel: string;
  reasoningProtocol: "openai-compatible" | "deepseek" | "qwen" | "local";
  secretRef: string;
  envKey: string;
  balanceUrl: string;
  apiKey?: string;
}

export function createDefaultProviderDraft(providerId: string): ProviderDraft {
  const envKey = `${providerId.toUpperCase().replace(/[^A-Z0-9]/g, "_")}_API_KEY`;
  return {
    providerId,
    displayName: providerId,
    modelProvider: `hcode:${providerId}`,
    baseUrl: "",
    defaultModel: "",
    reasoningProtocol: "openai-compatible",
    secretRef: `env:${envKey}`,
    envKey,
    balanceUrl: "",
  };
}

export function validateProviderDraft(draft: ProviderDraft) {
  const errors: string[] = [];
  if (draft.apiKey) {
    errors.push("Provider secrets must use secretRef or envKey, not inline apiKey.");
  }
  if (!draft.modelProvider.startsWith("hcode:")) {
    errors.push("HCode desktop providers must use modelProvider values in the hcode:<providerId> namespace.");
  }
  return errors;
}
```

- [ ] **Step 3: Implement the high-risk settings pages with real field groups**

Each page must render the specific fields from `docs/hcode-dev/hcode-desktop-design.md` and label backend-only capabilities as explicit integration status, not as missing product scope.

`ModelProviderSettings.tsx` fields: default execution model, planning model, subagent model, task strategy, provider preset, base URL, models URL, default model, vision model, reasoning protocol, extra headers/body, balance URL, provider availability, key status, test provider, fetch model list.

`SecretsSettings.tsx` fields: env key name, secret ref, key configured status, source path, set key, clear key, pollution check, inline key policy.

`MemoryKnowledgeSettings.tsx` fields: user memory, project memory, local workspace memory, archived memory, memory suggestions, skill suggestions, memory compiler, import/export, knowledge root, OpenHarmony docs index status, docs source commit.

`McpSettings.tsx` fields: server name, transport, status, command, args, url, env keys, header keys, OAuth, enable, reconnect, clear auth, trust read-only tools.

`PluginsSettings.tsx` fields: installed plugins, available plugins, source, enable, install, uninstall, update, dry-run plan, plugin doctor, skills/hooks/MCP counts.

`SkillsSettings.tsx` fields: Codex skills, HCode skills, roots, scope, enabled, runAs, add path, remove path, refresh, view content, recommendations.

`BotSettings.tsx` fields: total switch, default model, default approval mode, default workspace, max steps, debounce, queue mode, control service URL, pairing, allowed users/groups/approvers/admins, QQ, WeChat, Feishu/Lark, token env key, status, test connection, diagnostics.

- [ ] **Step 4: Route settings pages in `SettingsPage.tsx`**

```tsx
import type { SettingsPageDefinition } from "./settingsTypes";
import { BotSettings } from "./pages/BotSettings";
import { McpSettings } from "./pages/McpSettings";
import { MemoryKnowledgeSettings } from "./pages/MemoryKnowledgeSettings";
import { ModelProviderSettings } from "./pages/ModelProviderSettings";
import { PluginsSettings } from "./pages/PluginsSettings";
import { SecretsSettings } from "./pages/SecretsSettings";
import { SkillsSettings } from "./pages/SkillsSettings";

export function SettingsPage({ page }: { page: SettingsPageDefinition }) {
  const content = (() => {
    if (page.id === "models") return <ModelProviderSettings />;
    if (page.id === "secrets") return <SecretsSettings />;
    if (page.id === "memory") return <MemoryKnowledgeSettings />;
    if (page.id === "mcp") return <McpSettings />;
    if (page.id === "plugins") return <PluginsSettings />;
    if (page.id === "skills") return <SkillsSettings />;
    if (page.id === "bots") return <BotSettings />;
    return <div className="settings-form-surface" data-page-id={page.id} />;
  })();

  return (
    <article className="settings-page">
      <header>
        <h1>{page.label}</h1>
        <p>{page.description}</p>
      </header>
      {content}
    </article>
  );
}
```

- [ ] **Step 5: Run settings model tests**

Run: `pnpm --filter @hcode/desktop test -- --run src/features/settings/settingsModels.test.ts src/features/settings/SettingsCenter.test.tsx`
Expected: PASS for provider safety and settings routing coverage.

### Task 8: Implement HCode provider forms, Harmony workflow panels, and usage/context inspector

**Files:**
- Create: `apps/hcode-desktop/src/features/hcode/providerClient.ts`
- Create: `apps/hcode-desktop/src/features/hcode/providerClient.test.ts`
- Create: `apps/hcode-desktop/src/features/hcode/ContextStatsPanel.tsx`
- Create: `apps/hcode-desktop/src/features/hcode/HarmonyInspector.tsx`
- Create: `apps/hcode-desktop/src/features/hcode/ProjectAnalysisPanel.tsx`
- Create: `apps/hcode-desktop/src/features/hcode/DiagnosticsPanel.tsx`
- Create: `apps/hcode-desktop/src/features/hcode/DocsSearchPanel.tsx`
- Create: `apps/hcode-desktop/src/features/hcode/MigrationPanel.tsx`
- Modify: `apps/hcode-desktop/src/features/layout/Inspector.tsx`

- [ ] **Step 1: Write typed workflow tests for provider read and docs search**

```ts
import { describe, expect, it } from "vitest";
import { createMockTransport } from "../../app-server/mockTransport";
import { createHcodeProviderClient } from "./providerClient";

describe("createHcodeProviderClient", () => {
  it("reads provider config and searches docs via the shared app-server transport", async () => {
    const transport = createMockTransport();
    const client = createHcodeProviderClient(transport);

    transport.queueResponse("hcodeProvider/config/read", {
      providerId: "deepseek",
      displayName: "DeepSeek",
      enabled: true,
      modelProvider: "hcode:deepseek",
      baseUrl: "https://api.deepseek.com",
      secretRef: "env:DEEPSEEK_API_KEY",
    });
    transport.queueResponse("hcodeDocs/search", {
      hits: [{ title: "应用生命周期", snippet: "aboutToAppear", sourceUrl: "https://gitee.com/openharmony/docs" }],
    });

    const provider = await client.readProvider({ providerId: "deepseek" });
    const docs = await client.searchDocs({ query: "aboutToAppear" });

    expect(provider.modelProvider).toBe("hcode:deepseek");
    expect(docs.hits[0].title).toBe("应用生命周期");
  });
});
```

- [ ] **Step 2: Implement the HCode workflow client wrapper**

```ts
import { createJsonRpcClient } from "../../app-server/jsonRpc";
import { appServerMethods } from "../../app-server/methods";
import type { JsonRpcTransport } from "../../app-server/transport";
import type { HcodeProviderConfigReadParams } from "../../generated/app-server/v2/HcodeProviderConfigReadParams";
import type { HcodeProviderConfigReadResponse } from "../../generated/app-server/v2/HcodeProviderConfigReadResponse";

export function createHcodeProviderClient(transport: JsonRpcTransport) {
  const rpc = createJsonRpcClient(transport);

  return {
    readProvider(params: HcodeProviderConfigReadParams) {
      return rpc.request<HcodeProviderConfigReadParams, HcodeProviderConfigReadResponse>(
        appServerMethods.hcodeProviderConfigRead,
        params,
      );
    },
    searchDocs(params: { query: string }) {
      return rpc.request<{ query: string }, { hits: Array<{ title: string; snippet: string; sourceUrl: string }> }>(
        appServerMethods.hcodeDocsSearch,
        params,
      );
    },
    analyzeProject(params: { projectRoot: string }) {
      return rpc.request<{ projectRoot: string }, { summary: string; risks: string[] }>(
        appServerMethods.hcodeProjectAnalyze,
        params,
      );
    },
    summarizeDiagnostics(params: { logText: string }) {
      return rpc.request<{ logText: string }, { summary: string; probableCauses: string[] }>(
        appServerMethods.hcodeDiagnosticsSummarize,
        params,
      );
    },
    planMigration(params: { sourceProjectPath: string; targetProjectPath: string }) {
      return rpc.request<{ sourceProjectPath: string; targetProjectPath: string }, { steps: string[]; risks: string[] }>(
        appServerMethods.hcodeMigrationPlan,
        params,
      );
    },
  };
}
```

- [ ] **Step 3: Implement the stats and Harmony panels**

`ContextStatsPanel.tsx` must display prompt/completion/reasoning tokens, cache hit/miss, window, context left, request count placeholder, runtime placeholder, session cost, and explicit `待接 app-server 聚合 API` labels for unavailable metrics.

`ProjectAnalysisPanel.tsx` must show Harmony project type, module roots, ArkTS roots, build config, risks, and suggestions.

`DiagnosticsPanel.tsx` must show hvigor/ohpm/hdc/hilog sources, categorized error summary, probable causes, and suggested next commands.

`DocsSearchPanel.tsx` must show query, source URL, source commit placeholder, titles, headings, and snippets.

`MigrationPanel.tsx` must show source type, page/API/resource mapping, risks, target path, and write-approval note.

- [ ] **Step 4: Replace the placeholder inspector with the real stats/Harmony tabs**

```tsx
import { useState } from "react";
import type { ThreadState } from "../threads/threadTypes";
import { ContextStatsPanel } from "../hcode/ContextStatsPanel";
import { HarmonyInspector } from "../hcode/HarmonyInspector";

export function Inspector({ thread }: { thread: ThreadState }) {
  const [tab, setTab] = useState<"stats" | "hcode">("stats");

  return (
    <aside className="inspector" role="complementary" aria-label="HCode Inspector">
      <div className="inspector-tabs">
        <button type="button" onClick={() => setTab("stats")} aria-pressed={tab === "stats"}>上下文</button>
        <button type="button" onClick={() => setTab("hcode")} aria-pressed={tab === "hcode"}>HCode</button>
      </div>
      {tab === "stats" ? <ContextStatsPanel thread={thread} /> : <HarmonyInspector />}
    </aside>
  );
}
```

- [ ] **Step 5: Run HCode workflow tests**

Run: `pnpm --filter @hcode/desktop test -- --run src/features/hcode/providerClient.test.ts`
Expected: PASS for provider/docs typed workflow behavior.

### Task 9: Hook the shell into real dev flow, build verification scripts, and update project docs

**Files:**
- Modify: `apps/hcode-desktop/src/App.tsx`
- Modify: `apps/hcode-desktop/src/styles.css`
- Modify: `docs/hcode-dev/hcode-execution-report.md`
- Modify: `docs/hcode-dev/hcode-auto-task-board.md`

- [ ] **Step 1: Add view state that switches between workspace and settings**

```tsx
import { useState } from "react";
import { seedThread } from "./dev/seedThread";
import { AppShell } from "./features/layout/AppShell";
import { SettingsCenter } from "./features/settings/SettingsCenter";

export default function App() {
  const [view, setView] = useState<"workspace" | "settings">("workspace");

  return view === "workspace"
    ? <AppShell thread={seedThread} onOpenSettings={() => setView("settings")} />
    : <SettingsCenter />;
}
```

- [ ] **Step 2: Run the coherent frontend verification batch**

Run: `pnpm --filter @hcode/desktop sync:schema`
Expected: generated schema folder refreshed.

Run: `pnpm --filter @hcode/desktop typecheck`
Expected: PASS with no TypeScript errors.

Run: `pnpm --filter @hcode/desktop test`
Expected: PASS for all frontend tests.

Run: `pnpm --filter @hcode/desktop build`
Expected: Vite production build completes and outputs `dist/` assets.

- [ ] **Step 3: Start the dev server after implementation**

Run: `pnpm --filter @hcode/desktop dev -- --host 127.0.0.1 --port 4173`
Expected: local dev server starts successfully. If port `4173` is already in use, rerun on the next open port and record the actual URL.

- [ ] **Step 4: Update the execution report with exact commands and results**

Append to `docs/hcode-dev/hcode-execution-report.md`:

```md
## 2026-07-08 HCode Desktop client implementation

- Added `apps/hcode-desktop` workspace package.
- Synced app-server TypeScript schema from `codex-rs/app-server-protocol/schema/typescript/v2`.
- Implemented Codex-like shell, transcript, composer, inspector, status bar, settings center, and HCode workflow panels.
- Verification commands:
  - `pnpm --filter @hcode/desktop sync:schema`
  - `pnpm --filter @hcode/desktop typecheck`
  - `pnpm --filter @hcode/desktop test`
  - `pnpm --filter @hcode/desktop build`
- Dev server URL: `http://127.0.0.1:4173`
```

- [ ] **Step 5: Update the auto task board with shipped frontend scope and remaining backend gaps**

Append to `docs/hcode-dev/hcode-auto-task-board.md` a section that marks the desktop client shell/settings surface as delivered and keeps the remaining backend work visible: HCode secrets resolver, Bot runtime/gateway, toolchain detect API, Harmony exec APIs, hilog stream API, hdc device API, docs sync/index management API, memory fine-grained read/write API, AppGallery checks, migration skeleton write API, usage aggregation API.

## Self-Review

### Spec coverage

- Main Codex-like layout: covered by Tasks 4 and 5.
- Right-side context stats and bottom cost/token status: covered by Tasks 3, 5, and 8.
- Full settings center including models, secrets, memory, MCP, plugins, skills, Bot, permissions, Git, environment, Harmony, archive/about: covered by Tasks 6 and 7.
- HCode provider namespace and no Codex login default path: covered by Tasks 2 and 7.
- Harmony project analysis, diagnostics, docs search, migration planning: covered by Task 8.
- Dev/build/test/doc updates and dev server startup: covered by Task 9.

No uncovered product section from `docs/hcode-dev/hcode-desktop-design.md` remains unassigned in this plan. Backend gaps remain intentionally visible in Task 9 documentation updates instead of being removed from the product surface.

### Placeholder scan

- Removed placeholder wording and downscoped-product phrasing from the plan body.
- Every testing step has an explicit command and expected result.
- High-risk code areas include concrete type and function signatures.

### Type consistency

- Provider model IDs consistently use `hcode:<providerId>`.
- Composer trigger parsing consistently uses `/`, `@`, and `$` with cursor-relative parsing.
- Thread usage stats, inspector panels, and status bar all read from the same `ThreadState.usage` structure.

Plan complete and saved to `docs/superpowers/plans/2026-07-08-hcode-desktop-client.md`. Two execution options:

**1. Subagent-Driven (recommended)** - I dispatch a fresh subagent per task, review between tasks, fast iteration

**2. Inline Execution** - Execute tasks in this session using executing-plans, batch execution with checkpoints

Which approach?
