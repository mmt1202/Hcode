/**
 * Adapted from AionUi's Apache-2.0 application menu.
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { app, Menu, shell, type BrowserWindow, type MenuItemConstructorOptions } from 'electron';

export type HcodeMenuCommand =
  | 'new-task'
  | 'open-project'
  | 'search'
  | 'open-settings'
  | 'open-scheduled'
  | 'toggle-sidebar'
  | 'toggle-inspector'
  | 'check-updates'
  | 'show-about';

function send(window: BrowserWindow | null, command: HcodeMenuCommand): void {
  window?.webContents.send('hcode:menu-command', command);
}

function menuTemplateFor(name: string, window: BrowserWindow | null): MenuItemConstructorOptions[] | null {
  const groups: Record<string, MenuItemConstructorOptions[]> = {
    文件: [
      { label: '新建任务', accelerator: 'CmdOrCtrl+N', click: () => send(window, 'new-task') },
      { label: '打开项目…', accelerator: 'CmdOrCtrl+O', click: () => send(window, 'open-project') },
      { label: '搜索', accelerator: 'CmdOrCtrl+K', click: () => send(window, 'search') },
      { type: 'separator' },
      { label: '设置', accelerator: 'CmdOrCtrl+,', click: () => send(window, 'open-settings') },
      { label: '已安排任务', click: () => send(window, 'open-scheduled') },
      { type: 'separator' },
      { label: '退出 HCode', accelerator: process.platform === 'darwin' ? 'Cmd+Q' : 'Alt+F4', click: () => app.quit() },
    ],
    编辑: [
      { role: 'undo', label: '撤销' }, { role: 'redo', label: '重做' }, { type: 'separator' },
      { role: 'cut', label: '剪切' }, { role: 'copy', label: '复制' }, { role: 'paste', label: '粘贴' },
      { role: 'selectAll', label: '全选' },
    ],
    视图: [
      { label: '切换侧边栏', accelerator: 'CmdOrCtrl+B', click: () => send(window, 'toggle-sidebar') },
      { label: '切换 Inspector', accelerator: 'CmdOrCtrl+Shift+I', click: () => send(window, 'toggle-inspector') },
      { type: 'separator' }, { role: 'resetZoom', label: '实际大小' }, { role: 'zoomIn', label: '放大' },
      { role: 'zoomOut', label: '缩小' }, { type: 'separator' }, { role: 'togglefullscreen', label: '切换全屏' },
      { role: 'reload', label: '重新载入' },
      ...(app.isPackaged ? [] : [{ role: 'toggleDevTools', label: '开发者工具' } as MenuItemConstructorOptions]),
    ],
    帮助: [
      { label: '检查更新…', click: () => send(window, 'check-updates') },
      { label: '打开日志目录', click: () => void shell.openPath(app.getPath('logs')) },
      { label: 'HCode 文档', click: () => send(window, 'search') },
      { type: 'separator' }, { label: '关于 HCode', click: () => send(window, 'show-about') },
    ],
  };
  return groups[name] ?? null;
}

export function menuFor(name: string, window: BrowserWindow | null): Menu | null {
  const template = menuTemplateFor(name, window);
  return template ? Menu.buildFromTemplate(template) : null;
}

export function installNativeMenu(window: BrowserWindow | null): void {
  if (process.platform !== 'darwin') {
    Menu.setApplicationMenu(null);
    return;
  }
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    { label: app.name, submenu: [{ role: 'about' }, { type: 'separator' }, { role: 'hide' }, { role: 'hideOthers' }, { role: 'unhide' }, { type: 'separator' }, { role: 'quit' }] },
    { label: '文件', submenu: menuTemplateFor('文件', window) ?? [] },
    { label: '编辑', submenu: menuTemplateFor('编辑', window) ?? [] },
    { label: '视图', submenu: menuTemplateFor('视图', window) ?? [] },
    { label: '帮助', submenu: menuTemplateFor('帮助', window) ?? [] },
  ]));
}
