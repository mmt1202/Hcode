import { app, BrowserWindow, dialog, ipcMain, type OpenDialogOptions } from 'electron';
import * as path from 'path';
import { installNativeMenu, menuFor } from './app-menu.cjs';
import { findDeepLink, HCODE_PROTOCOL, parseHcodeDeepLink, type HcodeDeepLink } from './deep-link.cjs';
import { findHcodeFile, readHcodeFile } from './file-association.cjs';
import { createHcodeTray, destroyHcodeTray } from './tray.cjs';
import { attachWindowState, loadWindowBounds } from './window-state.cjs';
import { attachRendererRecovery, installMainProcessRecovery } from './crash-recovery.cjs';
import { createLogger } from './logger.cjs';
import { AppServerSupervisor, type RuntimeStatus } from './runtime-supervisor.cjs';
import { completeUpgradeRecovery, prepareUpgradeRecovery } from './upgrade-recovery.cjs';
import { authorizeDiagnosticExport, createDiagnosticSnapshot, recordDiagnosticEvent, writeDiagnosticExport, type UpdateDiagnosticState } from './diagnostics/index.cjs';

const MANAGED_RUNTIME_URL = 'ws://127.0.0.1:4222';
const WS_URL = app.isPackaged ? MANAGED_RUNTIME_URL : process.env.VITE_HCODE_APP_SERVER_WS_URL ?? MANAGED_RUNTIME_URL;
const isDev = !app.isPackaged;

let mainWindow: BrowserWindow | null = null;
let isQuitting = false;
const initialDeepLink = findDeepLink(process.argv);
const initialHcodeFile = findHcodeFile(process.argv);
const pendingNavigations: HcodeDeepLink[] = [];
const pendingHcodeFiles: string[] = initialHcodeFile ? [initialHcodeFile] : [];
let runtimeSupervisor: AppServerSupervisor | null = null;
let rendererLoaded = false;
let upgradeCheckpointStarted = false;
const updateDiagnosticState: UpdateDiagnosticState = { state: 'unavailable', source: 'not-configured' };
const logger = createLogger('desktop');

if (initialDeepLink) {
  const parsed = parseHcodeDeepLink(initialDeepLink);
  if (parsed) pendingNavigations.push(parsed);
}

installMainProcessRecovery(logger, (kind, outcome) => void recordDiagnosticEvent(kind, outcome).catch((error) => logger.warn('Unable to record diagnostic event', error)));

const hasSingleInstanceLock = app.requestSingleInstanceLock();
if (!hasSingleInstanceLock) {
  app.exit(0);
}

function publishRuntimeStatus(status: RuntimeStatus): void {
  if (status.state === 'failed' || status.state === 'restarting') {
    void recordDiagnosticEvent('runtime', status.state === 'failed' ? 'failed' : 'restart-scheduled')
      .catch((error) => logger.warn('Unable to record runtime diagnostic event', error));
  }
  if (!mainWindow || mainWindow.isDestroyed()) return;
  mainWindow.webContents.send('hcode:runtime-event', { component: 'app-server', ...status });
  maybeCompleteUpgradeCheckpoint(status);
}

function maybeCompleteUpgradeCheckpoint(status = runtimeSupervisor?.status()): void {
  if (upgradeCheckpointStarted || !rendererLoaded || status?.state !== 'running') return;
  upgradeCheckpointStarted = true;
  void completeUpgradeRecovery(logger);
}

function showMainWindow(): void {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  if (mainWindow.isMinimized()) mainWindow.restore();
  mainWindow.show();
  mainWindow.focus();
}

function dispatchDeepLink(value: string): void {
  const parsed = parseHcodeDeepLink(value);
  if (!parsed) {
    logger.warn('Rejected invalid HCode deep link');
    return;
  }
  dispatchNavigation(parsed);
}

function dispatchNavigation(parsed: { action: string; params: Record<string, string> }): void {
  if (!mainWindow || mainWindow.isDestroyed()) {
    if (pendingNavigations.length < 32) pendingNavigations.push(parsed);
    else logger.warn('Discarded deep link because the pending queue is full');
    return;
  }
  showMainWindow();
  mainWindow.webContents.send('hcode:deep-link', parsed);
}

function queueHcodeFile(file: string): void {
  if (pendingHcodeFiles.length < 32) pendingHcodeFiles.push(file);
  else logger.warn('Discarded .hcode file because the pending queue is full');
}

async function dispatchHcodeFile(file: string): Promise<void> {
  if (!mainWindow || mainWindow.isDestroyed()) {
    queueHcodeFile(file);
    return;
  }
  const parsed = await readHcodeFile(file, logger);
  if (parsed) dispatchNavigation(parsed);
}

