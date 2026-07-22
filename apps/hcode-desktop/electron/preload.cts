import { contextBridge, ipcRenderer, type IpcRendererEvent } from "electron";
import type { DesktopAutomation, DesktopAutomationDraft, DesktopAutomationRunUpdate } from "../src/features/scheduled/automationTypes.js";
import type {
  BotGatewayPullRequest,
  BotGatewayPullResponse,
  BotGatewayHealthResponse,
  BotGatewayReplyRequest,
  BotGatewaySession,
} from "../src/features/bots/botGatewayTypes.js";
import type { DesktopUserSettings, UpdateArtifact, UpdateCheckResult, UpdateProgress } from "./userConfiguration.js";

 type NativeAppearanceRequest = {
  backgroundColor: string;
  themeSource: "system" | "light" | "dark";
};

type HCodeDesktopPlatform = "aix" | "android" | "darwin" | "freebsd" | "haiku" | "linux" | "openbsd" | "sunos" | "win32" | "cygwin" | "netbsd";
type RuntimeInfo = {
  appId: string;
  appName: string;
  appVersion: string;
  appServerManaged: boolean;
  appServerOwnership: "unresolved" | "owned" | "external" | "unavailable";
  appServerWsUrl: string;
  appServerProcessId: number | null;
  documentsPath: string;
  exePath: string;
  expectedRuntimePath: string;
  homePath: string;
  hcodeSkillsRoot: string;
  isPackaged: boolean;
  logsPath: string;
  pendingDeepLinks: string[];
  pendingWorkspaceFiles: string[];
  platform: HCodeDesktopPlatform;
  processId: number;
  protocol: string;
  protocolRegistered: boolean;
  rendererMode: "development-url" | "packaged-file";
  runtimeCommand: string;
  runtimeCommandSource: "env" | "packaged" | "development" | "path";
  runtimeExists: boolean;
  runtimeManifest: {
    arch: string;
    binaries: string[];
    hashes?: Record<string, string>;
    platform: string;
    profile: string;
  } | null;
  runtimeManifestPath: string;
  runtimePlatformDir: string;
  userDataPath: string;
};

type SupervisorState = {
  phase?: "idle" | "starting" | "running" | "backoff" | "failed" | "stopped" | "external";
  wsUrl?: string | null;
  pid?: number | null;
  runtimePath?: string | null;
};

async function getMergedRuntimeInfo(): Promise<RuntimeInfo> {
  const [legacy, recovery] = await Promise.all([
    ipcRenderer.invoke("hcode:getRuntimeInfo") as Promise<RuntimeInfo>,
    ipcRenderer.invoke("hcode:recovery:state") as Promise<Record<string, unknown>>,
  ]);
  const supervisor = recovery.runtimeSupervisor && typeof recovery.runtimeSupervisor === "object"
    ? recovery.runtimeSupervisor as SupervisorState
    : null;
  if (!supervisor?.phase) return legacy;
  const external = supervisor.phase === "external";
  const owned = ["idle", "starting", "running", "backoff"].includes(supervisor.phase);
  return {
    ...legacy,
    appServerManaged: !external,
    appServerOwnership: external ? "external" : owned ? "owned" : "unavailable",
    appServerProcessId: typeof supervisor.pid === "number" ? supervisor.pid : null,
    appServerWsUrl: supervisor.wsUrl || legacy.appServerWsUrl,
    runtimeCommand: supervisor.runtimePath || legacy.runtimeCommand,
    runtimeExists: supervisor.runtimePath ? true : legacy.runtimeExists,
  };
}

