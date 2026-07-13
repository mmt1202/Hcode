import { app, BrowserWindow, dialog, ipcMain, Menu, Notification, session, shell, Tray } from "electron";
import { spawn } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { createConnection } from "node:net";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const HCODE_APP_ID = "dev.hcode.desktop";
const HCODE_PROTOCOL = "hcode";
const HCODE_MENU_CHANNEL = "hcode:menuCommand";
const HCODE_OPEN_FILE_CHANNEL = "hcode:openFile";
const DEFAULT_APP_SERVER_WS_URL = "ws://127.0.0.1:4222";
const configuredAppServerWsUrl = process.env.HCODE_APP_SERVER_WS_URL
    ?? process.env.VITE_HCODE_APP_SERVER_WS_URL
    ?? null;
const appServerWsUrl = configuredAppServerWsUrl ?? DEFAULT_APP_SERVER_WS_URL;
const rendererDevUrl = process.env.HCODE_DESKTOP_RENDERER_URL;
const shouldManageAppServer = process.env.HCODE_DESKTOP_MANAGE_APP_SERVER === undefined
    ? configuredAppServerWsUrl === null
    : process.env.HCODE_DESKTOP_MANAGE_APP_SERVER !== "0";
let appServerProcess = null;
let appServerOwnership = "unresolved";
let mainWindow = null;
let tray = null;
let isQuitting = false;
let protocolRegistered = false;
let pendingDeepLinks = [];
let pendingWorkspaceFiles = [];
const singleInstanceLock = app.requestSingleInstanceLock();
if (!singleInstanceLock) {
    app.quit();
}
function shouldStartDesktop() {
    return singleInstanceLock;
}
function hcodeExecutableName() {
    return process.platform === "win32" ? "hcode.exe" : "hcode";
}
function platformRuntimeDir() {
    return `${process.platform}-${process.arch}`;
}
function packagedHcodeRuntimePath() {
    return join(process.resourcesPath, "bin", platformRuntimeDir(), hcodeExecutableName());
}
function packagedRuntimeManifestPath() {
    return join(process.resourcesPath, "bin", "runtime-manifest.json");
}
function developmentHcodeRuntimePath() {
    return join(__dirname, "..", "..", "resources", "bin", platformRuntimeDir(), hcodeExecutableName());
}
function developmentRuntimeManifestPath() {
    return join(__dirname, "..", "..", "resources", "bin", "runtime-manifest.json");
}
function rendererDistPath() {
    return join(__dirname, "..", "..", "dist");
}
function rendererIndexPath() {
    return join(rendererDistPath(), "index.html");
}
function hcodeIconPath() {
    return app.isPackaged
        ? join(process.resourcesPath, "brand", "hcode-mark.png")
        : join(__dirname, "..", "..", "public", "hcode-mark.png");
}
function runtimeManifestPath() {
    return app.isPackaged ? packagedRuntimeManifestPath() : developmentRuntimeManifestPath();
}
function readRuntimeManifest() {
    const manifestPath = runtimeManifestPath();
    if (!existsSync(manifestPath)) {
        return null;
    }
    try {
        return JSON.parse(readFileSync(manifestPath, "utf8"));
    }
    catch (error) {
        console.error(`[hcode-desktop] failed to read runtime manifest: ${error instanceof Error ? error.message : String(error)}`);
        return null;
    }
}
function appServerCommand() {
    const configured = process.env.HCODE_CLI ?? process.env.HCODE_CODEX_CLI;
    if (configured) {
        return { command: configured, source: "env" };
    }
    const packaged = packagedHcodeRuntimePath();
    if (app.isPackaged && existsSync(packaged)) {
        return { command: packaged, source: "packaged" };
    }
    const development = developmentHcodeRuntimePath();
    if (!app.isPackaged && existsSync(development)) {
        return { command: development, source: "development" };
    }
    return { command: "hcode", source: "path" };
}
async function startAppServer() {
    if (await probeTcpConnection(appServerWsUrl)) {
        appServerOwnership = "external";
        console.log(`[hcode-desktop] using existing app-server at ${appServerWsUrl}`);
        return;
    }
    if (!shouldManageAppServer) {
        appServerOwnership = "unavailable";
        return;
    }
    if (appServerProcess) {
        return;
    }
    const runtimeCommand = appServerCommand();
    appServerProcess = spawn(runtimeCommand.command, ["app-server", "--listen", appServerWsUrl], {
        env: process.env,
        shell: process.platform === "win32" && !existsSync(runtimeCommand.command),
        stdio: "ignore",
        windowsHide: true,
    });
    appServerOwnership = "owned";
    appServerProcess.on("error", (error) => {
        appServerOwnership = "unavailable";
        console.error(`[hcode-desktop] failed to start app-server: ${error.message}`);
    });
    appServerProcess.on("exit", (code, signal) => {
        console.log(`[hcode-desktop] app-server exited code=${code ?? "null"} signal=${signal ?? "null"}`);
        appServerProcess = null;
        if (!isQuitting) {
            appServerOwnership = "unavailable";
        }
    });
}
function stopAppServer() {
    if (!appServerProcess) {
        return;
    }
    appServerProcess.kill();
    appServerProcess = null;
}
function waitForTcpConnection(url, attempts = 120, delayMs = 250) {
    const endpoint = new URL(url);
    const host = endpoint.hostname;
    const port = Number(endpoint.port);
    return new Promise((resolve, reject) => {
        let attempt = 0;
        function connect() {
            attempt += 1;
            const socket = createConnection({ host, port });
            let settled = false;
            function retry(error) {
                if (settled) {
                    return;
                }
                settled = true;
                socket.destroy();
                if (attempt >= attempts) {
                    reject(error ?? new Error(`Timed out waiting for app-server at ${url}`));
                    return;
                }
                setTimeout(connect, delayMs);
            }
            socket.once("connect", () => {
                if (settled) {
                    return;
                }
                settled = true;
                socket.end();
                resolve();
            });
            socket.once("error", retry);
            socket.setTimeout(delayMs, () => retry(new Error(`Timed out connecting to app-server at ${url}`)));
        }
        connect();
    });
}
function probeTcpConnection(url, timeoutMs = 350) {
    const endpoint = new URL(url);
    return new Promise((resolve) => {
        const socket = createConnection({ host: endpoint.hostname, port: Number(endpoint.port) });
        let settled = false;
        const finish = (available) => {
            if (settled)
                return;
            settled = true;
            socket.destroy();
            resolve(available);
        };
        socket.setTimeout(timeoutMs);
        socket.once("connect", () => finish(true));
        socket.once("error", () => finish(false));
        socket.once("timeout", () => finish(false));
    });
}
async function loadRenderer(window) {
    if (rendererDevUrl) {
        await window.loadURL(rendererDevUrl);
        return;
    }
    const rendererIndex = rendererIndexPath();
    if (!existsSync(rendererIndex)) {
        throw new Error(`Renderer build not found at ${rendererIndex}. Run pnpm --filter @hcode/desktop desktop:build first.`);
    }
    await window.loadFile(rendererIndex);
}
function openExternalIfAllowed(url) {
    try {
        const parsed = new URL(url);
        if (["http:", "https:", "mailto:"].includes(parsed.protocol)) {
            void shell.openExternal(url);
        }
    }
    catch {
        // Ignore malformed external navigation requests.
    }
}
function isRendererNavigationAllowed(url) {
    try {
        const parsed = new URL(url);
        if (rendererDevUrl) {
            return parsed.origin === new URL(rendererDevUrl).origin;
        }
        if (parsed.protocol !== "file:") {
            return false;
        }
        const rendererDistUrl = pathToFileURL(rendererDistPath()).href;
        return parsed.href.startsWith(rendererDistUrl);
    }
    catch {
        return false;
    }
}
function attachWindowNavigationGuards(window) {
    window.webContents.setWindowOpenHandler(({ url }) => {
        openExternalIfAllowed(url);
        return { action: "deny" };
    });
    window.webContents.on("will-navigate", (event, url) => {
        if (isRendererNavigationAllowed(url)) {
            return;
        }
        event.preventDefault();
        openExternalIfAllowed(url);
    });
}
function installAppServerWebSocketHeaderPolicy() {
    const endpoint = new URL(appServerWsUrl);
    const urls = [`${endpoint.protocol}//${endpoint.host}/*`];
    session.defaultSession.webRequest.onBeforeSendHeaders({ urls }, (details, callback) => {
        const requestHeaders = { ...details.requestHeaders };
        for (const name of Object.keys(requestHeaders)) {
            if (name.toLowerCase() === "origin") {
                delete requestHeaders[name];
            }
        }
        callback({ requestHeaders });
    });
}
function focusMainWindow() {
    if (!mainWindow) {
        return;
    }
    if (mainWindow.isMinimized()) {
        mainWindow.restore();
    }
    mainWindow.focus();
}
function normalizeLaunchArg(value) {
    return value.trim().replace(/^"(.*)"$/, "$1");
}
function collectDeepLinks(argv) {
    return argv
        .map(normalizeLaunchArg)
        .filter((value) => value.startsWith(`${HCODE_PROTOCOL}://`));
}
function collectWorkspaceFiles(argv) {
    return argv
        .map(normalizeLaunchArg)
        .filter((value) => value.toLowerCase().endsWith(".hcode"));
}
function uniqueRecentDeepLinks(links) {
    const unique = [];
    for (const link of links) {
        const normalized = link.trim();
        if (!normalized) {
            continue;
        }
        const existingIndex = unique.indexOf(normalized);
        if (existingIndex !== -1) {
            unique.splice(existingIndex, 1);
        }
        unique.push(normalized);
    }
    return unique.slice(-20);
}
function recordDeepLinks(links) {
    const nextLinks = uniqueRecentDeepLinks(links);
    if (nextLinks.length === 0) {
        return;
    }
    pendingDeepLinks = uniqueRecentDeepLinks([...pendingDeepLinks, ...nextLinks]);
    if (mainWindow && !mainWindow.webContents.isDestroyed()) {
        mainWindow.webContents.send("hcode:deepLink", nextLinks);
    }
}
function urlFromWorkspaceFileJson(value) {
    if (!value || typeof value !== "object") {
        return null;
    }
    const record = value;
    if (typeof record.url === "string" && record.url.startsWith(`${HCODE_PROTOCOL}://`)) {
        return record.url;
    }
    if (typeof record.threadId === "string" && record.threadId.trim()) {
        return `${HCODE_PROTOCOL}://thread/${encodeURIComponent(record.threadId.trim())}`;
    }
    const cwd = typeof record.cwd === "string" ? record.cwd.trim() : "";
    const workspace = typeof record.workspace === "string" ? record.workspace.trim() : "";
    const view = typeof record.view === "string" ? record.view.trim() : "";
    if (!cwd && !workspace && !view) {
        return null;
    }
    const params = new URLSearchParams();
    if (cwd || workspace) {
        params.set("cwd", cwd || workspace);
    }
    if (view) {
        params.set("view", view);
    }
    return `${HCODE_PROTOCOL}://workspace?${params.toString()}`;
}
function deepLinkFromWorkspaceFile(filePath) {
    if (!existsSync(filePath)) {
        return null;
    }
    try {
        const content = readFileSync(filePath, "utf8").slice(0, 64 * 1024).trim();
        const directLink = content.match(/hcode:\/\/[^\s"'<>]+/)?.[0] ?? null;
        if (directLink) {
            return directLink;
        }
        return urlFromWorkspaceFileJson(JSON.parse(content));
    }
    catch (error) {
        console.error(`[hcode-desktop] failed to read workspace link ${filePath}: ${error instanceof Error ? error.message : String(error)}`);
        return null;
    }
}
function recordWorkspaceFiles(paths) {
    const nextPaths = uniqueRecentDeepLinks(paths);
    if (nextPaths.length === 0) {
        return;
    }
    pendingWorkspaceFiles = uniqueRecentDeepLinks([...pendingWorkspaceFiles, ...nextPaths]);
    if (mainWindow && !mainWindow.webContents.isDestroyed()) {
        mainWindow.webContents.send(HCODE_OPEN_FILE_CHANNEL, nextPaths);
    }
    const fileDeepLinks = nextPaths
        .map(deepLinkFromWorkspaceFile)
        .filter((link) => Boolean(link));
    if (fileDeepLinks.length > 0) {
        recordDeepLinks(fileDeepLinks);
    }
}
function sendMenuCommand(command) {
    if (!mainWindow || mainWindow.webContents.isDestroyed()) {
        return;
    }
    mainWindow.webContents.send(HCODE_MENU_CHANNEL, command);
}
async function selectWorkspaceDirectory() {
    const options = {
        buttonLabel: "打开工作区",
        properties: ["openDirectory"],
        title: "选择 HCode 工作区",
    };
    const result = await (mainWindow
        ? dialog.showOpenDialog(mainWindow, options)
        : dialog.showOpenDialog(options));
    if (result.canceled || result.filePaths.length === 0) {
        return null;
    }
    return result.filePaths[0] ?? null;
}
async function selectComposerFiles() {
    const options = {
        buttonLabel: "添加到任务",
        properties: ["openFile", "multiSelections"],
        title: "选择要引用的文件",
    };
    const result = await (mainWindow
        ? dialog.showOpenDialog(mainWindow, options)
        : dialog.showOpenDialog(options));
    return result.canceled ? [] : result.filePaths;
}
async function openWorkspaceDirectoryFromMenu() {
    const workspacePath = await selectWorkspaceDirectory();
    if (!workspacePath) {
        return;
    }
    const params = new URLSearchParams({ cwd: workspacePath, view: "projects" });
    recordDeepLinks([`${HCODE_PROTOCOL}://workspace?${params.toString()}`]);
    focusMainWindow();
}
function showNativeNotification(options) {
    const title = options.title?.trim() || "HCode";
    const body = options.body?.trim() || undefined;
    if (!Notification.isSupported()) {
        return { shown: false, supported: false };
    }
    new Notification({ body, title }).show();
    return { shown: true, supported: true };
}
function installApplicationMenu() {
    const template = [
        ...(process.platform === "darwin"
            ? [{
                    label: app.getName(),
                    submenu: [
                        { role: "about" },
                        { type: "separator" },
                        { role: "services" },
                        { type: "separator" },
                        { role: "hide" },
                        { role: "hideOthers" },
                        { role: "unhide" },
                        { type: "separator" },
                        { role: "quit" },
                    ],
                }]
            : []),
        {
            label: "HCode",
            submenu: [
                { accelerator: "CmdOrCtrl+N", click: () => sendMenuCommand("newThread"), label: "新建会话" },
                { accelerator: "CmdOrCtrl+O", click: () => void openWorkspaceDirectoryFromMenu(), label: "打开工作区..." },
                { accelerator: "CmdOrCtrl+R", click: () => sendMenuCommand("refreshRuntime"), label: "刷新运行状态" },
                { type: "separator" },
                { accelerator: "CmdOrCtrl+Comma", click: () => sendMenuCommand("openSettings"), label: "设置" },
                { click: () => sendMenuCommand("openWorkspace"), label: "返回工作区" },
            ],
        },
        {
            label: "视图",
            submenu: [
                { accelerator: "CmdOrCtrl+1", click: () => sendMenuCommand("view:transcript"), label: "对话" },
                { accelerator: "CmdOrCtrl+2", click: () => sendMenuCommand("view:search"), label: "搜索" },
                { accelerator: "CmdOrCtrl+3", click: () => sendMenuCommand("view:files"), label: "文件" },
                { accelerator: "CmdOrCtrl+4", click: () => sendMenuCommand("view:docs"), label: "文档" },
                { accelerator: "CmdOrCtrl+5", click: () => sendMenuCommand("view:usage"), label: "统计" },
                { accelerator: "CmdOrCtrl+6", click: () => sendMenuCommand("view:bots"), label: "机器人" },
                { type: "separator" },
                { role: "toggleDevTools" },
                { role: "resetZoom" },
                { role: "zoomIn" },
                { role: "zoomOut" },
            ],
        },
        {
            label: "窗口",
            submenu: [
                { role: "minimize" },
                { role: "zoom" },
                { type: "separator" },
                { role: "front" },
            ],
        },
    ];
    Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}
function registerAppProtocol() {
    if (app.isPackaged) {
        return app.setAsDefaultProtocolClient(HCODE_PROTOCOL);
    }
    if (process.platform === "win32") {
        return app.setAsDefaultProtocolClient(HCODE_PROTOCOL, process.execPath, process.argv.slice(1));
    }
    return false;
}
function createWindow() {
    mainWindow = new BrowserWindow({
        backgroundColor: "#f8fafc",
        height: 900,
        icon: hcodeIconPath(),
        minHeight: 680,
        minWidth: 1040,
        show: false,
        title: "HCode",
        titleBarStyle: process.platform === "darwin" ? "hiddenInset" : "hidden",
        webPreferences: {
            contextIsolation: true,
            nodeIntegration: false,
            preload: join(__dirname, "preload.cjs"),
            sandbox: true,
        },
        width: 1440,
    });
    attachWindowNavigationGuards(mainWindow);
    mainWindow.once("ready-to-show", () => {
        mainWindow?.show();
    });
    mainWindow.webContents.once("did-finish-load", () => {
        if (pendingDeepLinks.length > 0 && mainWindow && !mainWindow.webContents.isDestroyed()) {
            mainWindow.webContents.send("hcode:deepLink", pendingDeepLinks);
        }
        if (pendingWorkspaceFiles.length > 0 && mainWindow && !mainWindow.webContents.isDestroyed()) {
            mainWindow.webContents.send(HCODE_OPEN_FILE_CHANNEL, pendingWorkspaceFiles);
        }
    });
    mainWindow.on("closed", () => {
        mainWindow = null;
    });
    mainWindow.on("close", (event) => {
        if (isQuitting || process.platform === "darwin") {
            return;
        }
        event.preventDefault();
        mainWindow?.hide();
    });
    void loadRenderer(mainWindow).catch((error) => {
        console.error(`[hcode-desktop] failed to load renderer: ${error instanceof Error ? error.message : String(error)}`);
    });
}
function createTray() {
    if (tray || process.platform === "darwin") {
        return;
    }
    tray = new Tray(hcodeIconPath());
    tray.setToolTip("HCode");
    tray.setContextMenu(Menu.buildFromTemplate([
        { label: "打开 HCode", click: focusMainWindow },
        { type: "separator" },
        { label: "退出", click: () => {
                isQuitting = true;
                app.quit();
            } },
    ]));
    tray.on("double-click", focusMainWindow);
}
ipcMain.handle("hcode:getAppServerWsUrl", () => appServerWsUrl);
ipcMain.handle("hcode:selectWorkspaceDirectory", async () => selectWorkspaceDirectory());
ipcMain.handle("hcode:selectComposerFiles", async () => selectComposerFiles());
ipcMain.handle("hcode:editCommand", (_event, command) => {
    const contents = (BrowserWindow.getFocusedWindow() ?? mainWindow)?.webContents;
    if (!contents)
        return false;
    contents[command]();
    return true;
});
ipcMain.handle("hcode:quit", () => {
    isQuitting = true;
    app.quit();
});
ipcMain.handle("hcode:notify", (_event, options) => showNativeNotification(options));
ipcMain.handle("hcode:windowControl", (_event, action) => {
    const window = BrowserWindow.getFocusedWindow() ?? mainWindow;
    if (!window) {
        return { handled: false, maximized: false };
    }
    if (action === "close") {
        window.close();
        return { handled: true, maximized: false };
    }
    if (action === "minimize") {
        window.minimize();
        return { handled: true, maximized: window.isMaximized() };
    }
    if (window.isMaximized()) {
        window.unmaximize();
    }
    else {
        window.maximize();
    }
    return { handled: true, maximized: window.isMaximized() };
});
ipcMain.handle("hcode:getRuntimeInfo", () => {
    const runtimeCommand = appServerCommand();
    const runtimeManifest = readRuntimeManifest();
    const expectedRuntimePath = app.isPackaged ? packagedHcodeRuntimePath() : developmentHcodeRuntimePath();
    return {
        appId: HCODE_APP_ID,
        appName: app.getName(),
        appVersion: app.getVersion(),
        appServerManaged: shouldManageAppServer,
        appServerOwnership,
        appServerWsUrl,
        appServerProcessId: appServerProcess?.pid ?? null,
        documentsPath: app.getPath("documents"),
        exePath: app.getPath("exe"),
        expectedRuntimePath,
        homePath: app.getPath("home"),
        isPackaged: app.isPackaged,
        logsPath: app.getPath("logs"),
        pendingDeepLinks,
        pendingWorkspaceFiles,
        platform: process.platform,
        processId: process.pid,
        protocol: HCODE_PROTOCOL,
        protocolRegistered,
        runtimeExists: existsSync(expectedRuntimePath),
        runtimeCommand: runtimeCommand.command,
        runtimeCommandSource: runtimeCommand.source,
        runtimeManifest,
        runtimeManifestPath: runtimeManifestPath(),
        runtimePlatformDir: platformRuntimeDir(),
        userDataPath: app.getPath("userData"),
        rendererMode: rendererDevUrl ? "development-url" : "packaged-file",
    };
});
if (shouldStartDesktop()) {
    app.on("second-instance", (_event, argv) => {
        recordDeepLinks(collectDeepLinks(argv));
        recordWorkspaceFiles(collectWorkspaceFiles(argv));
        focusMainWindow();
    });
    app.on("open-url", (event, url) => {
        event.preventDefault();
        recordDeepLinks([url]);
        focusMainWindow();
    });
    app.on("open-file", (event, filePath) => {
        event.preventDefault();
        recordWorkspaceFiles([filePath]);
        focusMainWindow();
    });
}
app.whenReady().then(async () => {
    if (!shouldStartDesktop())
        return;
    app.setName("HCode");
    if (process.platform === "win32") {
        app.setAppUserModelId(HCODE_APP_ID);
    }
    protocolRegistered = registerAppProtocol();
    installApplicationMenu();
    installAppServerWebSocketHeaderPolicy();
    recordDeepLinks(collectDeepLinks(process.argv));
    recordWorkspaceFiles(collectWorkspaceFiles(process.argv));
    await startAppServer();
    if (shouldManageAppServer) {
        await waitForTcpConnection(appServerWsUrl).catch((error) => {
            console.error(`[hcode-desktop] app-server readiness check failed: ${error instanceof Error ? error.message : String(error)}`);
        });
    }
    createWindow();
    createTray();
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
    isQuitting = true;
    stopAppServer();
});
