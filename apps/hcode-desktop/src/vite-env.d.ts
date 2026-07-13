/// <reference types="vite/client" />

interface HCodeDesktopBridge {
  getAppServerWsUrl: () => Promise<string>;
  notify: (options: { body?: string; title?: string }) => Promise<{ shown: boolean; supported: boolean }>;
  onDeepLink: (listener: (links: string[]) => void) => () => void;
  onOpenFile: (listener: (paths: string[]) => void) => () => void;
  onMenuCommand: (listener: (command: string) => void) => () => void;
  selectWorkspaceDirectory: () => Promise<string | null>;
  selectComposerFiles: () => Promise<string[]>;
  editCommand: (command: "copy" | "cut" | "paste" | "redo" | "selectAll" | "undo") => Promise<boolean>;
  quit: () => Promise<void>;
  windowControl: (action: "close" | "maximize" | "minimize") => Promise<{
    handled: boolean;
    maximized: boolean;
  }>;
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
