/**
 * Adapted from AionUi's Apache-2.0 tray lifecycle.
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { app, Menu, nativeImage, Tray, type BrowserWindow } from 'electron';
import * as path from 'path';
import type { RuntimeStatus } from './runtime-supervisor.cjs';

let tray: Tray | null = null;

function show(window: BrowserWindow | null): void {
  if (!window || window.isDestroyed()) return;
  if (window.isMinimized()) window.restore();
  window.show();
  window.focus();
}

export function createHcodeTray(
  getWindow: () => BrowserWindow | null,
  onQuit: () => void,
  getRuntimeStatus: () => RuntimeStatus,
  restartRuntime: () => void,
): Tray {
  if (tray) return tray;
  const iconPath = app.isPackaged
    ? path.join(process.resourcesPath, 'assets', 'hcode-tray.png')
    : path.join(__dirname, '..', 'public', 'hcode-mark.png');
  const icon = nativeImage.createFromPath(iconPath);
  const trayIcon = icon.isEmpty() ? nativeImage.createEmpty() : icon.resize({ width: 32, height: 32 });
  if (process.platform === 'darwin') trayIcon.setTemplateImage(true);
  tray = new Tray(trayIcon);
  tray.setToolTip('HCode');
  const refreshMenu = () => tray?.setContextMenu(Menu.buildFromTemplate([
    { label: '显示 HCode', click: () => show(getWindow()) },
    { label: '新建任务', click: () => { show(getWindow()); getWindow()?.webContents.send('hcode:menu-command', 'new-task'); } },
    { label: '已安排任务', click: () => { show(getWindow()); getWindow()?.webContents.send('hcode:menu-command', 'open-scheduled'); } },
    { type: 'separator' },
    { label: '检查更新…', click: () => { show(getWindow()); getWindow()?.webContents.send('hcode:menu-command', 'check-updates'); } },
    { label: '设置', click: () => { show(getWindow()); getWindow()?.webContents.send('hcode:menu-command', 'open-settings'); } },
    { label: `Runtime: ${getRuntimeStatus().state}`, enabled: false },
    { label: '重启 Runtime', click: restartRuntime },
    { type: 'separator' },
    { label: '重新启动', click: () => { app.relaunch(); onQuit(); app.exit(0); } },
    { label: '退出 HCode', click: () => { onQuit(); app.quit(); } },
  ]));
  refreshMenu();
  tray.on('click', () => show(getWindow()));
  tray.on('right-click', refreshMenu);
  tray.on('double-click', () => show(getWindow()));
  return tray;
}

export function destroyHcodeTray(): void {
  tray?.destroy();
  tray = null;
}