export type HCodeDesktopBridge = {
  applyNativeAppearance: (request: NativeAppearanceRequest) => Promise<{ backgroundColor: string; shouldUseDarkColors: boolean; themeSource: NativeAppearanceRequest["themeSource"] }>;
  automationList: () => Promise<DesktopAutomation[]>;
  automationRemove: (id: string) => Promise<{ removed: boolean }>;
  automationUpdateRun: (update: DesktopAutomationRunUpdate) => Promise<DesktopAutomation>;
  automationUpsert: (draft: DesktopAutomationDraft) => Promise<DesktopAutomation>;
  botGatewayPull: (request: BotGatewayPullRequest) => Promise<BotGatewayPullResponse>;
  botGatewayHealth: (baseUrl: string) => Promise<BotGatewayHealthResponse>;
  botGatewayReply: (request: BotGatewayReplyRequest) => Promise<{ accepted: boolean }>;
  botSessionList: () => Promise<BotGatewaySession[]>;
  botSessionUpsert: (session: BotGatewaySession) => Promise<BotGatewaySession>;
  settingsRead: () => Promise<DesktopUserSettings>;
  settingsWrite: (settings: DesktopUserSettings) => Promise<DesktopUserSettings>;
  updateCheck: (input: { channel?: string; manifestUrl?: string }) => Promise<UpdateCheckResult>;
  updateDownload: (artifact: UpdateArtifact) => Promise<{ downloaded: boolean; path: string; sha512: string }>;
  updateInstall: (path: string) => Promise<{ launched: boolean; path: string }>;
  onUpdateProgress: (listener: (progress: UpdateProgress) => void) => () => void;
  exportDataBundle: (input: { filename?: string; payload: unknown }) => Promise<{ exported: boolean; path?: string; reason?: string }>;
  clearDesktopCache: (input: { cache?: boolean; serviceWorkers?: boolean; storage?: boolean }) => Promise<{ cleared: boolean; cache: boolean; storages: string[] }>;
  getAppServerWsUrl: () => Promise<string>;
  getDiagnosticSnapshot: () => Promise<Record<string, unknown>>;
  exportDiagnostics: () => Promise<{ exported: boolean; path?: string; reason?: string }>;
  getRecoveryState: () => Promise<Record<string, unknown>>;
  createUpgradeCheckpoint: (metadata?: Record<string, unknown>) => Promise<{ path: string }>;
  restartRuntime: () => Promise<{ restarted: boolean; state?: Record<string, unknown> }>;
  verifyRuntimeIntegrity: (input: { runtimePath: string; manifestPath: string; platform: string; arch: string }) => Promise<{ valid: boolean; issues: string[]; sha256: string | null; expectedSha256?: string | null }>;
  notify: (options: { body?: string; title?: string }) => Promise<{ shown: boolean; supported: boolean }>;
  onDeepLink: (listener: (links: string[]) => void) => () => void;
  onOpenFile: (listener: (paths: string[]) => void) => () => void;
  onMenuCommand: (listener: (command: string) => void) => () => void;
  onRuntimeEvent: (listener: (payload: Record<string, unknown>) => void) => () => void;
  onDesktopSettingsChanged: (listener: (settings: DesktopUserSettings) => void) => () => void;
  selectWorkspaceDirectory: () => Promise<string | null>;
  selectComposerFiles: () => Promise<string[]>;
  openPath: (path: string) => Promise<{ error: string | null }>;
  openExternal: (url: string) => Promise<void>;
  showItemInFolder: (path: string) => Promise<void>;
  saveClipboardFile: (name: string, bytes: number[]) => Promise<string>;
  editCommand: (command: "copy" | "cut" | "paste" | "redo" | "selectAll" | "undo") => Promise<boolean>;
  quit: () => Promise<void>;
  windowControl: (action: "close" | "maximize" | "minimize") => Promise<{ handled: boolean; maximized: boolean }>;
  getRuntimeInfo: () => Promise<RuntimeInfo>;
};

