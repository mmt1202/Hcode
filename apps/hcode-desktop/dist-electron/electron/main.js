import { app, BrowserWindow, ipcMain } from "electron";
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const DEFAULT_APP_SERVER_WS_URL = "ws://127.0.0.1:4222";
const appServerWsUrl = process.env.HCODE_APP_SERVER_WS_URL
    ?? process.env.VITE_HCODE_APP_SERVER_WS_URL
    ?? DEFAULT_APP_SERVER_WS_URL;
const rendererDevUrl = process.env.HCODE_DESKTOP_RENDERER_URL;
const shouldManageAppServer = process.env.HCODE_DESKTOP_MANAGE_APP_SERVER !== "0";
let appServerProcess = null;
let mainWindow = null;
function hcodeExecutableName() {
    return process.platform === "win32" ? "hcode.exe" : "hcode";
}
function platformRuntimeDir() {
    return `${process.platform}-${process.arch}`;
}
function packagedHcodeRuntimePath() {
    return join(process.resourcesPath, "bin", platformRuntimeDir(), hcodeExecutableName());
}
function developmentHcodeRuntimePath() {
    return join(__dirname, "..", "resources", "bin", platformRuntimeDir(), hcodeExecutableName());
}
function appServerCommand() {
    const configured = process.env.HCODE_CLI ?? process.env.HCODE_CODEX_CLI;
    if (configured) {
        return configured;
    }
    const packaged = packagedHcodeRuntimePath();
    if (app.isPackaged && existsSync(packaged)) {
        return packaged;
    }
    const development = developmentHcodeRuntimePath();
    if (!app.isPackaged && existsSync(development)) {
        return development;
    }
    return "hcode";
}
function startAppServer() {
    if (!shouldManageAppServer || appServerProcess) {
        return;
    }
    const command = appServerCommand();
    appServerProcess = spawn(command, ["app-server", "--listen", appServerWsUrl], {
        env: process.env,
        shell: process.platform === "win32" && !existsSync(command),
        stdio: "ignore",
        windowsHide: true,
    });
    appServerProcess.on("error", (error) => {
        console.error(`[hcode-desktop] failed to start app-server: ${error.message}`);
    });
    appServerProcess.on("exit", (code, signal) => {
        console.log(`[hcode-desktop] app-server exited code=${code ?? "null"} signal=${signal ?? "null"}`);
        appServerProcess = null;
    });
}
function stopAppServer() {
    if (!appServerProcess) {
        return;
    }
    appServerProcess.kill();
    appServerProcess = null;
}
async function loadRenderer(window) {
    if (rendererDevUrl) {
        await window.loadURL(rendererDevUrl);
        return;
    }
    const rendererIndex = join(__dirname, "..", "dist", "index.html");
    if (!existsSync(rendererIndex)) {
        throw new Error(`Renderer build not found at ${rendererIndex}. Run pnpm --filter @hcode/desktop desktop:build first.`);
    }
    await window.loadFile(rendererIndex);
}
function createWindow() {
    mainWindow = new BrowserWindow({
        backgroundColor: "#f8fafc",
        height: 900,
        minHeight: 680,
        minWidth: 1040,
        show: false,
        title: "HCode",
        titleBarStyle: process.platform === "darwin" ? "hiddenInset" : "hidden",
        webPreferences: {
            contextIsolation: true,
            nodeIntegration: false,
            preload: join(__dirname, "preload.js"),
            sandbox: false,
        },
        width: 1440,
    });
    mainWindow.once("ready-to-show", () => {
        mainWindow?.show();
    });
    mainWindow.on("closed", () => {
        mainWindow = null;
    });
    void loadRenderer(mainWindow).catch((error) => {
        console.error(`[hcode-desktop] failed to load renderer: ${error instanceof Error ? error.message : String(error)}`);
    });
}
ipcMain.handle("hcode:getAppServerWsUrl", () => appServerWsUrl);
ipcMain.handle("hcode:getRuntimeInfo", () => ({
    appServerManaged: shouldManageAppServer,
    appServerWsUrl,
    platform: process.platform,
}));
app.whenReady().then(() => {
    startAppServer();
    createWindow();
    app.on("activate", () => {
        if (BrowserWindow.getAllWindows().length === 0) {
            createWindow();
        }
    });
});
app.on("window-all-closed", () => {
    if (process.platform !== "darwin") {
        app.quit();
    }
});
app.on("before-quit", () => {
    stopAppServer();
});
