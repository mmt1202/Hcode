"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const electron_1 = require("electron");
const bridge = {
    getAppServerWsUrl: () => electron_1.ipcRenderer.invoke("hcode:getAppServerWsUrl"),
    notify: (options) => electron_1.ipcRenderer.invoke("hcode:notify", options),
    onDeepLink: (listener) => {
        const handler = (_event, links) => listener(links);
        electron_1.ipcRenderer.on("hcode:deepLink", handler);
        return () => electron_1.ipcRenderer.off("hcode:deepLink", handler);
    },
    onOpenFile: (listener) => {
        const handler = (_event, paths) => listener(paths);
        electron_1.ipcRenderer.on("hcode:openFile", handler);
        return () => electron_1.ipcRenderer.off("hcode:openFile", handler);
    },
    onMenuCommand: (listener) => {
        const handler = (_event, command) => listener(command);
        electron_1.ipcRenderer.on("hcode:menuCommand", handler);
        return () => electron_1.ipcRenderer.off("hcode:menuCommand", handler);
    },
    selectWorkspaceDirectory: () => electron_1.ipcRenderer.invoke("hcode:selectWorkspaceDirectory"),
    selectComposerFiles: () => electron_1.ipcRenderer.invoke("hcode:selectComposerFiles"),
    editCommand: (command) => electron_1.ipcRenderer.invoke("hcode:editCommand", command),
    quit: () => electron_1.ipcRenderer.invoke("hcode:quit"),
    windowControl: (action) => electron_1.ipcRenderer.invoke("hcode:windowControl", action),
    getRuntimeInfo: () => electron_1.ipcRenderer.invoke("hcode:getRuntimeInfo"),
};
electron_1.contextBridge.exposeInMainWorld("hcodeDesktop", bridge);
