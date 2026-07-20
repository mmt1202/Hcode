"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const electron_1 = require("electron");
const bridge = {
    automationList: () => electron_1.ipcRenderer.invoke("hcode:automationList"),
    automationRemove: (id) => electron_1.ipcRenderer.invoke("hcode:automationRemove", id),
    automationUpdateRun: (update) => electron_1.ipcRenderer.invoke("hcode:automationUpdateRun", update),
    automationUpsert: (draft) => electron_1.ipcRenderer.invoke("hcode:automationUpsert", draft),
    botGatewayPull: (request) => electron_1.ipcRenderer.invoke("hcode:botGatewayPull", request),
    botGatewayHealth: (baseUrl) => electron_1.ipcRenderer.invoke("hcode:botGatewayHealth", baseUrl),
    botGatewayReply: (request) => electron_1.ipcRenderer.invoke("hcode:botGatewayReply", request),
    botSessionList: () => electron_1.ipcRenderer.invoke("hcode:botSessionList"),
    botSessionUpsert: (botSession) => electron_1.ipcRenderer.invoke("hcode:botSessionUpsert", botSession),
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
    openPath: (path) => electron_1.ipcRenderer.invoke("hcode:openPath", path),
    openExternal: (url) => electron_1.ipcRenderer.invoke("hcode:openExternal", url),
    showItemInFolder: (path) => electron_1.ipcRenderer.invoke("hcode:showItemInFolder", path),
    saveClipboardFile: (name, bytes) => electron_1.ipcRenderer.invoke("hcode:saveClipboardFile", name, bytes),
    editCommand: (command) => electron_1.ipcRenderer.invoke("hcode:editCommand", command),
    quit: () => electron_1.ipcRenderer.invoke("hcode:quit"),
    windowControl: (action) => electron_1.ipcRenderer.invoke("hcode:windowControl", action),
    getRuntimeInfo: () => electron_1.ipcRenderer.invoke("hcode:getRuntimeInfo"),
};
electron_1.contextBridge.exposeInMainWorld("hcodeDesktop", bridge);