const bridge: HCodeDesktopBridge = {
  applyNativeAppearance: (request) => ipcRenderer.invoke("hcode:appearance:apply", request) as Promise<{ backgroundColor: string; shouldUseDarkColors: boolean; themeSource: NativeAppearanceRequest["themeSource"] }>,
  automationList: () => ipcRenderer.invoke("hcode:automationList") as Promise<DesktopAutomation[]>,
  automationRemove: (id) => ipcRenderer.invoke("hcode:automationRemove", id) as Promise<{ removed: boolean }>,
  automationUpdateRun: (update) => ipcRenderer.invoke("hcode:automationUpdateRun", update) as Promise<DesktopAutomation>,
  automationUpsert: (draft) => ipcRenderer.invoke("hcode:automationUpsert", draft) as Promise<DesktopAutomation>,
  botGatewayPull: (request) => ipcRenderer.invoke("hcode:botGatewayPull", request) as Promise<BotGatewayPullResponse>,
  botGatewayHealth: (baseUrl) => ipcRenderer.invoke("hcode:botGatewayHealth", baseUrl) as Promise<BotGatewayHealthResponse>,
  botGatewayReply: (request) => ipcRenderer.invoke("hcode:botGatewayReply", request) as Promise<{ accepted: boolean }>,
  botSessionList: () => ipcRenderer.invoke("hcode:botSessionList") as Promise<BotGatewaySession[]>,
  botSessionUpsert: (botSession) => ipcRenderer.invoke("hcode:botSessionUpsert", botSession) as Promise<BotGatewaySession>,
  settingsRead: () => ipcRenderer.invoke("hcode:settings:read") as Promise<DesktopUserSettings>,
  settingsWrite: (settings) => ipcRenderer.invoke("hcode:settings:write", settings) as Promise<DesktopUserSettings>,
  updateCheck: (input) => ipcRenderer.invoke("hcode:update:check", input) as Promise<UpdateCheckResult>,
  updateDownload: (artifact) => ipcRenderer.invoke("hcode:update:download", artifact) as Promise<{ downloaded: boolean; path: string; sha512: string }>,
  updateInstall: (path) => ipcRenderer.invoke("hcode:update:install", path) as Promise<{ launched: boolean; path: string }>,
  onUpdateProgress: (listener) => {
    const handler = (_event: IpcRendererEvent, progress: UpdateProgress) => listener(progress);
    ipcRenderer.on("hcode:update:progress", handler);
    return () => ipcRenderer.off("hcode:update:progress", handler);
  },
  exportDataBundle: (input) => ipcRenderer.invoke("hcode:data:export", input) as Promise<{ exported: boolean; path?: string; reason?: string }>,
  clearDesktopCache: (input) => ipcRenderer.invoke("hcode:data:clearCache", input) as Promise<{ cleared: boolean; cache: boolean; storages: string[] }>,
  getAppServerWsUrl: () => ipcRenderer.invoke("hcode:getAppServerWsUrl") as Promise<string>,
  getDiagnosticSnapshot: () => ipcRenderer.invoke("hcode:diagnostics:snapshot") as Promise<Record<string, unknown>>,
  exportDiagnostics: () => ipcRenderer.invoke("hcode:diagnostics:export") as Promise<{ exported: boolean; path?: string; reason?: string }>,
  getRecoveryState: () => ipcRenderer.invoke("hcode:recovery:state") as Promise<Record<string, unknown>>,
  createUpgradeCheckpoint: (metadata) => ipcRenderer.invoke("hcode:recovery:createUpgradeCheckpoint", metadata ?? {}) as Promise<{ path: string }>,
  restartRuntime: () => ipcRenderer.invoke("hcode:runtime:restart") as Promise<{ restarted: boolean; state?: Record<string, unknown> }>,
  verifyRuntimeIntegrity: (input) => ipcRenderer.invoke("hcode:runtime:verifyIntegrity", input) as Promise<{ valid: boolean; issues: string[]; sha256: string | null; expectedSha256?: string | null }>,
  notify: (options) => ipcRenderer.invoke("hcode:notify", options) as Promise<{ shown: boolean; supported: boolean }>,
  onDeepLink: (listener) => {
    const handler = (_event: IpcRendererEvent, links: string[]) => listener(links);
    ipcRenderer.on("hcode:deepLink", handler);
    return () => ipcRenderer.off("hcode:deepLink", handler);
  },
  onOpenFile: (listener) => {
    const handler = (_event: IpcRendererEvent, paths: string[]) => listener(paths);
    ipcRenderer.on("hcode:openFile", handler);
    return () => ipcRenderer.off("hcode:openFile", handler);
  },
  onMenuCommand: (listener) => {
    const handler = (_event: IpcRendererEvent, command: string) => listener(command);
    ipcRenderer.on("hcode:menuCommand", handler);
    return () => ipcRenderer.off("hcode:menuCommand", handler);
  },
  onRuntimeEvent: (listener) => {
    const handler = (_event: IpcRendererEvent, payload: Record<string, unknown>) => listener(payload);
    ipcRenderer.on("hcode:runtimeEvent", handler);
    return () => ipcRenderer.off("hcode:runtimeEvent", handler);
  },
  onDesktopSettingsChanged: (listener) => {
    const handler = (_event: IpcRendererEvent, settings: DesktopUserSettings) => listener(settings);
    ipcRenderer.on("hcode:desktopSettingsChanged", handler);
    return () => ipcRenderer.off("hcode:desktopSettingsChanged", handler);
  },
  selectWorkspaceDirectory: () => ipcRenderer.invoke("hcode:selectWorkspaceDirectory") as Promise<string | null>,
  selectComposerFiles: () => ipcRenderer.invoke("hcode:selectComposerFiles") as Promise<string[]>,
  openPath: (path) => ipcRenderer.invoke("hcode:openPath", path) as Promise<{ error: string | null }>,
  openExternal: (url) => ipcRenderer.invoke("hcode:openExternal", url) as Promise<void>,
  showItemInFolder: (path) => ipcRenderer.invoke("hcode:showItemInFolder", path) as Promise<void>,
  saveClipboardFile: (name, bytes) => ipcRenderer.invoke("hcode:saveClipboardFile", name, bytes) as Promise<string>,
  editCommand: (command) => ipcRenderer.invoke("hcode:editCommand", command) as Promise<boolean>,
  quit: () => ipcRenderer.invoke("hcode:quit") as Promise<void>,
  windowControl: (action) => ipcRenderer.invoke("hcode:windowControl", action) as Promise<{ handled: boolean; maximized: boolean }>,
  getRuntimeInfo: getMergedRuntimeInfo,
};

contextBridge.exposeInMainWorld("hcodeDesktop", bridge);
