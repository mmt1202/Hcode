import { app, BrowserWindow, dialog, ipcMain, screen } from "electron";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, realpathSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { dirname, isAbsolute, join, resolve } from "node:path";
import { diagnosticRuntimeSupervisorSummary } from "./diagnosticSanitization.js";
import { getStrictRuntimeSupervisorState, restartStrictRuntime } from "./strictRuntimeSupervisor.js";

const CHANNEL = {
  checkpoint: "hcode:recovery:createUpgradeCheckpoint",
  exportDiagnostics: "hcode:diagnostics:export",
  getRecoveryState: "hcode:recovery:state",
  restartRuntime: "hcode:runtime:restart",
  snapshot: "hcode:diagnostics:snapshot",
  verifyRuntime: "hcode:runtime:verifyIntegrity",
} as const;

const WINDOW_STATE_FILE = "window-state.json";
const RECOVERY_STATE_FILE = "recovery-state.json";
const UPGRADE_CHECKPOINT_FILE = "upgrade-checkpoint.json";
const CRASH_WINDOW_MS = 5 * 60_000;
const MAX_MAIN_CRASHES = 3;
const MAX_RENDERER_RECOVERIES = 3;

type RecoveryState = {
  mainCrashes: number[];
  rendererCrashes: Array<{ at: number; reason: string; exitCode: number }>;
  runtimeRestarts: Array<{ at: number; previousPid: number | null; nextPid: number | null }>;
  lastHealthyLaunchAt: number | null;
};

function recoveryDir() {
  const path = join(app.getPath("userData"), "recovery");
  mkdirSync(path, { recursive: true });
  return path;
}

function readJson<T>(path: string, fallback: T): T {
  try { return JSON.parse(readFileSync(path, "utf8")) as T; } catch { return fallback; }
}

function writeJsonAtomic(path: string, value: unknown) {
  mkdirSync(dirname(path), { recursive: true });
  const temporary = `${path}.tmp`;
  writeFileSync(temporary, `${JSON.stringify(value, null, 2)}\n`, "utf8");
  rmSync(path, { force: true });
  renameSync(temporary, path);
}

function recoveryStatePath() { return join(recoveryDir(), RECOVERY_STATE_FILE); }
function readRecoveryState(): RecoveryState {
  return readJson<RecoveryState>(recoveryStatePath(), { mainCrashes: [], rendererCrashes: [], runtimeRestarts: [], lastHealthyLaunchAt: null });
}
function writeRecoveryState(state: RecoveryState) { writeJsonAtomic(recoveryStatePath(), state); }

function recordMainCrash(error: unknown) {
  const now = Date.now();
  const state = readRecoveryState();
  state.mainCrashes = [...state.mainCrashes.filter((at) => now - at < CRASH_WINDOW_MS), now];
  writeRecoveryState(state);
  const message = error instanceof Error ? `${error.name}: ${error.message}\n${error.stack ?? ""}` : String(error);
  writeFileSync(join(recoveryDir(), `main-crash-${now}.log`), message, "utf8");
  if (state.mainCrashes.length <= MAX_MAIN_CRASHES) app.relaunch();
  app.exit(1);
}

function sendRuntimeEvent(payload: Record<string, unknown>) {
  for (const window of BrowserWindow.getAllWindows()) {
    if (!window.isDestroyed()) window.webContents.send("hcode:runtimeEvent", payload);
  }
}

function boundsAreVisible(bounds: Electron.Rectangle) {
  return screen.getAllDisplays().some((display) => {
    const area = display.workArea;
    return bounds.x < area.x + area.width && bounds.x + bounds.width > area.x && bounds.y < area.y + area.height && bounds.y + bounds.height > area.y;
  });
}

