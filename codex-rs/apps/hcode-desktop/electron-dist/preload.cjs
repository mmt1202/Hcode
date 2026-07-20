"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const electron_1 = require("electron");
electron_1.contextBridge.exposeInMainWorld('hcode', {
    getWsUrl: () => electron_1.ipcRenderer.invoke('hcode:getWsUrl'),
    getRuntimeStatus: () => electron_1.ipcRenderer.invoke('hcode:runtime:status'),
    restartRuntime: () => electron_1.ipcRenderer.invoke('hcode:runtime:restart'),
    getLogPath: () => electron_1.ipcRenderer.invoke('hcode:logs:path'),
    getDiagnosticSnapshot: () => electron_1.ipcRenderer.invoke('hcode:diagnostics:snapshot'),
    exportDiagnostics: () => electron_1.ipcRenderer.invoke('hcode:diagnostics:export'),
    onRuntimeEvent: (listener) => {
        const handler = (_event, payload) => listener(payload);
        electron_1.ipcRenderer.on('hcode:runtime-event', handler);
        return () => electron_1.ipcRenderer.removeListener('hcode:runtime-event', handler);
    },
    openMenu: (name) => electron_1.ipcRenderer.invoke('hcode:menu:open', name),
    onMenuCommand: (listener) => {
        const handler = (_event, command) => listener(command);
        electron_1.ipcRenderer.on('hcode:menu-command', handler);
        return () => electron_1.ipcRenderer.removeListener('hcode:menu-command', handler);
    },
    onDeepLink: (listener) => {
        const handler = (_event, payload) => listener(payload);
        electron_1.ipcRenderer.on('hcode:deep-link', handler);
        return () => electron_1.ipcRenderer.removeListener('hcode:deep-link', handler);
    },
    pickWorkspace: () => electron_1.ipcRenderer.invoke('hcode:workspace:pick'),
    pickAttachments: () => electron_1.ipcRenderer.invoke('hcode:attachments:pick'),
    window: {
        minimize: () => electron_1.ipcRenderer.invoke('hcode:window:minimize'),
        toggleMaximize: () => electron_1.ipcRenderer.invoke('hcode:window:toggleMaximize'),
        close: () => electron_1.ipcRenderer.invoke('hcode:window:close'),
        isMaximized: () => electron_1.ipcRenderer.invoke('hcode:window:isMaximized'),
    },
});
