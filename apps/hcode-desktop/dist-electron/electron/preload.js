import { contextBridge, ipcRenderer } from "electron";
const bridge = {
    getAppServerWsUrl: () => ipcRenderer.invoke("hcode:getAppServerWsUrl"),
    getRuntimeInfo: () => ipcRenderer.invoke("hcode:getRuntimeInfo"),
};
contextBridge.exposeInMainWorld("hcodeDesktop", bridge);