function attachWindowRecovery(window: BrowserWindow) {
  const statePath = join(recoveryDir(), WINDOW_STATE_FILE);
  const saved = readJson<Electron.Rectangle | null>(statePath, null);
  if (saved && boundsAreVisible(saved)) window.setBounds(saved);

  let saveTimer: NodeJS.Timeout | null = null;
  const saveBounds = () => {
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      if (!window.isDestroyed() && !window.isMinimized() && !window.isMaximized()) writeJsonAtomic(statePath, window.getBounds());
    }, 250);
  };
  window.on("move", saveBounds);
  window.on("resize", saveBounds);

  if (app.isPackaged) {
    window.webContents.on("devtools-opened", () => {
      if (!window.isDestroyed()) window.webContents.closeDevTools();
    });
  }

  window.webContents.on("render-process-gone", (_event, details) => {
    const now = Date.now();
    const state = readRecoveryState();
    const recent = state.rendererCrashes.filter((entry) => now - entry.at < CRASH_WINDOW_MS);
    recent.push({ at: now, reason: details.reason, exitCode: details.exitCode });
    state.rendererCrashes = [...state.rendererCrashes.filter((entry) => now - entry.at >= CRASH_WINDOW_MS), ...recent].slice(-50);
    writeRecoveryState(state);
    sendRuntimeEvent({ type: "renderer-crash", reason: details.reason, exitCode: details.exitCode, attemptsInWindow: recent.length, at: now });
    if (recent.length > MAX_RENDERER_RECOVERIES || window.isDestroyed()) {
      sendRuntimeEvent({ type: "renderer-recovery-halted", reason: "crash-window-limit", attemptsInWindow: recent.length, at: now });
      return;
    }
    const delay = Math.min(5000, 500 * 2 ** Math.max(0, recent.length - 1));
    setTimeout(() => { if (!window.isDestroyed()) window.webContents.reload(); }, delay);
  });
}

function normalizedPath(path: string) {
  const resolved = existsSync(path) ? realpathSync(path) : resolve(path);
  return process.platform === "win32" ? resolved.toLowerCase() : resolved;
}

function allowedPath(path: string) {
  if (!isAbsolute(path)) return false;
  const resolved = normalizedPath(path);
  const separator = process.platform === "win32" ? "\\" : "/";
  const roots = [process.resourcesPath, app.getAppPath(), app.getPath("userData")].map(normalizedPath);
  return roots.some((root) => resolved === root || resolved.startsWith(`${root}${separator}`));
}

function sha256(path: string) {
  const hash = createHash("sha256");
  hash.update(readFileSync(path));
  return hash.digest("hex");
}

function verifyRuntimeIntegrity(input: { runtimePath: string; manifestPath: string; platform: string; arch: string }) {
  if (!allowedPath(input.runtimePath) || !allowedPath(input.manifestPath)) throw new Error("Runtime 校验路径不在受信任桌面目录中");
  if (!existsSync(input.runtimePath)) return { valid: false, issues: [`Runtime 不存在：${input.runtimePath}`], sha256: null };
  if (!existsSync(input.manifestPath)) return { valid: false, issues: [`Manifest 不存在：${input.manifestPath}`], sha256: sha256(input.runtimePath) };
  const manifest = readJson<Record<string, unknown>>(input.manifestPath, {});
  const issues: string[] = [];
  if (manifest.schemaVersion !== 2) issues.push(`Manifest schema 必须为 2，实际为 ${String(manifest.schemaVersion)}`);
  if (manifest.platform !== input.platform) issues.push(`平台不匹配：manifest=${String(manifest.platform)} desktop=${input.platform}`);
  if (manifest.arch !== input.arch) issues.push(`架构不匹配：manifest=${String(manifest.arch)} desktop=${input.arch}`);
  const digest = sha256(input.runtimePath);
  const hashes = typeof manifest.hashes === "object" && manifest.hashes ? manifest.hashes as Record<string, unknown> : {};
  const binaryName = input.runtimePath.split(/[\\/]/).at(-1) ?? "";
  const expected = typeof hashes[binaryName] === "string" ? hashes[binaryName] as string : null;
  if (!expected) issues.push(`Manifest 缺少 ${binaryName} 的 SHA-256`);
  else if (expected.toLowerCase() !== digest.toLowerCase()) issues.push(`SHA-256 不匹配：expected=${expected} actual=${digest}`);
  return { valid: issues.length === 0, issues, sha256: digest, expectedSha256: expected };
}

