/// <reference types="vite/client" />

interface HCodeDesktopBridge {
  applyNativeAppearance: (request: { backgroundColor: string; themeSource: "system" | "light" | "dark" }) => Promise<{ backgroundColor: string; shouldUseDarkColors: boolean; themeSource: "system" | "light" | "dark" }>;
  automationList: () => Promise<import("./features/scheduled/automationTypes").DesktopAutomation[]>;
  automationRemove: (id: string) => Promise<{ removed: boolean }>;
  automationUpdateRun: (update: import("./features/scheduled/automationTypes").DesktopAutomationRunUpdate) => Promise<import("./features/scheduled/automationTypes").DesktopAutomation>;
  automationUpsert: (draft: import("./features/scheduled/automationTypes").DesktopAutomationDraft) => Promise<import("./features/scheduled/automationTypes").DesktopAutomation>;
  botGatewayPull: (request: import("./features/bots/botGatewayTypes").BotGatewayPullRequest) => Promise<import("./features/bots/botGatewayTypes").BotGatewayPullResponse>;
  botGatewayHealth: (baseUrl: string) => Promise<import("./features/bots/botGatewayTypes").BotGatewayHealthResponse>;
  botGatewayReply: (request: import("./features/bots/botGatewayTypes").BotGatewayReplyRequest) => Promise<{ accepted: boolean }>;
  botSessionList: () => Promise<import("./features/bots/botGatewayTypes").BotGatewaySession[]>;
  botSessionUpsert: (session: import("./features/bots/botGatewayTypes").BotGatewaySession) => Promise<import("./features/bots/botGatewayTypes").BotGatewaySession>;
  settingsRead: () => Promise<import("./features/settings/desktopSettings").DesktopUserSettings>;
  settingsWrite: (settings: import("./features/settings/desktopSettings").DesktopUserSettings) => Promise<import("./features/settings/desktopSettings").DesktopUserSettings>;
  updateCheck: (input: { channel?: string; manifestUrl?: string }) => Promise<import("./features/settings/desktopSettings").UpdateCheckResult>;
  updateDownload: (artifact: import("./features/settings/desktopSettings").UpdateArtifact) => Promise<{ downloaded: boolean; path: string; sha512: string }>;
  updateInstall: (path: string) => Promise<{ launched: boolean; path: string }>;
  onUpdateProgress: (listener: (progress: import("./features/update/useUpdater").UpdateProgress) => void) => () => void;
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
  onDesktopSettingsChanged: (listener: (settings: import("./features/settings/desktopSettings").DesktopUserSettings) => void) => () => void;
  selectWorkspaceDirectory: () => Promise<string | null>;
  selectComposerFiles: () => Promise<string[]>;
  openPath: (path: string) => Promise<{ error: string | null }>;
  openExternal: (url: string) => Promise<void>;
  showItemInFolder: (path: string) => Promise<void>;
  saveClipboardFile: (name: string, bytes: number[]) => Promise<string>;
  editCommand: (command: "copy" | "cut" | "paste" | "redo" | "selectAll" | "undo") => Promise<boolean>;
  quit: () => Promise<void>;
  windowControl: (action: "close" | "maximize" | "minimize") => Promise<{ handled: boolean; maximized: boolean }>;
  getRuntimeInfo: () => Promise<{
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
    platform: string;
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
  }>;
}

interface Window {
  hcodeDesktop?: HCodeDesktopBridge;
}
