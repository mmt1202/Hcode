import { contextBridge, ipcRenderer, type IpcRendererEvent } from "electron";

type HCodeDesktopPlatform = "aix" | "android" | "darwin" | "freebsd" | "haiku" | "linux" | "openbsd" | "sunos" | "win32" | "cygwin" | "netbsd";

export type HCodeDesktopBridge = {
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
      platform: string;
      profile: string;
    } | null;
    runtimeManifestPath: string;
    runtimePlatformDir: string;
    userDataPath: string;
  }>;
};

const bridge: HCodeDesktopBridge = {
  getAppServerWsUrl: () => ipcRenderer.invoke("hcode:getAppServerWsUrl") as Promise<string>,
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
  selectWorkspaceDirectory: () => ipcRenderer.invoke("hcode:selectWorkspaceDirectory") as Promise<string | null>,
  selectComposerFiles: () => ipcRenderer.invoke("hcode:selectComposerFiles") as Promise<string[]>,
  editCommand: (command) => ipcRenderer.invoke("hcode:editCommand", command) as Promise<boolean>,
  quit: () => ipcRenderer.invoke("hcode:quit") as Promise<void>,
  windowControl: (action) => ipcRenderer.invoke("hcode:windowControl", action) as Promise<{
    handled: boolean;
    maximized: boolean;
  }>,
  getRuntimeInfo: () => ipcRenderer.invoke("hcode:getRuntimeInfo") as Promise<{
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
      platform: string;
      profile: string;
    } | null;
    runtimeManifestPath: string;
    runtimePlatformDir: string;
    userDataPath: string;
  }>,
};

contextBridge.exposeInMainWorld("hcodeDesktop", bridge);
