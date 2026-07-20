"use strict";
/**
 * Adapted from AionUi's Apache-2.0 tray lifecycle.
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */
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
exports.createHcodeTray = createHcodeTray;
exports.destroyHcodeTray = destroyHcodeTray;
const electron_1 = require("electron");
const path = __importStar(require("path"));
let tray = null;
function show(window) {
    if (!window || window.isDestroyed())
        return;
    if (window.isMinimized())
        window.restore();
    window.show();
    window.focus();
}
function createHcodeTray(getWindow, onQuit, getRuntimeStatus, restartRuntime) {
    if (tray)
        return tray;
    const iconPath = electron_1.app.isPackaged
        ? path.join(process.resourcesPath, 'assets', 'hcode-tray.png')
        : path.join(__dirname, '..', 'public', 'hcode-mark.png');
    const icon = electron_1.nativeImage.createFromPath(iconPath);
    const trayIcon = icon.isEmpty() ? electron_1.nativeImage.createEmpty() : icon.resize({ width: 32, height: 32 });
    if (process.platform === 'darwin')
        trayIcon.setTemplateImage(true);
    tray = new electron_1.Tray(trayIcon);
    tray.setToolTip('HCode');
    const refreshMenu = () => tray?.setContextMenu(electron_1.Menu.buildFromTemplate([
        { label: '显示 HCode', click: () => show(getWindow()) },
        { label: '新建任务', click: () => { show(getWindow()); getWindow()?.webContents.send('hcode:menu-command', 'new-task'); } },
        { label: '已安排任务', click: () => { show(getWindow()); getWindow()?.webContents.send('hcode:menu-command', 'open-scheduled'); } },
        { type: 'separator' },
        { label: '检查更新…', click: () => { show(getWindow()); getWindow()?.webContents.send('hcode:menu-command', 'check-updates'); } },
        { label: '设置', click: () => { show(getWindow()); getWindow()?.webContents.send('hcode:menu-command', 'open-settings'); } },
        { label: `Runtime: ${getRuntimeStatus().state}`, enabled: false },
        { label: '重启 Runtime', click: restartRuntime },
        { type: 'separator' },
        { label: '重新启动', click: () => { electron_1.app.relaunch(); onQuit(); electron_1.app.exit(0); } },
        { label: '退出 HCode', click: () => { onQuit(); electron_1.app.quit(); } },
    ]));
    refreshMenu();
    tray.on('click', () => show(getWindow()));
    tray.on('right-click', refreshMenu);
    tray.on('double-click', () => show(getWindow()));
    return tray;
}
function destroyHcodeTray() {
    tray?.destroy();
    tray = null;
}
