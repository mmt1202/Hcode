import { app, BrowserWindow, dialog, ipcMain, session, shell } from "electron";
import { createHash, randomUUID } from "node:crypto";
import { createReadStream, createWriteStream, existsSync, mkdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs";
import { basename, dirname, extname, join } from "node:path";
import { Readable, Transform } from "node:stream";
import { pipeline } from "node:stream/promises";

export type ShortcutCombo = {
  key: string;
  ctrl?: boolean;
  meta?: boolean;
  alt?: boolean;
  shift?: boolean;
};

export type DesktopUserSettings = {
  version: 2;
  general: {
    language: "system" | "zh-CN" | "zh-TW" | "en-US";
    defaultWorkspace: string;
    defaultShell: string;
    launchAtLogin: boolean;
    openLastWorkspace: boolean;
    approvalPolicy: "untrusted" | "on-request" | "never";
    sandboxMode: "read-only" | "workspace-write" | "danger-full-access";
    webSearch: "disabled" | "cached" | "indexed" | "live";
  };
  appearance: {
    theme: "system" | "light" | "dark";
    themeStyle: "graphite" | "aurora" | "slate" | "carbon" | "amber";
    density: "comfortable" | "compact";
    fontFamily: string;
    monoFontFamily: string;
    fontSize: number;
    zoom: number;
    conversationWidth: "compact" | "comfortable" | "wide";
    showStatusBar: boolean;
    statusBarItems: string[];
  };
  keyboard: {
    bindings: Record<string, ShortcutCombo>;
  };
  telemetry: {
    enabled: boolean;
    errorReports: boolean;
    performance: boolean;
    usage: boolean;
  };
  updates: {
    channel: "stable" | "beta" | "canary";
    manifestUrl: string;
    autoCheck: boolean;
    autoDownload: boolean;
  };
};

export type UpdateArtifact = {
  name: string;
  url: string;
  sha512: string;
  size: number | null;
};

export type UpdateCheckResult = {
  status: "available" | "current" | "not-configured";
  currentVersion: string;
  latestVersion: string | null;
  channel: DesktopUserSettings["updates"]["channel"];
  releaseDate: string | null;
  releaseNotes: string | null;
  manifestUrl: string | null;
  artifact: UpdateArtifact | null;
};

export type UpdateProgress = {
  phase: "downloading" | "verifying" | "downloaded" | "installing" | "done" | "error";
  received?: number;
  total?: number;
  path?: string;
  error?: string;
};

const defaultSettings: DesktopUserSettings = {
  version: 2,
  general: {
    language: "system",
    defaultWorkspace: "",
    defaultShell: process.platform === "win32" ? "powershell" : "bash",
    launchAtLogin: false,
    openLastWorkspace: true,
    approvalPolicy: "on-request",
    sandboxMode: "workspace-write",
    webSearch: "live",
  },
  appearance: {
    theme: "system",
    themeStyle: "graphite",
    density: "comfortable",
    fontFamily: "Aptos, Segoe UI Variable, Microsoft YaHei UI, sans-serif",
    monoFontFamily: "Cascadia Code, SFMono-Regular, Consolas, monospace",
    fontSize: 14,
    zoom: 1,
    conversationWidth: "comfortable",
    showStatusBar: true,
    statusBarItems: ["runtime", "provider", "workspace", "usage"],
  },
  keyboard: { bindings: {} },
  telemetry: { enabled: false, errorReports: false, performance: false, usage: false },
  updates: { channel: "stable", manifestUrl: "", autoCheck: true, autoDownload: false },
};

const legacyShortcutActions: Record<string, string> = {
  commandPalette: "commandPalette.open",
  openSettings: "settings.open",
  newThread: "app.newThread",
  refreshRuntime: "runtime.refresh",
  viewTranscript: "view.transcript",
  viewFiles: "view.files",
  viewDocs: "view.docs",
  viewInbox: "view.inbox",
};

const allowedStatusBarItems = new Set(["runtime", "provider", "workspace", "usage", "git", "approvals"]);
const allowedShortcutActions = new Set([
  "app.newThread",
  "commandPalette.open",
  "settings.open",
  "runtime.refresh",
  "workspace.open",
  "sidebar.toggle",
  "inspector.toggle",
  "navigation.back",
  "navigation.forward",
  "composer.focus",
  "view.transcript",
  "view.search",
  "view.files",
  "view.docs",
  "view.inbox",
]);
const MAX_UPDATE_BYTES = 2 * 1024 * 1024 * 1024;

let installed = false;
const downloadedUpdatePaths = new Set<string>();

function settingsPath() {
  return join(app.getPath("userData"), "desktop-settings.json");
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function stringValue(value: unknown, fallback: string, limit = 1024) {
  return typeof value === "string" ? value.trim().slice(0, limit) : fallback;
}

function booleanValue(value: unknown, fallback: boolean) {
  return typeof value === "boolean" ? value : fallback;
}

function numberValue(value: unknown, fallback: number, min: number, max: number) {
  return typeof value === "number" && Number.isFinite(value)
    ? Math.min(max, Math.max(min, value))
    : fallback;
}

function enumValue<T extends string>(value: unknown, values: readonly T[], fallback: T): T {
  return typeof value === "string" && values.includes(value as T) ? value as T : fallback;
}

function normalizeShortcutKey(value: unknown) {
  if (typeof value !== "string") return "";
  const trimmed = value.trim();
  if (trimmed === " ") return "Space";
  if (trimmed.toLowerCase() === "space") return "Space";
  if (trimmed.toLowerCase() === "esc") return "Escape";
  if (trimmed.toLowerCase() === "comma") return ",";
  return trimmed.length === 1 ? trimmed.toLowerCase() : trimmed;
}

function parseShortcutString(value: string): ShortcutCombo | null {
  const combo: ShortcutCombo = { key: "" };
  for (const part of value.split("+").map((entry) => entry.trim()).filter(Boolean)) {
    const lower = part.toLowerCase();
    if (lower === "ctrl" || lower === "control") combo.ctrl = true;
    else if (lower === "meta" || lower === "cmd" || lower === "command") combo.meta = true;
    else if (lower === "alt" || lower === "option") combo.alt = true;
    else if (lower === "shift") combo.shift = true;
    else combo.key = normalizeShortcutKey(part);
  }
  return combo.key ? combo : null;
}

function normalizeShortcutCombo(value: unknown): ShortcutCombo | null {
  if (typeof value === "string") return parseShortcutString(value);
  if (!isRecord(value)) return null;
  const key = normalizeShortcutKey(value.key);
  if (!key) return null;
  return {
    key,
    ctrl: Boolean(value.ctrl),
    meta: Boolean(value.meta),
    alt: Boolean(value.alt),
    shift: Boolean(value.shift),
  };
}

function normalizeShortcutBindings(value: unknown): Record<string, ShortcutCombo> {
  if (!isRecord(value)) return {};
  const output: Record<string, ShortcutCombo> = {};
  for (const [rawAction, rawCombo] of Object.entries(value)) {
    const action = legacyShortcutActions[rawAction] ?? rawAction;
    if (!allowedShortcutActions.has(action)) continue;
    const combo = normalizeShortcutCombo(rawCombo);
    if (combo) output[action] = combo;
  }
  return output;
}

export function normalizeDesktopSettings(value: unknown): DesktopUserSettings {
  const root = isRecord(value) ? value : {};
  const general = isRecord(root.general) ? root.general : {};
  const appearance = isRecord(root.appearance) ? root.appearance : {};
  const keyboard = isRecord(root.keyboard) ? root.keyboard : {};
  const telemetry = isRecord(root.telemetry) ? root.telemetry : {};
  const updates = isRecord(root.updates) ? root.updates : {};
  const statusBarItems = Array.isArray(appearance.statusBarItems)
    ? [...new Set(appearance.statusBarItems.filter((item): item is string => typeof item === "string" && allowedStatusBarItems.has(item)))].slice(0, 12)
    : defaultSettings.appearance.statusBarItems;

  return {
    version: 2,
    general: {
      language: enumValue(general.language, ["system", "zh-CN", "zh-TW", "en-US"] as const, general.language === "zh-CN" || general.language === "en-US" ? general.language : "system"),
      defaultWorkspace: stringValue(general.defaultWorkspace, "", 4096),
      defaultShell: stringValue(general.defaultShell, defaultSettings.general.defaultShell, 256),
      launchAtLogin: booleanValue(general.launchAtLogin, false),
      openLastWorkspace: booleanValue(general.openLastWorkspace, true),
      approvalPolicy: enumValue(general.approvalPolicy, ["untrusted", "on-request", "never"] as const, "on-request"),
      sandboxMode: enumValue(general.sandboxMode, ["read-only", "workspace-write", "danger-full-access"] as const, "workspace-write"),
      webSearch: enumValue(general.webSearch, ["disabled", "cached", "indexed", "live"] as const, "live"),
    },
    appearance: {
      theme: enumValue(appearance.theme, ["system", "light", "dark"] as const, "system"),
      themeStyle: enumValue(appearance.themeStyle, ["graphite", "aurora", "slate", "carbon", "amber"] as const, "graphite"),
      density: enumValue(appearance.density, ["comfortable", "compact"] as const, "comfortable"),
      fontFamily: stringValue(appearance.fontFamily, defaultSettings.appearance.fontFamily, 256),
      monoFontFamily: stringValue(appearance.monoFontFamily, defaultSettings.appearance.monoFontFamily, 256),
      fontSize: Math.round(numberValue(appearance.fontSize, 14, 11, 22)),
      zoom: Math.round(numberValue(appearance.zoom, 1, 0.75, 1.5) / 0.05) * 0.05,
      conversationWidth: enumValue(appearance.conversationWidth, ["compact", "comfortable", "wide"] as const, "comfortable"),
      showStatusBar: booleanValue(appearance.showStatusBar, true),
      statusBarItems: statusBarItems.length ? statusBarItems : [...defaultSettings.appearance.statusBarItems],
    },
    keyboard: { bindings: normalizeShortcutBindings(keyboard.bindings) },
    telemetry: {
      enabled: booleanValue(telemetry.enabled, false),
      errorReports: booleanValue(telemetry.errorReports, false),
      performance: booleanValue(telemetry.performance, false),
      usage: booleanValue(telemetry.usage, false),
    },
    updates: {
      channel: enumValue(updates.channel, ["stable", "beta", "canary"] as const, "stable"),
      manifestUrl: stringValue(updates.manifestUrl, "", 4096),
      autoCheck: booleanValue(updates.autoCheck, true),
      autoDownload: booleanValue(updates.autoDownload, false),
    },
  };
}

export function readDesktopSettings(): DesktopUserSettings {
  const path = settingsPath();
  if (!existsSync(path)) return structuredClone(defaultSettings);
  try {
    return normalizeDesktopSettings(JSON.parse(readFileSync(path, "utf8")));
  } catch (error) {
    console.error(`[hcode-desktop] failed to read desktop settings: ${error instanceof Error ? error.message : String(error)}`);
    return structuredClone(defaultSettings);
  }
}

function writeDesktopSettings(value: unknown) {
  const settings = normalizeDesktopSettings(value);
  const path = settingsPath();
  const temporary = `${path}.${randomUUID()}.tmp`;
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(temporary, `${JSON.stringify(settings, null, 2)}\n`, "utf8");
  rmSync(path, { force: true });
  renameSync(temporary, path);
  app.setLoginItemSettings({ openAtLogin: settings.general.launchAtLogin });
  for (const window of BrowserWindow.getAllWindows()) {
    if (!window.webContents.isDestroyed()) window.webContents.send("hcode:desktopSettingsChanged", settings);
  }
  return settings;
}

function parseVersion(value: string) {
  const [core, prerelease = ""] = value.trim().replace(/^v/i, "").split("-", 2);
  const parts = core.split(".").map((part) => Number.parseInt(part, 10) || 0);
  return { parts: [parts[0] ?? 0, parts[1] ?? 0, parts[2] ?? 0], prerelease };
}

function compareVersions(left: string, right: string) {
  const a = parseVersion(left);
  const b = parseVersion(right);
  for (let index = 0; index < 3; index += 1) {
    if (a.parts[index] !== b.parts[index]) return a.parts[index] - b.parts[index];
  }
  if (a.prerelease === b.prerelease) return 0;
  if (!a.prerelease) return 1;
  if (!b.prerelease) return -1;
  return a.prerelease.localeCompare(b.prerelease, undefined, { numeric: true });
}

function requireHttpsUrl(raw: string, label: string) {
  const url = new URL(raw.trim());
  if (url.protocol !== "https:") throw new Error(`${label} 必须使用 HTTPS`);
  return url;
}

function yamlValue(raw: string, key: string) {
  const match = raw.match(new RegExp(`^${key}:\\s*['\"]?([^'\"\\r\\n]+)['\"]?\\s*$`, "m"));
  return match?.[1]?.trim() ?? null;
}

function parseUpdateManifest(raw: string, manifestUrl: URL): Omit<UpdateCheckResult, "status" | "currentVersion" | "channel" | "manifestUrl"> {
  let value: Record<string, unknown> | null = null;
  try {
    const parsed = JSON.parse(raw) as unknown;
    value = isRecord(parsed) ? parsed : null;
  } catch {
    value = null;
  }
  const version = value ? stringValue(value.version, "") : yamlValue(raw, "version") ?? "";
  if (!version) throw new Error("更新清单缺少 version");
  const releaseDate = value ? stringValue(value.releaseDate, "") || null : yamlValue(raw, "releaseDate");
  const releaseNotes = value ? stringValue(value.releaseNotes, "", 20_000) || null : yamlValue(raw, "releaseNotes");
  const files = value && Array.isArray(value.files) ? value.files : null;
  const firstFile = files?.find(isRecord) ?? null;
  const pathValue = firstFile ? stringValue(firstFile.url, "") : yamlValue(raw, "path") ?? yamlValue(raw, "url") ?? "";
  const sha512 = firstFile ? stringValue(firstFile.sha512, "", 256) : yamlValue(raw, "sha512") ?? "";
  const sizeRaw = firstFile?.size ?? (yamlValue(raw, "size") ? Number(yamlValue(raw, "size")) : null);
  const size = typeof sizeRaw === "number" && Number.isFinite(sizeRaw) && sizeRaw > 0 ? sizeRaw : null;
  const artifactUrl = pathValue ? requireHttpsUrl(new URL(pathValue, manifestUrl).toString(), "更新包 URL") : null;
  const artifact = artifactUrl && sha512
    ? { name: basename(artifactUrl.pathname) || `HCode-${version}${process.platform === "win32" ? ".exe" : ""}`, url: artifactUrl.toString(), sha512, size }
    : null;
  return { latestVersion: version, releaseDate, releaseNotes, artifact };
}

async function checkForUpdates(input: { channel?: string; manifestUrl?: string }): Promise<UpdateCheckResult> {
  const settings = readDesktopSettings();
  const channel = enumValue(input.channel, ["stable", "beta", "canary"] as const, settings.updates.channel);
  const configured = stringValue(input.manifestUrl, settings.updates.manifestUrl, 4096);
  if (!configured) return { status: "not-configured", currentVersion: app.getVersion(), latestVersion: null, channel, releaseDate: null, releaseNotes: null, manifestUrl: null, artifact: null };
  const manifestUrl = requireHttpsUrl(configured, "更新清单 URL");
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 20_000);
  try {
    const response = await fetch(manifestUrl, { headers: { "cache-control": "no-store" }, signal: controller.signal });
    requireHttpsUrl(response.url || manifestUrl.toString(), "更新清单最终 URL");
    if (!response.ok) throw new Error(`更新清单返回 HTTP ${response.status}`);
    const parsed = parseUpdateManifest(await response.text(), manifestUrl);
    return { ...parsed, status: compareVersions(parsed.latestVersion ?? "0.0.0", app.getVersion()) > 0 ? "available" : "current", currentVersion: app.getVersion(), channel, manifestUrl: manifestUrl.toString() };
  } finally {
    clearTimeout(timeout);
  }
}

function broadcastUpdateProgress(progress: UpdateProgress) {
  for (const window of BrowserWindow.getAllWindows()) {
    if (!window.webContents.isDestroyed()) window.webContents.send("hcode:update:progress", progress);
  }
}

async function sha512File(path: string) {
  const hash = createHash("sha512");
  await new Promise<void>((resolve, reject) => {
    const stream = createReadStream(path);
    stream.on("data", (chunk) => hash.update(chunk));
    stream.on("error", reject);
    stream.on("end", resolve);
  });
  return hash.digest("base64");
}

async function downloadUpdate(artifact: UpdateArtifact) {
  const url = requireHttpsUrl(artifact.url, "更新包 URL");
  const safeName = (artifact.name || basename(url.pathname)).replace(/[^a-zA-Z0-9._-]/g, "_");
  if (!safeName || !extname(safeName)) throw new Error("更新包文件名无效");
  if (artifact.size && artifact.size > MAX_UPDATE_BYTES) throw new Error("更新包超过允许的最大体积");
  const directory = join(app.getPath("downloads"), "HCode Updates");
  mkdirSync(directory, { recursive: true });
  const destination = join(directory, safeName);
  const temporary = `${destination}.${randomUUID()}.part`;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10 * 60_000);
  try {
    const response = await fetch(url, { headers: { "cache-control": "no-store" }, signal: controller.signal });
    requireHttpsUrl(response.url || url.toString(), "更新包最终 URL");
    if (!response.ok || !response.body) throw new Error(`更新包下载失败：HTTP ${response.status}`);
    const headerSize = Number(response.headers.get("content-length") || 0);
    const total = artifact.size ?? (Number.isFinite(headerSize) && headerSize > 0 ? headerSize : 0);
    if (total > MAX_UPDATE_BYTES) throw new Error("更新包超过允许的最大体积");
    let received = 0;
    const tracker = new Transform({
      transform(chunk, _encoding, callback) {
        received += Buffer.byteLength(chunk);
        if (received > MAX_UPDATE_BYTES) return callback(new Error("更新包超过允许的最大体积"));
        broadcastUpdateProgress({ phase: "downloading", received, total });
        callback(null, chunk);
      },
    });
    broadcastUpdateProgress({ phase: "downloading", received: 0, total });
    await pipeline(Readable.fromWeb(response.body as never), tracker, createWriteStream(temporary, { flags: "wx" }));
    const actualSize = statSync(temporary).size;
    if (artifact.size && actualSize !== artifact.size) throw new Error(`更新包大小不匹配：期望 ${artifact.size}，实际 ${actualSize}`);
    broadcastUpdateProgress({ phase: "verifying", received: actualSize, total: total || actualSize });
    const actualSha512 = await sha512File(temporary);
    if (actualSha512 !== artifact.sha512) throw new Error("更新包 SHA-512 校验失败");
    rmSync(destination, { force: true });
    renameSync(temporary, destination);
    downloadedUpdatePaths.add(destination);
    broadcastUpdateProgress({ phase: "downloaded", path: destination, received: actualSize, total: total || actualSize });
    return { downloaded: true, path: destination, sha512: actualSha512 };
  } catch (error) {
    broadcastUpdateProgress({ phase: "error", error: error instanceof Error ? error.message : String(error) });
    throw error;
  } finally {
    clearTimeout(timeout);
    rmSync(temporary, { force: true });
  }
}

