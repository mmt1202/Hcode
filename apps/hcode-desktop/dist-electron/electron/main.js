import { app, BrowserWindow, dialog, ipcMain, Menu, Notification, session, shell, Tray } from "electron";
import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { createConnection, createServer } from "node:net";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { startBotGatewayServer } from "./botGatewayServer.js";
import { resolveDesktopAppServerPolicy } from "../src/app-server/desktopAppServerPolicy.js";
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
const appServerPolicy = resolveDesktopAppServerPolicy({
    configuredWsUrl: configuredAppServerWsUrl,
    manageOverride: process.env.HCODE_DESKTOP_MANAGE_APP_SERVER,
});
let appServerWsUrl = appServerPolicy.wsUrl ?? DEFAULT_APP_SERVER_WS_URL;
const rendererDevUrl = process.env.HCODE_DESKTOP_RENDERER_URL;
const shouldManageAppServer = appServerPolicy.manage;
let appServerProcess = null;
let appServerRestartAttempts = 0;
let appServerRestartTimer = null;
let appServerOwnership = "unresolved";
let mainWindow = null;
let tray = null;
let isQuitting = false;
let protocolRegistered = false;
let pendingDeepLinks = [];
let pendingWorkspaceFiles = [];
let botGatewayServer = null;
function automationsPath() {
    return join(app.getPath("userData"), "automations.json");
}
function readAutomations() {
    const path = automationsPath();
    if (!existsSync(path))
        return [];
    try {
        const value = JSON.parse(readFileSync(path, "utf8"));
        return Array.isArray(value)
            ? value.filter((item) => Boolean(item && typeof item === "object"
                && typeof item.id === "string"
                && typeof item.nextRunAt === "number"))
            : [];
    }
    catch (error) {
        console.error(`[hcode-desktop] failed to read automations: ${error instanceof Error ? error.message : String(error)}`);
        return [];
    }
}
function writeAutomations(automations) {
    const path = automationsPath();
    const temporaryPath = `${path}.tmp`;
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(temporaryPath, `${JSON.stringify(automations, null, 2)}\n`, "utf8");
    rmSync(path, { force: true });
    renameSync(temporaryPath, path);
}
function upsertAutomation(draft) {
    const now = Date.now();
    const name = draft.name.trim();
    const cwd = draft.cwd.trim();
    const prompt = draft.prompt.trim();
    if (!name || !cwd || !prompt || !Number.isFinite(draft.nextRunAt)) {
        throw new Error("已安排任务缺少名称、工作区、指令或执行时间");
    }
    const automations = readAutomations();
    const existing = draft.id ? automations.find((item) => item.id === draft.id) : null;
    const automation = {
        cadence: draft.cadence,
        createdAt: existing?.createdAt ?? now,
        cwd,
        enabled: draft.enabled,
        id: existing?.id ?? randomUUID(),
        lastError: existing?.lastError ?? null,
        lastRunAt: existing?.lastRunAt ?? null,
        lastThreadId: existing?.lastThreadId ?? null,
        name,
        nextRunAt: draft.nextRunAt,
        prompt,
        updatedAt: now,
    };
    writeAutomations([automation, ...automations.filter((item) => item.id !== automation.id)]);
    return automation;
}
function updateAutomationRun(update) {
    const automations = readAutomations();
    const current = automations.find((item) => item.id === update.id);
    if (!current)
        throw new Error("已安排任务不存在");
    const automation = { ...current, ...update, updatedAt: Date.now() };
    writeAutomations(automations.map((item) => item.id === update.id ? automation : item));
    return automation;
}
function botSessionsPath() {
    return join(app.getPath("userData"), "bot-sessions.json");
}
function readBotSessions() {
    const path = botSessionsPath();
    if (!existsSync(path))
        return [];
    try {
        const value = JSON.parse(readFileSync(path, "utf8"));
        return Array.isArray(value)
            ? value.filter((item) => Boolean(item && typeof item === "object"
                && typeof item.conversationId === "string"
                && typeof item.threadId === "string"))
            : [];
    }
    catch (error) {
        console.error(`[hcode-desktop] failed to read bot sessions: ${error instanceof Error ? error.message : String(error)}`);
        return [];
    }
}
function writeBotSessions(sessions) {
    const path = botSessionsPath();
    const temporaryPath = `${path}.tmp`;
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(temporaryPath, `${JSON.stringify(sessions, null, 2)}\n`, "utf8");
    rmSync(path, { force: true });
    renameSync(temporaryPath, path);
}
function normalizeGatewayUrl(baseUrl) {
    const url = new URL(baseUrl.trim());
    if (url.protocol !== "https:" && url.protocol !== "http:") {
        throw new Error("Bot 控制服务只支持 HTTP 或 HTTPS");
    }
    if (url.protocol === "http:" && !["127.0.0.1", "::1", "localhost"].includes(url.hostname)) {
        throw new Error("远程 Bot 控制服务必须使用 HTTPS");
    }
    return url;
}
async function fetchBotGateway(pathname, baseUrl, init) {
    const url = normalizeGatewayUrl(baseUrl);
    url.pathname = `${url.pathname.replace(/\/$/, "")}${pathname}`;
    const localGateway = ["127.0.0.1", "::1", "localhost"].includes(url.hostname);
    const localGatewayToken = localGateway ? process.env.HCODE_BOT_GATEWAY_TOKEN : undefined;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15_000);
    try {
        const response = await fetch(url, {
            ...init,
            headers: {
                "content-type": "application/json",
                ...(localGatewayToken ? { authorization: `Bearer ${localGatewayToken}` } : {}),
                ...init?.headers,
            },
            signal: controller.signal,
        });
        if (!response.ok) {
            throw new Error(`Bot 控制服务返回 HTTP ${response.status}`);
        }
        return response;
    }
    finally {
        clearTimeout(timeout);
    }
}
async function pullBotGatewayMessages(request) {
    const response = await fetchBotGateway("/v1/hcode/messages/pull", request.baseUrl, {
        body: JSON.stringify({ cursor: request.cursor ?? null, limit: Math.min(Math.max(request.limit ?? 10, 1), 50) }),
        method: "POST",
    });
    const value = await response.json();
    const messages = Array.isArray(value.messages)
        ? value.messages.filter((item) => Boolean(item && typeof item === "object"
            && typeof item.id === "string"
            && typeof item.conversationId === "string"
            && typeof item.senderId === "string"
            && typeof item.text === "string"
            && ["qq", "weChat", "feishu"].includes(item.platform)))
        : [];
    return { cursor: typeof value.cursor === "string" ? value.cursor : null, messages };
}
async function readBotGatewayHealth(baseUrl) {
    const response = await fetchBotGateway("/v1/hcode/health", baseUrl);
    const value = await response.json();
    return {
        connected: value.connected === true,
        gatewayVersion: typeof value.gatewayVersion === "string" ? value.gatewayVersion : null,
        platforms: Array.isArray(value.platforms)
            ? value.platforms.filter((platform) => typeof platform === "string" && ["qq", "weChat", "feishu"].includes(platform))
            : [],
    };
}
async function replyToBotGateway(request) {
    const response = await fetchBotGateway("/v1/hcode/messages/reply", request.baseUrl, {
        body: JSON.stringify({
            error: request.error ?? null,
            messageId: request.messageId,
            platform: request.platform,
            status: request.status,
            text: request.text ?? null,
            threadId: request.threadId,
            turnId: request.turnId,
        }),
        method: "POST",
    });
    return response.json().catch(() => ({ accepted: true }));
}
const allowMultipleInstances = process.env.HCODE_DESKTOP_ALLOW_MULTIPLE_INSTANCES === "1";
const singleInstanceLock = allowMultipleInstances || app.requestSingleInstanceLock();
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
function hcodeSkillsRoot() {
    return app.isPackaged
        ? join(process.resourcesPath, "skills", "hcode")
        : join(__dirname, "..", "..", "..", "..", "skills", "hcode");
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
    process.stdout.write(`[hcode-desktop] startAppServer called, manage=${appServerPolicy.manage}, wsUrl=${appServerWsUrl}\n`);
    if (appServerPolicy.reuseConfiguredServer && await probeTcpConnection(appServerWsUrl)) {
        appServerOwnership = "external";
        console.log(`[hcode-desktop] using existing app-server at ${appServerWsUrl}`);
        return;
    }
    if (!shouldManageAppServer) {
        appServerOwnership = "unavailable";
        process.stdout.write(`[hcode-desktop] not managing app-server\n`);
        return;
    }
    if (appServerProcess) {
        return;
    }
    if (appServerPolicy.wsUrl === null) {
        appServerWsUrl = await allocateLoopbackWebSocketUrl();
    }
    else if (await probeTcpConnection(appServerWsUrl)) {
        appServerOwnership = "unavailable";
        console.error(`[hcode-desktop] managed app-server URL is already in use: ${appServerWsUrl}`);
        return;
    }
    const runtimeCommand = appServerCommand();
    process.stdout.write(`[hcode-desktop] spawning app-server: ${runtimeCommand.command} app-server --listen ${appServerWsUrl} (source=${runtimeCommand.source})\n`);
    const child = spawn(runtimeCommand.command, ["app-server", "--listen", appServerWsUrl], {
        env: {
            ...process.env,
            RUST_MIN_STACK: process.env.RUST_MIN_STACK ?? "16777216",
        },
        shell: process.platform === "win32" && !existsSync(runtimeCommand.command),
        stdio: ["ignore", "pipe", "pipe"],
        windowsHide: true,
    });
    appServerProcess = child;
    appServerOwnership = "owned";
    child.stdout?.on("data", (data) => process.stdout.write(`[app-server stdout] ${data}`));
    child.stderr?.on("data", (data) => process.stderr.write(`[app-server stderr] ${data}`));
    const stableTimer = setTimeout(() => {
        if (appServerProcess === child)
            appServerRestartAttempts = 0;
    }, 30_000);
    stableTimer.unref();
    child.on("error", (error) => {
        appServerOwnership = "unavailable";
        console.error(`[hcode-desktop] failed to start app-server: ${error.message}`);
    });
    child.on("exit", (code, signal) => {
        clearTimeout(stableTimer);
        console.log(`[hcode-desktop] app-server exited code=${code ?? "null"} signal=${signal ?? "null"}`);
        if (appServerProcess === child)
            appServerProcess = null;
        if (!isQuitting) {
            appServerOwnership = "unavailable";
            const delay = Math.min(500 * (2 ** appServerRestartAttempts), 8_000);
            appServerRestartAttempts += 1;
            if (appServerRestartTimer)
                clearTimeout(appServerRestartTimer);
            appServerRestartTimer = setTimeout(() => {
                appServerRestartTimer = null;
                void startAppServer().catch((error) => {
                    console.error(`[hcode-desktop] failed to restart app-server: ${error instanceof Error ? error.message : String(error)}`);
                });
            }, delay);
            appServerRestartTimer.unref();
        }
    });
}
function stopAppServer() {
    if (appServerRestartTimer) {
        clearTimeout(appServerRestartTimer);
        appServerRestartTimer = null;
    }
    if (!appServerProcess) {
        return;
    }
    appServerProcess.kill();
    appServerProcess = null;
}
function allocateLoopbackWebSocketUrl() {
    return new Promise((resolve, reject) => {
        const server = createServer();
        server.unref();
        server.once("error", reject);
        server.listen({ exclusive: true, host: "127.0.0.1", port: 0 }, () => {
            const address = server.address();
            if (!address || typeof address === "string") {
                server.close();
                reject(new Error("Unable to allocate a loopback app-server port"));
                return;
            }
            server.close((error) => {
                if (error) {
                    reject(error);
                    return;
                }
                resolve(`ws://127.0.0.1:${address.port}`);
            });
        });
    });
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
    const expectedHost = endpoint.host.toLowerCase();
    // Chromium's WebSocket request matching has changed across Electron
    // versions, and a ws:// URLPattern did not reliably capture file://
    // renderer handshakes. Observe all requests, then narrowly mutate only the
    // managed loopback WebSocket endpoint.
    session.defaultSession.webRequest.onBeforeSendHeaders({ urls: ["<all_urls>"] }, (details, callback) => {
        const requestHeaders = { ...details.requestHeaders };
        let requestUrl = null;
        try {
            requestUrl = new URL(details.url);
        }
        catch {
            callback({ requestHeaders });
            return;
        }
        if (!["ws:", "wss:"].includes(requestUrl.protocol)
            || requestUrl.host.toLowerCase() !== expectedHost) {
            callback({ requestHeaders });
            return;
        }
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
    const notification = new Notification({ body, title });
    notification.on("click", focusMainWindow);
    notification.show();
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
                { type: "separator" },
                { accelerator: "CmdOrCtrl+Shift+P", click: () => sendMenuCommand("commandPalette"), label: "命令面板" },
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
ipcMain.handle("hcode:automationList", () => readAutomations().sort((left, right) => left.nextRunAt - right.nextRunAt));
ipcMain.handle("hcode:automationUpsert", (_event, draft) => upsertAutomation(draft));
ipcMain.handle("hcode:automationRemove", (_event, id) => {
    const automations = readAutomations();
    writeAutomations(automations.filter((item) => item.id !== id));
    return { removed: automations.some((item) => item.id === id) };
});
ipcMain.handle("hcode:automationUpdateRun", (_event, update) => updateAutomationRun(update));
ipcMain.handle("hcode:botGatewayPull", (_event, request) => pullBotGatewayMessages(request));
ipcMain.handle("hcode:botGatewayHealth", (_event, baseUrl) => readBotGatewayHealth(baseUrl));
ipcMain.handle("hcode:botGatewayReply", (_event, request) => replyToBotGateway(request));
ipcMain.handle("hcode:botSessionList", () => readBotSessions());
ipcMain.handle("hcode:botSessionUpsert", (_event, session) => {
    const sessions = readBotSessions();
    const next = { ...session, updatedAt: Date.now() };
    writeBotSessions([
        next,
        ...sessions.filter((item) => item.platform !== next.platform || item.conversationId !== next.conversationId),
    ]);
    return next;
});
ipcMain.handle("hcode:selectWorkspaceDirectory", async () => selectWorkspaceDirectory());
ipcMain.handle("hcode:selectComposerFiles", async () => selectComposerFiles());
ipcMain.handle("hcode:openPath", async (_event, path) => ({ error: (await shell.openPath(path)) || null }));
ipcMain.handle("hcode:openExternal", async (_event, url) => {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:")
        throw new Error("只允许打开 HTTP(S) 地址");
    await shell.openExternal(parsed.toString());
});
ipcMain.handle("hcode:showItemInFolder", (_event, path) => shell.showItemInFolder(path));
ipcMain.handle("hcode:saveClipboardFile", (_event, name, bytes) => {
    const directory = join(app.getPath("userData"), "composer-attachments");
    mkdirSync(directory, { recursive: true });
    const safeName = name.replace(/[^a-zA-Z0-9._-]/g, "_") || "clipboard.bin";
    const path = join(directory, `${Date.now()}-${randomUUID()}-${safeName}`);
    writeFileSync(path, Buffer.from(bytes));
    return path;
});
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
        hcodeSkillsRoot: hcodeSkillsRoot(),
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
    recordDeepLinks(collectDeepLinks(process.argv));
    recordWorkspaceFiles(collectWorkspaceFiles(process.argv));
    botGatewayServer = startBotGatewayServer(app.getPath("userData"));
    await startAppServer();
    installAppServerWebSocketHeaderPolicy();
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
    botGatewayServer?.close();
    botGatewayServer = null;
    stopAppServer();
});
