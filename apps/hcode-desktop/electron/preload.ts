import { contextBridge, ipcRenderer } from "electron";

export type HCodeDesktopBridge = {
  getAppServerWsUrl: () => Promise<string>;
  getRuntimeInfo: () => Promise<{
    appServerManaged: boolean;
    appServerWsUrl: string;
    platform: NodeJS.Platform;
  }>;
};

const bridge: HCodeDesktopBridge = {
  getAppServerWsUrl: () => ipcRenderer.invoke("hcode:getAppServerWsUrl") as Promise<string>,
  getRuntimeInfo: () => ipcRenderer.invoke("hcode:getRuntimeInfo") as Promise<{
    appServerManaged: boolean;
    appServerWsUrl: string;
    platform: NodeJS.Platform;
  }>,
};

contextBridge.exposeInMainWorld("hcodeDesktop", bridge);
