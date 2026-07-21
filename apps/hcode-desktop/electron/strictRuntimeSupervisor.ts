import { app, BrowserWindow } from "electron";
import { spawn, type ChildProcess } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { createServer, createConnection } from "node:net";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const RESTART_WINDOW_MS = 5 * 60_000;
const MAX_RESTARTS = 5;
const MAX_BACKOFF_MS = 8_000;

type SupervisorPhase = "idle" | "starting" | "running" | "backoff" | "failed" | "stopped" | "external";
type RuntimeManifest = {
  schemaVersion?: number;
  platform?: string;
  arch?: string;
  binaries?: string[];
  hashes?: Record<string, string>;
  profile?: string;
};

export type StrictRuntimeSupervisorState = {
  phase: SupervisorPhase;
  wsUrl: string | null;
  pid: number | null;
  runtimePath: string | null;
  manifestPath: string | null;
  restartCountInWindow: number;
  lastError: string | null;
  lastExit: { code: number | null; signal: NodeJS.Signals | null; at: number } | null;
  integrity: { valid: boolean; issues: string[]; sha256: string | null; expectedSha256: string | null } | null;
};

let child: ChildProcess | null = null;
let stopping = false;
let restartTimer: NodeJS.Timeout | null = null;
let restartTimes: number[] = [];
let state: StrictRuntimeSupervisorState = {
  phase: "idle",
  wsUrl: null,
  pid: null,
  runtimePath: null,
  manifestPath: null,
  restartCountInWindow: 0,
  lastError: null,
  lastExit: null,
  integrity: null,
};

function publish() {
  const payload = { type: "strict-runtime-supervisor", at: Date.now(), state: getStrictRuntimeSupervisorState() };
  for (const window of BrowserWindow.getAllWindows()) {
    if (!window.isDestroyed()) window.webContents.send("hcode:runtimeEvent", payload);
  }
}

function setState(patch: Partial<StrictRuntimeSupervisorState>) {
  state = { ...state, ...patch };
  publish();
}

function runtimeName() { return process.platform === "win32" ? "hcode.exe" : "hcode"; }
function runtimePlatformDir() { return `${process.platform}-${process.arch}`; }
function resourcesBinRoot() {
  return app.isPackaged ? join(process.resourcesPath, "bin") : join(__dirname, "..", "..", "resources", "bin");
}
function manifestPath() { return join(resourcesBinRoot(), "runtime-manifest.json"); }
function stagedRuntimePath() { return join(resourcesBinRoot(), runtimePlatformDir(), runtimeName()); }

function sha256(path: string) {
  const hash = createHash("sha256");
  hash.update(readFileSync(path));
  return hash.digest("hex");
}

function verifyStagedRuntime(runtimePath: string, pathToManifest: string) {
  const issues: string[] = [];
  if (!existsSync(runtimePath)) return { valid: false, issues: [`Runtime 不存在：${runtimePath}`], sha256: null, expectedSha256: null };
  const actual = sha256(runtimePath);
  if (!existsSync(pathToManifest)) return { valid: false, issues: [`Manifest 不存在：${pathToManifest}`], sha256: actual, expectedSha256: null };
  let manifest: RuntimeManifest;
  try { manifest = JSON.parse(readFileSync(pathToManifest, "utf8")) as RuntimeManifest; }
  catch (error) { return { valid: false, issues: [`Manifest 解析失败：${error instanceof Error ? error.message : String(error)}`], sha256: actual, expectedSha256: null }; }
  if (manifest.schemaVersion !== 2) issues.push(`Manifest schema 必须为 2，实际为 ${String(manifest.schemaVersion)}`);
  if (manifest.platform !== process.platform) issues.push(`平台不匹配：${String(manifest.platform)} != ${process.platform}`);
  if (manifest.arch !== process.arch) issues.push(`架构不匹配：${String(manifest.arch)} != ${process.arch}`);
  if (!manifest.binaries?.includes(runtimeName())) issues.push(`Manifest 未列出 ${runtimeName()}`);
  const expected = manifest.hashes?.[runtimeName()] ?? null;
  if (!expected) issues.push(`Manifest 缺少 ${runtimeName()} SHA-256`);
  else if (expected.toLowerCase() !== actual.toLowerCase()) issues.push(`Runtime SHA-256 不匹配：expected=${expected} actual=${actual}`);
  return { valid: issues.length === 0, issues, sha256: actual, expectedSha256: expected };
}

function loopbackUrl(value: string) {
  const url = new URL(value);
  if (url.protocol !== "ws:") throw new Error("托管 app-server URL 必须使用 ws://");
  const host = url.hostname.replace(/^\[|\]$/g, "").toLowerCase();
  if (!["127.0.0.1", "localhost", "::1"].includes(host)) throw new Error("托管 app-server 必须绑定 loopback 地址");
  if (!url.port || !Number.isInteger(Number(url.port)) || Number(url.port) < 1 || Number(url.port) > 65535) throw new Error("托管 app-server URL 必须包含有效端口");
  if (url.username || url.password || url.search || url.hash) throw new Error("托管 app-server URL 不得包含凭据、查询或片段");
  return url;
}

function probe(url: string, timeoutMs = 350) {
  const endpoint = loopbackUrl(url);
  return new Promise<boolean>((resolveProbe) => {
    const socket = createConnection({ host: endpoint.hostname, port: Number(endpoint.port) });
    let settled = false;
    const finish = (available: boolean) => {
      if (settled) return;
      settled = true;
      socket.destroy();
      resolveProbe(available);
    };
    socket.setTimeout(timeoutMs);
    socket.once("connect", () => finish(true));
    socket.once("error", () => finish(false));
    socket.once("timeout", () => finish(false));
  });
}

