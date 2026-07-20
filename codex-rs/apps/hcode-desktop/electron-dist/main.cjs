"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
const electron_1 = require("electron");
const path = __importStar(require("path"));
const app_menu_cjs_1 = require("./app-menu.cjs");
const deep_link_cjs_1 = require("./deep-link.cjs");
const file_association_cjs_1 = require("./file-association.cjs");
const tray_cjs_1 = require("./tray.cjs");
const window_state_cjs_1 = require("./window-state.cjs");
const crash_recovery_cjs_1 = require("./crash-recovery.cjs");
const logger_cjs_1 = require("./logger.cjs");
const runtime_supervisor_cjs_1 = require("./runtime-supervisor.cjs");
const upgrade_recovery_cjs_1 = require("./upgrade-recovery.cjs");
const index_cjs_1 = require("./diagnostics/index.cjs");
const WS_URL = process.env.VITE_HCODE_APP_SERVER_WS_URL ?? 'ws://127.0.0.1:4222';
const isDev = !electron_1.app.isPackaged;
let mainWindow = null;
let isQuitting = false;
const initialDeepLink = (0, deep_link_cjs_1.findDeepLink)(process.argv);
const initialHcodeFile = (0, file_association_cjs_1.findHcodeFile)(process.argv);
const pendingNavigations = [];
const pendingHcodeFiles = initialHcodeFile ? [initialHcodeFile] : [];
let runtimeSupervisor = null;
let rendererLoaded = false;
let upgradeCheckpointStarted = false;
const updateDiagnosticState = { state: 'unavailable', source: 'not-configured' };
const logger = (0, logger_cjs_1.createLogger)('desktop');
if (initialDeepLink) {
    const parsed = (0, deep_link_cjs_1.parseHcodeDeepLink)(initialDeepLink);
    if (parsed)
        pendingNavigations.push(parsed);
}
(0, crash_recovery_cjs_1.installMainProcessRecovery)(logger, (kind, outcome) => void (0, index_cjs_1.recordDiagnosticEvent)(kind, outcome).catch((error) => logger.warn('Unable to record diagnostic event', error)));
const hasSingleInstanceLock = electron_1.app.requestSingleInstanceLock();
if (!hasSingleInstanceLock) {
    electron_1.app.exit(0);
}
function publishRuntimeStatus(status) {
    if (status.state === 'failed' || status.state === 'restarting') {
        void (0, index_cjs_1.recordDiagnosticEvent)('runtime', status.state === 'failed' ? 'failed' : 'restart-scheduled')
            .catch((error) => logger.warn('Unable to record runtime diagnostic event', error));
    }
    if (!mainWindow || mainWindow.isDestroyed())
        return;
    mainWindow.webContents.send('hcode:runtime-event', { component: 'app-server', ...status });
    maybeCompleteUpgradeCheckpoint(status);
}
function maybeCompleteUpgradeCheckpoint(status = runtimeSupervisor?.status()) {
    if (upgradeCheckpointStarted || !rendererLoaded || status?.state !== 'running')
        return;
    upgradeCheckpointStarted = true;
    void (0, upgrade_recovery_cjs_1.completeUpgradeRecovery)(logger);
}
function showMainWindow() {
    if (!mainWindow || mainWindow.isDestroyed())
        return;
    if (mainWindow.isMinimized())
        mainWindow.restore();
    mainWindow.show();
    mainWindow.focus();
}
function dispatchDeepLink(value) {
    const parsed = (0, deep_link_cjs_1.parseHcodeDeepLink)(value);
    if (!parsed) {
        logger.warn('Rejected invalid HCode deep link');
        return;
    }
    dispatchNavigation(parsed);
}
function dispatchNavigation(parsed) {
    if (!mainWindow || mainWindow.isDestroyed()) {
        if (pendingNavigations.length < 32)
            pendingNavigations.push(parsed);
        else
            logger.warn('Discarded deep link because the pending queue is full');
        return;
    }
    showMainWindow();
    mainWindow.webContents.send('hcode:deep-link', parsed);
}
function queueHcodeFile(file) {
    if (pendingHcodeFiles.length < 32)
        pendingHcodeFiles.push(file);
    else
        logger.warn('Discarded .hcode file because the pending queue is full');
}
async function dispatchHcodeFile(file) {
    if (!mainWindow || mainWindow.isDestroyed()) {
        queueHcodeFile(file);
        return;
    }
    const parsed = await (0, file_association_cjs_1.readHcodeFile)(file, logger);
    if (parsed)
        dispatchNavigation(parsed);
}
async function createWindow() {
    const savedBounds = await (0, window_state_cjs_1.loadWindowBounds)();
    mainWindow = new electron_1.BrowserWindow({
        width: savedBounds.width ?? 1280,
        height: savedBounds.height ?? 800,
        ...(savedBounds.x === undefined ? {} : { x: savedBounds.x }),
        ...(savedBounds.y === undefined ? {} : { y: savedBounds.y }),
        minWidth: 800,
        minHeight: 600,
        webPreferences: {
            preload: path.join(__dirname, 'preload.cjs'),
            contextIsolation: true,
            nodeIntegration: false,
        },
        backgroundColor: '#0d0d0e',
        titleBarStyle: process.platform === 'darwin' ? 'hiddenInset' : 'hidden',
        titleBarOverlay: false,
    });
    (0, window_state_cjs_1.attachWindowState)(mainWindow);
    (0, crash_recovery_cjs_1.attachRendererRecovery)(mainWindow, logger, (kind, outcome) => void (0, index_cjs_1.recordDiagnosticEvent)(kind, outcome).catch((error) => logger.warn('Unable to record renderer diagnostic event', error)));
    (0, app_menu_cjs_1.installNativeMenu)(mainWindow);
    if (isDev) {
        void mainWindow.loadURL('http://localhost:5173');
        mainWindow.webContents.openDevTools();
    }
    else {
        void mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
    }
    mainWindow.webContents.once('did-finish-load', () => {
        rendererLoaded = true;
        publishRuntimeStatus(runtimeSupervisor?.status() ?? { state: 'stopped', restartCount: 0 });
        for (const parsed of pendingNavigations.splice(0)) {
            dispatchNavigation(parsed);
        }
        for (const file of pendingHcodeFiles.splice(0)) {
            void dispatchHcodeFile(file);
        }
        maybeCompleteUpgradeCheckpoint();
    });
    mainWindow.on('close', (event) => {
        if (!isQuitting) {
            event.preventDefault();
            mainWindow?.hide();
        }
    });
    mainWindow.on('closed', () => {
        rendererLoaded = false;
        mainWindow = null;
    });
}
// IPC handlers
electron_1.ipcMain.handle('hcode:getWsUrl', () => WS_URL);
electron_1.ipcMain.handle('hcode:runtime:status', () => runtimeSupervisor?.status() ?? { state: 'stopped', restartCount: 0 });
electron_1.ipcMain.handle('hcode:runtime:restart', () => runtimeSupervisor?.restart());
electron_1.ipcMain.handle('hcode:logs:path', () => logger.filePath());
electron_1.ipcMain.handle('hcode:diagnostics:snapshot', () => (0, index_cjs_1.createDiagnosticSnapshot)(runtimeSupervisor?.status() ?? { state: 'stopped', restartCount: 0 }, updateDiagnosticState));
electron_1.ipcMain.handle('hcode:diagnostics:export', async () => {
    const consent = mainWindow
        ? await electron_1.dialog.showMessageBox(mainWindow, {
            type: 'question',
            title: '导出本地诊断信息',
            message: '将导出不含 prompt、文件内容、工作区路径或凭据的本地元数据。不会上传任何内容。',
            buttons: ['取消', '选择位置并导出'],
            defaultId: 0,
            cancelId: 0,
            noLink: true,
        })
        : { response: 0 };
    if (consent.response !== 1)
        return { exported: false, reason: 'consent-not-granted' };
    const result = mainWindow
        ? await electron_1.dialog.showSaveDialog(mainWindow, { defaultPath: 'hcode-diagnostics.json', filters: [{ name: 'JSON', extensions: ['json'] }] })
        : await electron_1.dialog.showSaveDialog({ defaultPath: 'hcode-diagnostics.json', filters: [{ name: 'JSON', extensions: ['json'] }] });
    if (result.canceled || !result.filePath)
        return { exported: false, reason: 'destination-not-selected' };
    const authorization = (0, index_cjs_1.authorizeDiagnosticExport)(result.filePath);
    await (0, index_cjs_1.writeDiagnosticExport)(result.filePath, await (0, index_cjs_1.createDiagnosticSnapshot)(runtimeSupervisor?.status() ?? { state: 'stopped', restartCount: 0 }, updateDiagnosticState), authorization);
    return { exported: true, path: result.filePath };
});
electron_1.ipcMain.handle('hcode:menu:open', (_event, menuName) => {
    (0, app_menu_cjs_1.menuFor)(menuName, mainWindow)?.popup({ window: mainWindow ?? undefined });
});
electron_1.ipcMain.handle('hcode:workspace:pick', async () => {
    const options = {
        properties: ['openDirectory', 'createDirectory'],
        title: '选择 HCode 项目目录',
    };
    const result = mainWindow
        ? await electron_1.dialog.showOpenDialog(mainWindow, options)
        : await electron_1.dialog.showOpenDialog(options);
    return result.canceled ? null : result.filePaths[0] ?? null;
});
electron_1.ipcMain.handle('hcode:attachments:pick', async () => {
    const options = {
        properties: ['openFile', 'multiSelections'],
        title: '选择要附加到任务的文件',
    };
    const result = mainWindow
        ? await electron_1.dialog.showOpenDialog(mainWindow, options)
        : await electron_1.dialog.showOpenDialog(options);
    return result.canceled ? [] : result.filePaths;
});
electron_1.ipcMain.handle('hcode:window:minimize', () => mainWindow?.minimize());
electron_1.ipcMain.handle('hcode:window:toggleMaximize', () => {
    if (!mainWindow)
        return false;
    if (mainWindow.isMaximized()) {
        mainWindow.unmaximize();
    }
    else {
        mainWindow.maximize();
    }
    return mainWindow.isMaximized();
});
electron_1.ipcMain.handle('hcode:window:close', () => mainWindow?.close());
electron_1.ipcMain.handle('hcode:window:isMaximized', () => mainWindow?.isMaximized() ?? false);
electron_1.app.on('second-instance', (_event, argv) => {
    showMainWindow();
    const link = (0, deep_link_cjs_1.findDeepLink)(argv);
    if (link)
        dispatchDeepLink(link);
    const file = (0, file_association_cjs_1.findHcodeFile)(argv);
    if (file)
        void dispatchHcodeFile(file);
});
electron_1.app.on('open-url', (event, url) => {
    event.preventDefault();
    dispatchDeepLink(url);
});
electron_1.app.on('open-file', (event, file) => {
    event.preventDefault();
    if (!electron_1.app.isReady())
        queueHcodeFile(file);
    else
        void dispatchHcodeFile(file);
});
async function startDesktop() {
    electron_1.app.setAppUserModelId('com.hcode.desktop');
    if (process.defaultApp && process.argv[1]) {
        const registered = electron_1.app.setAsDefaultProtocolClient(deep_link_cjs_1.HCODE_PROTOCOL, process.execPath, [path.resolve(process.argv[1])]);
        logger.info('Development protocol registration', { registered });
    }
    else {
        const registered = electron_1.app.setAsDefaultProtocolClient(deep_link_cjs_1.HCODE_PROTOCOL);
        logger.info('Packaged protocol registration', { registered });
    }
    const restoredUpgrade = await (0, upgrade_recovery_cjs_1.prepareUpgradeRecovery)(logger);
    if (restoredUpgrade)
        logger.warn('Recovered settings after an incomplete upgrade startup');
    runtimeSupervisor = new runtime_supervisor_cjs_1.AppServerSupervisor(WS_URL, (0, logger_cjs_1.createLogger)('app-server'), publishRuntimeStatus);
    runtimeSupervisor.start();
    await createWindow();
    (0, tray_cjs_1.createHcodeTray)(() => mainWindow, () => { isQuitting = true; }, () => runtimeSupervisor?.status() ?? { state: 'stopped', restartCount: 0 }, () => runtimeSupervisor?.restart());
    electron_1.app.on('activate', () => {
        if (electron_1.BrowserWindow.getAllWindows().length === 0) {
            void createWindow();
        }
        else {
            showMainWindow();
        }
    });
}
void electron_1.app.whenReady().then(startDesktop).catch((error) => {
    logger.error('Desktop startup failed', error);
    void electron_1.dialog.showMessageBox({
        type: 'error',
        title: 'HCode 无法启动',
        message: '桌面应用初始化失败。请查看本地日志后重试。',
        buttons: ['退出'],
        defaultId: 0,
        noLink: true,
    }).finally(() => electron_1.app.exit(1));
});
electron_1.app.on('window-all-closed', () => {
    if (process.platform === 'darwin')
        return;
});
electron_1.app.on('before-quit', () => {
    isQuitting = true;
    (0, tray_cjs_1.destroyHcodeTray)();
    runtimeSupervisor?.stop();
    runtimeSupervisor = null;
});