function diagnosticSnapshot() {
  const memory = process.memoryUsage();
  const runtimeSupervisor = diagnosticRuntimeSupervisorSummary(getStrictRuntimeSupervisorState());
  return {
    schemaVersion: 2,
    generatedAt: new Date().toISOString(),
    privacy: "仅包含运行状态、版本、进程、窗口和恢复元数据；Runtime 路径与 Endpoint 已摘要化，不包含 prompt、文件内容、工作区路径或凭据。",
    app: { name: app.getName(), version: app.getVersion(), packaged: app.isPackaged, locale: app.getLocale() },
    platform: { platform: process.platform, arch: process.arch, versions: process.versions },
    process: { pid: process.pid, uptimeSeconds: process.uptime(), memory },
    windows: BrowserWindow.getAllWindows().map((window) => ({ id: window.id, visible: window.isVisible(), focused: window.isFocused(), maximized: window.isMaximized(), minimized: window.isMinimized(), destroyed: window.isDestroyed() })),
    recovery: readRecoveryState(),
    runtimeSupervisor,
  };
}

function registerIpc() {
  ipcMain.handle(CHANNEL.snapshot, () => diagnosticSnapshot());
  ipcMain.handle(CHANNEL.getRecoveryState, () => ({ ...readRecoveryState(), runtimeSupervisor: diagnosticRuntimeSupervisorSummary(getStrictRuntimeSupervisorState()) }));
  ipcMain.handle(CHANNEL.verifyRuntime, (_event, input) => verifyRuntimeIntegrity(input));
  ipcMain.handle(CHANNEL.restartRuntime, async () => {
    const before = getStrictRuntimeSupervisorState();
    const after = await restartStrictRuntime();
    const recovery = readRecoveryState();
    recovery.runtimeRestarts.push({ at: Date.now(), previousPid: before.pid, nextPid: after.pid });
    recovery.runtimeRestarts = recovery.runtimeRestarts.slice(-50);
    writeRecoveryState(recovery);
    sendRuntimeEvent({ type: "runtime-restarted", before: diagnosticRuntimeSupervisorSummary(before), after: diagnosticRuntimeSupervisorSummary(after), at: Date.now() });
    return { restarted: true, state: diagnosticRuntimeSupervisorSummary(after) };
  });
  ipcMain.handle(CHANNEL.checkpoint, (_event, metadata: Record<string, unknown> = {}) => {
    const path = join(recoveryDir(), UPGRADE_CHECKPOINT_FILE);
    writeJsonAtomic(path, { schemaVersion: 1, createdAt: new Date().toISOString(), appVersion: app.getVersion(), runtimeSupervisor: diagnosticRuntimeSupervisorSummary(getStrictRuntimeSupervisorState()), metadata });
    return { path };
  });
  ipcMain.handle(CHANNEL.exportDiagnostics, async () => {
    const consent = await dialog.showMessageBox({
      type: "question",
      title: "导出 HCode 诊断",
      message: "导出脱敏诊断元数据？",
      detail: "文件不包含 prompt、项目文件内容、工作区路径、Runtime 安装路径、Endpoint 主机或凭据。",
      buttons: ["取消", "导出"],
      defaultId: 1,
      cancelId: 0,
    });
    if (consent.response !== 1) return { exported: false, reason: "cancelled" };
    const target = await dialog.showSaveDialog({ defaultPath: `hcode-diagnostics-${Date.now()}.json`, filters: [{ name: "JSON", extensions: ["json"] }] });
    if (target.canceled || !target.filePath) return { exported: false, reason: "cancelled" };
    writeJsonAtomic(target.filePath, diagnosticSnapshot());
    return { exported: true, path: target.filePath };
  });
}

let installed = false;
export function installDesktopDiagnosticsAndRecovery() {
  if (installed) return;
  installed = true;
  process.once("uncaughtException", recordMainCrash);
  process.once("unhandledRejection", recordMainCrash);
  app.on("browser-window-created", (_event, window) => attachWindowRecovery(window));
  app.whenReady().then(() => {
    registerIpc();
    const state = readRecoveryState();
    state.lastHealthyLaunchAt = Date.now();
    state.mainCrashes = state.mainCrashes.filter((at) => Date.now() - at < CRASH_WINDOW_MS);
    state.rendererCrashes = state.rendererCrashes.filter((entry) => Date.now() - entry.at < CRASH_WINDOW_MS).slice(-50);
    writeRecoveryState(state);
    sendRuntimeEvent({ type: "desktop-recovery-ready", runtimeSupervisor: diagnosticRuntimeSupervisorSummary(getStrictRuntimeSupervisorState()), at: Date.now() });
  });
}
