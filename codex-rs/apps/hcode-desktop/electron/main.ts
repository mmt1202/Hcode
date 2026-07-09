import { app, BrowserWindow, ipcMain } from 'electron';
import * as path from 'path';
import { spawn, type ChildProcess } from 'child_process';

const WS_URL = process.env.VITE_HCODE_APP_SERVER_WS_URL ?? 'ws://127.0.0.1:4222';
const isDev = !app.isPackaged;

let appServerProcess: ChildProcess | null = null;
let mainWindow: BrowserWindow | null = null;

function startAppServer(): void {
  appServerProcess = spawn('codex', ['app-server', '--listen', WS_URL], {
    stdio: 'inherit',
    shell: true,
  });

  appServerProcess.on('error', (err) => {
    console.error('[electron] app-server spawn error:', err.message);
  });

  appServerProcess.on('exit', (code) => {
    console.log('[electron] app-server exited with code', code);
  });
}

function createWindow(): void {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 800,
    minHeight: 600,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
    backgroundColor: '#0d0d0e',
    titleBarStyle: 'hiddenInset',
  });

  if (isDev) {
    void mainWindow.loadURL('http://localhost:5173');
    mainWindow.webContents.openDevTools();
  } else {
    void mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

// IPC handlers
ipcMain.handle('hcode:getWsUrl', () => WS_URL);

app.whenReady().then(() => {
  startAppServer();
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  // Kill app-server when all windows close
  if (appServerProcess) {
    appServerProcess.kill();
    appServerProcess = null;
  }
  if (process.platform !== 'darwin') app.quit();
});

app.on('before-quit', () => {
  if (appServerProcess) {
    appServerProcess.kill();
    appServerProcess = null;
  }
});