async function createWindow(): Promise<void> {
  const savedBounds = await loadWindowBounds();
  mainWindow = new BrowserWindow({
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

  attachWindowState(mainWindow);
  attachRendererRecovery(mainWindow, logger, (kind, outcome) => void recordDiagnosticEvent(kind, outcome).catch((error) => logger.warn('Unable to record renderer diagnostic event', error)));
  installNativeMenu(mainWindow);

  if (isDev) {
    void mainWindow.loadURL('http://127.0.0.1:5173');
    mainWindow.webContents.openDevTools();
  } else {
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
ipcMain.handle('hcode:getWsUrl', () => WS_URL);
ipcMain.handle('hcode:runtime:status', () => runtimeSupervisor?.status() ?? { state: 'stopped', restartCount: 0 });
ipcMain.handle('hcode:runtime:restart', () => runtimeSupervisor?.restart());
ipcMain.handle('hcode:logs:path', () => logger.filePath());
ipcMain.handle('hcode:diagnostics:snapshot', () => createDiagnosticSnapshot(runtimeSupervisor?.status() ?? { state: 'stopped', restartCount: 0 }, updateDiagnosticState));
ipcMain.handle('hcode:diagnostics:export', async () => {
  const consent = mainWindow
    ? await dialog.showMessageBox(mainWindow, {
      type: 'question',
      title: '导出本地诊断信息',
      message: '将导出不含 prompt、文件内容、工作区路径或凭据的本地元数据。不会上传任何内容。',
      buttons: ['取消', '选择位置并导出'],
      defaultId: 0,
      cancelId: 0,
      noLink: true,
    })
    : { response: 0 };
  if (consent.response !== 1) return { exported: false, reason: 'consent-not-granted' };
  const result = mainWindow
    ? await dialog.showSaveDialog(mainWindow, { defaultPath: 'hcode-diagnostics.json', filters: [{ name: 'JSON', extensions: ['json'] }] })
    : await dialog.showSaveDialog({ defaultPath: 'hcode-diagnostics.json', filters: [{ name: 'JSON', extensions: ['json'] }] });
  if (result.canceled || !result.filePath) return { exported: false, reason: 'destination-not-selected' };
  const authorization = authorizeDiagnosticExport(result.filePath);
  await writeDiagnosticExport(
    result.filePath,
    await createDiagnosticSnapshot(runtimeSupervisor?.status() ?? { state: 'stopped', restartCount: 0 }, updateDiagnosticState),
    authorization,
  );
  return { exported: true, path: result.filePath };
});
ipcMain.handle('hcode:menu:open', (_event, menuName: string) => {
  menuFor(menuName, mainWindow)?.popup({ window: mainWindow ?? undefined });
});
ipcMain.handle('hcode:workspace:pick', async () => {
  const options: OpenDialogOptions = {
    properties: ['openDirectory', 'createDirectory'],
    title: '选择 HCode 项目目录',
  };
  const result = mainWindow
    ? await dialog.showOpenDialog(mainWindow, options)
    : await dialog.showOpenDialog(options);
  return result.canceled ? null : result.filePaths[0] ?? null;
});
ipcMain.handle('hcode:attachments:pick', async () => {
  const options: OpenDialogOptions = {
    properties: ['openFile', 'multiSelections'],
    title: '选择要附加到任务的文件',
  };
  const result = mainWindow
    ? await dialog.showOpenDialog(mainWindow, options)
    : await dialog.showOpenDialog(options);
  return result.canceled ? [] : result.filePaths;
});
ipcMain.handle('hcode:window:minimize', () => mainWindow?.minimize());
ipcMain.handle('hcode:window:toggleMaximize', () => {
  if (!mainWindow) return false;
  if (mainWindow.isMaximized()) {
    mainWindow.unmaximize();
  } else {
    mainWindow.maximize();
  }
  return mainWindow.isMaximized();
});
ipcMain.handle('hcode:window:close', () => mainWindow?.close());
ipcMain.handle('hcode:window:isMaximized', () => mainWindow?.isMaximized() ?? false);

app.on('second-instance', (_event, argv) => {
  showMainWindow();
  const link = findDeepLink(argv);
  if (link) dispatchDeepLink(link);
  const file = findHcodeFile(argv);
  if (file) void dispatchHcodeFile(file);
});

app.on('open-url', (event, url) => {
  event.preventDefault();
  dispatchDeepLink(url);
});

app.on('open-file', (event, file) => {
  event.preventDefault();
  if (!app.isReady()) queueHcodeFile(file);
  else void dispatchHcodeFile(file);
});

async function startDesktop(): Promise<void> {
  app.setAppUserModelId('com.hcode.desktop');
  if (process.defaultApp && process.argv[1]) {
    const registered = app.setAsDefaultProtocolClient(HCODE_PROTOCOL, process.execPath, [path.resolve(process.argv[1])]);
    logger.info('Development protocol registration', { registered });
  } else {
    const registered = app.setAsDefaultProtocolClient(HCODE_PROTOCOL);
    logger.info('Packaged protocol registration', { registered });
  }
  const restoredUpgrade = await prepareUpgradeRecovery(logger);
  if (restoredUpgrade) logger.warn('Recovered settings after an incomplete upgrade startup');
  runtimeSupervisor = new AppServerSupervisor(WS_URL, createLogger('app-server'), publishRuntimeStatus);
  runtimeSupervisor.start();
  await createWindow();
  createHcodeTray(
    () => mainWindow,
    () => { isQuitting = true; },
    () => runtimeSupervisor?.status() ?? { state: 'stopped', restartCount: 0 },
    () => runtimeSupervisor?.restart(),
  );

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      void createWindow();
    } else {
      showMainWindow();
    }
  });
}

void app.whenReady().then(startDesktop).catch((error: unknown) => {
  logger.error('Desktop startup failed', error);
  void dialog.showMessageBox({
    type: 'error',
    title: 'HCode 无法启动',
    message: '桌面应用初始化失败。请查看本地日志后重试。',
    buttons: ['退出'],
    defaultId: 0,
    noLink: true,
  }).finally(() => app.exit(1));
});

app.on('window-all-closed', () => {
  if (process.platform === 'darwin') return;
});

app.on('before-quit', () => {
  isQuitting = true;
  destroyHcodeTray();
  runtimeSupervisor?.stop();
  runtimeSupervisor = null;
});