async function installUpdate(path: string) {
  if (!downloadedUpdatePaths.has(path) || !existsSync(path)) throw new Error("更新包不是本次会话下载并验证的文件");
  broadcastUpdateProgress({ phase: "installing", path });
  try {
    const error = await shell.openPath(path);
    if (error) throw new Error(error);
    broadcastUpdateProgress({ phase: "done", path });
    return { launched: true, path };
  } catch (cause) {
    broadcastUpdateProgress({ phase: "error", path, error: cause instanceof Error ? cause.message : String(cause) });
    throw cause;
  }
}

function redactText(value: string) {
  return value
    .replace(/(authorization\s*:\s*bearer\s+)[^\s"']+/gi, "$1[REDACTED]")
    .replace(/\b(sk-|ghp_|github_pat_)[a-z0-9_-]{8,}\b/gi, "[REDACTED]")
    .replace(/\b(password|passwd|secret|token|api[_-]?key)\s*[=:]\s*([^\s,;]+)/gi, "$1=[REDACTED]");
}

function redactExport(value: unknown, key = ""): unknown {
  if (/password|passwd|secretvalue|tokenvalue|api[_-]?key/i.test(key)) return "[REDACTED]";
  if (typeof value === "string") return redactText(value);
  if (Array.isArray(value)) return value.map((item) => redactExport(item));
  if (isRecord(value)) return Object.fromEntries(Object.entries(value).map(([entryKey, entryValue]) => [entryKey, redactExport(entryValue, entryKey)]));
  return value;
}

async function exportDataBundle(input: { filename?: string; payload: unknown }) {
  const parent = BrowserWindow.getFocusedWindow() ?? BrowserWindow.getAllWindows()[0] ?? null;
  const defaultName = (input.filename || `hcode-export-${new Date().toISOString().slice(0, 10)}.json`).replace(/[^a-zA-Z0-9._-]/g, "_");
  const options = { defaultPath: join(app.getPath("documents"), defaultName), filters: [{ name: "HCode JSON", extensions: ["json"] }], title: "导出 HCode 数据" };
  const result = parent ? await dialog.showSaveDialog(parent, options) : await dialog.showSaveDialog(options);
  if (result.canceled || !result.filePath) return { exported: false, reason: "cancelled" };
  const document = { formatVersion: 1, generatedAt: new Date().toISOString(), appVersion: app.getVersion(), data: redactExport(input.payload) };
  writeFileSync(result.filePath, `${JSON.stringify(document, null, 2)}\n`, "utf8");
  return { exported: true, path: result.filePath };
}

async function clearDesktopCache(input: { cache?: boolean; serviceWorkers?: boolean; storage?: boolean }) {
  const cache = input.cache !== false;
  if (cache) await session.defaultSession.clearCache();
  const storages: Array<"cookies" | "filesystem" | "indexdb" | "localstorage" | "serviceworkers" | "shadercache" | "cachestorage"> = [];
  if (input.serviceWorkers) storages.push("serviceworkers", "cachestorage");
  if (input.storage) storages.push("filesystem", "indexdb", "localstorage");
  if (storages.length) await session.defaultSession.clearStorageData({ storages });
  return { cleared: true, cache, storages };
}

export function installUserConfigurationIpc() {
  if (installed) return;
  installed = true;
  ipcMain.handle("hcode:settings:read", () => readDesktopSettings());
  ipcMain.handle("hcode:settings:write", (_event, value: unknown) => writeDesktopSettings(value));
  ipcMain.handle("hcode:update:check", (_event, input: { channel?: string; manifestUrl?: string }) => checkForUpdates(input ?? {}));
  ipcMain.handle("hcode:update:download", (_event, artifact: UpdateArtifact) => downloadUpdate(artifact));
  ipcMain.handle("hcode:update:install", (_event, path: string) => installUpdate(path));
  ipcMain.handle("hcode:data:export", (_event, input: { filename?: string; payload: unknown }) => exportDataBundle(input));
  ipcMain.handle("hcode:data:clearCache", (_event, input: { cache?: boolean; serviceWorkers?: boolean; storage?: boolean }) => clearDesktopCache(input ?? {}));
  void app.whenReady().then(() => app.setLoginItemSettings({ openAtLogin: readDesktopSettings().general.launchAtLogin }));
}
