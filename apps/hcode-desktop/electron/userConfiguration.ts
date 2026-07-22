import { app, BrowserWindow, dialog, ipcMain, session, shell } from "electron";
import { createHash, randomUUID } from "node:crypto";
import { createReadStream, createWriteStream, existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { basename, dirname, extname, join } from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";

export type DesktopUserSettings = {
  version: 1;
  general: {
    language: "zh-CN" | "en-US";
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
    density: "comfortable" | "compact";
    fontFamily: string;
    monoFontFamily: string;
    fontSize: number;
    zoom: number;
    showStatusBar: boolean;
    statusBarItems: string[];
  };
  keyboard: {
    bindings: Record<string, string>;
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

const defaultSettings: DesktopUserSettings = {
  version: 1,
  general: {
    language: "zh-CN",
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
    density: "comfortable",
    fontFamily: "Inter, system-ui, sans-serif",
    monoFontFamily: "JetBrains Mono, Consolas, monospace",
    fontSize: 14,
    zoom: 1,
    showStatusBar: true,
    statusBarItems: ["runtime", "provider", "workspace", "usage"],
  },
  keyboard: {
    bindings: {
      commandPalette: "Ctrl+Shift+P",
      openSettings: "Ctrl+,",
      newThread: "Ctrl+N",
      refreshRuntime: "Ctrl+R",
      viewTranscript: "Ctrl+1",
      viewFiles: "Ctrl+3",
      viewDocs: "Ctrl+4",
      viewInbox: "Ctrl+Shift+I",
    },
  },
  telemetry: {
    enabled: false,
    errorReports: false,
    performance: false,
    usage: false,
  },
  updates: {
    channel: "stable",
    manifestUrl: "",
    autoCheck: true,
    autoDownload: false,
  },
};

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

export function normalizeDesktopSettings(value: unknown): DesktopUserSettings {
  const root = isRecord(value) ? value : {};
  const general = isRecord(root.general) ? root.general : {};
  const appearance = isRecord(root.appearance) ? root.appearance : {};
  const keyboard = isRecord(root.keyboard) ? root.keyboard : {};
  const telemetry = isRecord(root.telemetry) ? root.telemetry : {};
  const updates = isRecord(root.updates) ? root.updates : {};
  const bindings = isRecord(keyboard.bindings)
    ? Object.fromEntries(Object.entries(keyboard.bindings)
        .filter(([, binding]) => typeof binding === "string")
        .map(([command, binding]) => [command.slice(0, 80), String(binding).trim().slice(0, 80)]))
    : defaultSettings.keyboard.bindings;

  return {
    version: 1,
    general: {
      language: enumValue(general.language, ["zh-CN", "en-US"] as const, defaultSettings.general.language),
      defaultWorkspace: stringValue(general.defaultWorkspace, "", 4096),
      defaultShell: stringValue(general.defaultShell, defaultSettings.general.defaultShell, 256),
      launchAtLogin: booleanValue(general.launchAtLogin, false),
      openLastWorkspace: booleanValue(general.openLastWorkspace, true),
      approvalPolicy: enumValue(general.approvalPolicy, ["untrusted", "on-request", "never"] as const, defaultSettings.general.approvalPolicy),
      sandboxMode: enumValue(general.sandboxMode, ["read-only", "workspace-write", "danger-full-access"] as const, defaultSettings.general.sandboxMode),
      webSearch: enumValue(general.webSearch, ["disabled", "cached", "indexed", "live"] as const, defaultSettings.general.webSearch),
    },
    appearance: {
      theme: enumValue(appearance.theme, ["system", "light", "dark"] as const, defaultSettings.appearance.theme),
      density: enumValue(appearance.density, ["comfortable", "compact"] as const, defaultSettings.appearance.density),
      fontFamily: stringValue(appearance.fontFamily, defaultSettings.appearance.fontFamily, 256),
      monoFontFamily: stringValue(appearance.monoFontFamily, defaultSettings.appearance.monoFontFamily, 256),
      fontSize: numberValue(appearance.fontSize, 14, 11, 22),
      zoom: numberValue(appearance.zoom, 1, 0.75, 1.5),
      showStatusBar: booleanValue(appearance.showStatusBar, true),
      statusBarItems: Array.isArray(appearance.statusBarItems)
        ? appearance.statusBarItems.filter((item): item is string => typeof item === "string").map((item) => item.slice(0, 40)).slice(0, 12)
        : defaultSettings.appearance.statusBarItems,
    },
    keyboard: { bindings: { ...defaultSettings.keyboard.bindings, ...bindings } },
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
  const artifact = pathValue && sha512
    ? {
        name: basename(new URL(pathValue, manifestUrl).pathname) || `HCode-${version}${process.platform === "win32" ? ".exe" : ""}`,
        url: new URL(pathValue, manifestUrl).toString(),
        sha512,
        size,
      }
    : null;
  return { latestVersion: version, releaseDate, releaseNotes, artifact };
}

async function checkForUpdates(input: { channel?: string; manifestUrl?: string }): Promise<UpdateCheckResult> {
  const settings = readDesktopSettings();
  const channel = enumValue(input.channel, ["stable", "beta", "canary"] as const, settings.updates.channel);
  const configured = stringValue(input.manifestUrl, settings.updates.manifestUrl, 4096);
  if (!configured) {
    return {
      status: "not-configured",
      currentVersion: app.getVersion(),
      latestVersion: null,
      channel,
      releaseDate: null,
      releaseNotes: null,
      manifestUrl: null,
      artifact: null,
    };
  }
  const manifestUrl = requireHttpsUrl(configured, "更新清单 URL");
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 20_000);
  try {
    const response = await fetch(manifestUrl, { cache: "no-store", signal: controller.signal });
    if (!response.ok) throw new Error(`更新清单返回 HTTP ${response.status}`);
    const parsed = parseUpdateManifest(await response.text(), manifestUrl);
    return {
      ...parsed,
      status: compareVersions(parsed.latestVersion ?? "0.0.0", app.getVersion()) > 0 ? "available" : "current",
      currentVersion: app.getVersion(),
      channel,
      manifestUrl: manifestUrl.toString(),
    };
  } finally {
    clearTimeout(timeout);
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
  const directory = join(app.getPath("downloads"), "HCode Updates");
  mkdirSync(directory, { recursive: true });
  const destination = join(directory, safeName);
  const temporary = `${destination}.${randomUUID()}.part`;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10 * 60_000);
  try {
    const response = await fetch(url, { cache: "no-store", signal: controller.signal });
    if (!response.ok || !response.body) throw new Error(`更新包下载失败：HTTP ${response.status}`);
    await pipeline(Readable.fromWeb(response.body as never), createWriteStream(temporary, { flags: "wx" }));
    const actualSha512 = await sha512File(temporary);
    if (actualSha512 !== artifact.sha512) throw new Error("更新包 SHA-512 校验失败");
    rmSync(destination, { force: true });
    renameSync(temporary, destination);
    downloadedUpdatePaths.add(destination);
    return { downloaded: true, path: destination, sha512: actualSha512 };
  } finally {
    clearTimeout(timeout);
    rmSync(temporary, { force: true });
  }
}

async function installUpdate(path: string) {
  if (!downloadedUpdatePaths.has(path) || !existsSync(path)) throw new Error("更新包不是本次会话下载并验证的文件");
  const error = await shell.openPath(path);
  if (error) throw new Error(error);
  return { launched: true, path };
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
  const defaultName = (input.filename || `hcode-export-${new Date().toISOString().slice(0, 10)}.json`)
    .replace(/[^a-zA-Z0-9._-]/g, "_");
  const options = {
    defaultPath: join(app.getPath("documents"), defaultName),
    filters: [{ name: "HCode JSON", extensions: ["json"] }],
    title: "导出 HCode 数据",
  };
  const result = parent
    ? await dialog.showSaveDialog(parent, options)
    : await dialog.showSaveDialog(options);
  if (result.canceled || !result.filePath) return { exported: false, reason: "cancelled" };
  const document = {
    formatVersion: 1,
    generatedAt: new Date().toISOString(),
    appVersion: app.getVersion(),
    data: redactExport(input.payload),
  };
  writeFileSync(result.filePath, `${JSON.stringify(document, null, 2)}\n`, "utf8");
  return { exported: true, path: result.filePath };
}

async function clearDesktopCache(input: { cache?: boolean; serviceWorkers?: boolean; storage?: boolean }) {
  const cache = input.cache !== false;
  if (cache) await session.defaultSession.clearCache();
  const storages: Array<"appcache" | "cookies" | "filesystem" | "indexdb" | "localstorage" | "serviceworkers" | "shadercache" | "websql"> = [];
  if (input.serviceWorkers) storages.push("serviceworkers");
  if (input.storage) storages.push("appcache", "filesystem", "indexdb", "localstorage", "websql");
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

  void app.whenReady().then(() => {
    const settings = readDesktopSettings();
    app.setLoginItemSettings({ openAtLogin: settings.general.launchAtLogin });
  });
}
