import { contextBridge, ipcRenderer } from "electron";
const bridge = {
    getAppServerWsUrl: () => ipcRenderer.invoke("hcode:getAppServerWsUrl"),
    notify: (options) => ipcRenderer.invoke("hcode:notify", options),
    onDeepLink: (listener) => {
        const handler = (_event, links) => listener(links);
        ipcRenderer.on("hcode:deepLink", handler);
        return () => ipcRenderer.off("hcode:deepLink", handler);
    },
    onOpenFile: (listener) => {
        const handler = (_event, paths) => listener(paths);
        ipcRenderer.on("hcode:openFile", handler);
        return () => ipcRenderer.off("hcode:openFile", handler);
    },
    onMenuCommand: (listener) => {
        const handler = (_event, command) => listener(command);
        ipcRenderer.on("hcode:menuCommand", handler);
        return () => ipcRenderer.off("hcode:menuCommand", handler);
    },
    selectWorkspaceDirectory: () => ipcRenderer.invoke("hcode:selectWorkspaceDirectory"),
    windowControl: (action) => ipcRenderer.invoke("hcode:windowControl", action),
    getRuntimeInfo: () => ipcRenderer.invoke("hcode:getRuntimeInfo"),
};
contextBridge.exposeInMainWorld("hcodeDesktop", bridge);
