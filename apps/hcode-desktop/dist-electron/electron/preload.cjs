"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const electron_1 = require("electron");
async function getMergedRuntimeInfo() {
    const [legacy, recovery] = await Promise.all([
        electron_1.ipcRenderer.invoke("hcode:getRuntimeInfo"),
        electron_1.ipcRenderer.invoke("hcode:recovery:state"),
    ]);
    const supervisor = recovery.runtimeSupervisor && typeof recovery.runtimeSupervisor === "object"
        ? recovery.runtimeSupervisor
        : null;
    if (!supervisor?.phase)
        return legacy;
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
const bridge = {
    applyNativeAppearance: (request) => electron_1.ipcRenderer.invoke("hcode:appearance:apply", request),
    automationList: () => electron_1.ipcRenderer.invoke("hcode:automationList"),
    automationRemove: (id) => electron_1.ipcRenderer.invoke("hcode:automationRemove", id),
    automationUpdateRun: (update) => electron_1.ipcRenderer.invoke("hcode:automationUpdateRun", update),
    automationUpsert: (draft) => electron_1.ipcRenderer.invoke("hcode:automationUpsert", draft),
    botGatewayPull: (request) => electron_1.ipcRenderer.invoke("hcode:botGatewayPull", request),
    botGatewayHealth: (baseUrl) => electron_1.ipcRenderer.invoke("hcode:botGatewayHealth", baseUrl),
    botGatewayReply: (request) => electron_1.ipcRenderer.invoke("hcode:botGatewayReply", request),
    botSessionList: () => electron_1.ipcRenderer.invoke("hcode:botSessionList"),
    botSessionUpsert: (botSession) => electron_1.ipcRenderer.invoke("hcode:botSessionUpsert", botSession),
    settingsRead: () => electron_1.ipcRenderer.invoke("hcode:settings:read"),
    settingsWrite: (settings) => electron_1.ipcRenderer.invoke("hcode:settings:write", settings),
    updateCheck: (input) => electron_1.ipcRenderer.invoke("hcode:update:check", input),
    updateDownload: (artifact) => electron_1.ipcRenderer.invoke("hcode:update:download", artifact),
    updateInstall: (path) => electron_1.ipcRenderer.invoke("hcode:update:install", path),
    onUpdateProgress: (listener) => {
        const handler = (_event, progress) => listener(progress);
        electron_1.ipcRenderer.on("hcode:update:progress", handler);
        return () => electron_1.ipcRenderer.off("hcode:update:progress", handler);
    },
    exportDataBundle: (input) => electron_1.ipcRenderer.invoke("hcode:data:export", input),
    clearDesktopCache: (input) => electron_1.ipcRenderer.invoke("hcode:data:clearCache", input),
    getAppServerWsUrl: () => electron_1.ipcRenderer.invoke("hcode:getAppServerWsUrl"),
    getDiagnosticSnapshot: () => electron_1.ipcRenderer.invoke("hcode:diagnostics:snapshot"),
    exportDiagnostics: () => electron_1.ipcRenderer.invoke("hcode:diagnostics:export"),
    getRecoveryState: () => electron_1.ipcRenderer.invoke("hcode:recovery:state"),
    createUpgradeCheckpoint: (metadata) => electron_1.ipcRenderer.invoke("hcode:recovery:createUpgradeCheckpoint", metadata ?? {}),
    restartRuntime: () => electron_1.ipcRenderer.invoke("hcode:runtime:restart"),
    verifyRuntimeIntegrity: (input) => electron_1.ipcRenderer.invoke("hcode:runtime:verifyIntegrity", input),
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
    onRuntimeEvent: (listener) => {
        const handler = (_event, payload) => listener(payload);
        electron_1.ipcRenderer.on("hcode:runtimeEvent", handler);
        return () => electron_1.ipcRenderer.off("hcode:runtimeEvent", handler);
    },
    onDesktopSettingsChanged: (listener) => {
        const handler = (_event, settings) => listener(settings);
        electron_1.ipcRenderer.on("hcode:desktopSettingsChanged", handler);
        return () => electron_1.ipcRenderer.off("hcode:desktopSettingsChanged", handler);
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
    getRuntimeInfo: getMergedRuntimeInfo,
};
electron_1.contextBridge.exposeInMainWorld("hcodeDesktop", bridge);