function allocateLoopbackUrl() {
  return new Promise<string>((resolveUrl, reject) => {
    const server = createServer();
    server.unref();
    server.once("error", reject);
    server.listen({ host: "127.0.0.1", port: 0, exclusive: true }, () => {
      const address = server.address();
      if (!address || typeof address === "string") { server.close(); reject(new Error("无法分配 loopback app-server 端口")); return; }
      server.close((error) => error ? reject(error) : resolveUrl(`ws://127.0.0.1:${address.port}`));
    });
  });
}

async function waitUntilReady(url: string, timeoutMs = 30_000) {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    if (await probe(url, 250)) return;
    await new Promise((resolveDelay) => setTimeout(resolveDelay, 250));
  }
  throw new Error(`等待 app-server 启动超时：${url}`);
}

function runtimeCommand() {
  const configured = process.env.HCODE_CLI ?? process.env.HCODE_CODEX_CLI;
  if (configured) return { command: configured, staged: false };
  const staged = stagedRuntimePath();
  if (existsSync(staged)) return { command: staged, staged: true };
  return { command: "hcode", staged: false };
}

function trimRestartWindow(now = Date.now()) {
  restartTimes = restartTimes.filter((at) => now - at < RESTART_WINDOW_MS);
  state.restartCountInWindow = restartTimes.length;
}

function scheduleRestart() {
  trimRestartWindow();
  if (restartTimes.length >= MAX_RESTARTS) {
    setState({ phase: "failed", lastError: `Runtime 在 5 分钟内重启达到 ${MAX_RESTARTS} 次，已停止自动重启`, pid: null });
    return;
  }
  restartTimes.push(Date.now());
  const delay = Math.min(MAX_BACKOFF_MS, 500 * 2 ** Math.max(0, restartTimes.length - 1));
  setState({ phase: "backoff", restartCountInWindow: restartTimes.length });
  restartTimer = setTimeout(() => {
    restartTimer = null;
    void spawnRuntime().catch((error) => {
      setState({ lastError: error instanceof Error ? error.message : String(error) });
      scheduleRestart();
    });
  }, delay);
  restartTimer.unref();
}

async function spawnRuntime() {
  if (child || stopping || !state.wsUrl) return;
  if (await probe(state.wsUrl)) throw new Error(`托管 app-server 端口已被占用：${state.wsUrl}`);
  const command = runtimeCommand();
  const pathToManifest = manifestPath();
  const integrity = command.staged ? verifyStagedRuntime(command.command, pathToManifest) : null;
  if (integrity && !integrity.valid) throw new Error(`Runtime 完整性校验失败：${integrity.issues.join("；")}`);
  setState({ phase: "starting", runtimePath: command.command, manifestPath: command.staged ? pathToManifest : null, integrity, lastError: null });
  const spawned = spawn(command.command, ["app-server", "--listen", state.wsUrl], {
    env: {
      ...process.env,
      HCODE_DESKTOP_PARENT_PID: String(process.pid),
      HCODE_DESKTOP_RUNTIME_OWNERSHIP: "strict-supervisor",
    },
    shell: process.platform === "win32" && !existsSync(command.command),
    stdio: "ignore",
    windowsHide: true,
  });
  child = spawned;
  setState({ pid: spawned.pid ?? null });
  spawned.once("error", (error) => {
    if (child === spawned) child = null;
    setState({ pid: null, lastError: error.message });
  });
  spawned.once("exit", (code, signal) => {
    if (child === spawned) child = null;
    setState({ pid: null, lastExit: { code, signal, at: Date.now() } });
    if (!stopping) scheduleRestart();
  });
  try {
    await waitUntilReady(state.wsUrl);
    trimRestartWindow();
    setState({ phase: "running", pid: spawned.pid ?? null, restartCountInWindow: restartTimes.length });
  } catch (error) {
    spawned.kill();
    throw error;
  }
}

export function getStrictRuntimeSupervisorState(): StrictRuntimeSupervisorState {
  trimRestartWindow();
  return { ...state, integrity: state.integrity ? { ...state.integrity, issues: [...state.integrity.issues] } : null };
}

export async function restartStrictRuntime() {
  if (state.phase === "external") throw new Error("当前连接使用外部 app-server，桌面 Supervisor 无权重启");
  if (restartTimer) { clearTimeout(restartTimer); restartTimer = null; }
  restartTimes = [];
  const current = child;
  child = null;
  if (current && !current.killed) current.kill();
  setState({ phase: "idle", pid: null, restartCountInWindow: 0, lastError: null });
  await spawnRuntime();
  return getStrictRuntimeSupervisorState();
}

export async function prepareStrictRuntimeSupervisor() {
  const configured = process.env.HCODE_APP_SERVER_WS_URL ?? process.env.VITE_HCODE_APP_SERVER_WS_URL ?? null;
  const explicitlyExternal = process.env.HCODE_DESKTOP_MANAGE_APP_SERVER === "0" && configured;
  if (explicitlyExternal) {
    loopbackUrl(configured);
    setState({ phase: "external", wsUrl: configured, lastError: null });
    return getStrictRuntimeSupervisorState();
  }
  const url = configured ? loopbackUrl(configured).toString() : await allocateLoopbackUrl();
  state.wsUrl = url;
  process.env.HCODE_APP_SERVER_WS_URL = url;
  process.env.HCODE_DESKTOP_MANAGE_APP_SERVER = "0";
  await spawnRuntime();
  app.once("before-quit", () => {
    stopping = true;
    if (restartTimer) clearTimeout(restartTimer);
    restartTimer = null;
    child?.kill();
    child = null;
    setState({ phase: "stopped", pid: null });
  });
  return getStrictRuntimeSupervisorState();
}
