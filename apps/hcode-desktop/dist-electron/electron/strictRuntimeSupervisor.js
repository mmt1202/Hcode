import { app, BrowserWindow } from "electron";
import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { createServer, createConnection } from "node:net";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
const __dirname = dirname(fileURLToPath(import.meta.url));
const RESTART_WINDOW_MS = 5 * 60_000;
const MAX_RESTARTS = 5;
const MAX_BACKOFF_MS = 8_000;
const STARTUP_TIMEOUT_MS = 30_000;
let child = null;
let stopping = false;
let restartTimer = null;
let restartTimes = [];
const intentionalStops = new WeakSet();
let state = {
    phase: "idle",
    wsUrl: null,
    pid: null,
    runtimePath: null,
    manifestPath: null,
    restartCountInWindow: 0,
    lastError: null,
    lastExit: null,
    integrity: null,
};
function publish() {
    const payload = { type: "strict-runtime-supervisor", at: Date.now(), state: getStrictRuntimeSupervisorState() };
    for (const window of BrowserWindow.getAllWindows()) {
        if (!window.isDestroyed())
            window.webContents.send("hcode:runtimeEvent", payload);
    }
}
function setState(patch) {
    state = { ...state, ...patch };
    publish();
}
function runtimeName() { return process.platform === "win32" ? "hcode.exe" : "hcode"; }
function runtimePlatformDir() { return `${process.platform}-${process.arch}`; }
function resourcesBinRoot() { return app.isPackaged ? join(process.resourcesPath, "bin") : join(__dirname, "..", "..", "resources", "bin"); }
function manifestPath() { return join(resourcesBinRoot(), "runtime-manifest.json"); }
function stagedRuntimePath() { return join(resourcesBinRoot(), runtimePlatformDir(), runtimeName()); }
function sha256(path) {
    const hash = createHash("sha256");
    hash.update(readFileSync(path));
    return hash.digest("hex");
}
function verifyStagedRuntime(runtimePath, pathToManifest) {
    const issues = [];
    if (!existsSync(runtimePath))
        return { valid: false, issues: [`Runtime 不存在：${runtimePath}`], sha256: null, expectedSha256: null };
    const actual = sha256(runtimePath);
    if (!existsSync(pathToManifest))
        return { valid: false, issues: [`Manifest 不存在：${pathToManifest}`], sha256: actual, expectedSha256: null };
    let manifest;
    try {
        manifest = JSON.parse(readFileSync(pathToManifest, "utf8"));
    }
    catch (error) {
        return { valid: false, issues: [`Manifest 解析失败：${error instanceof Error ? error.message : String(error)}`], sha256: actual, expectedSha256: null };
    }
    if (manifest.schemaVersion !== 2)
        issues.push(`Manifest schema 必须为 2，实际为 ${String(manifest.schemaVersion)}`);
    if (manifest.platform !== process.platform)
        issues.push(`平台不匹配：${String(manifest.platform)} != ${process.platform}`);
    if (manifest.arch !== process.arch)
        issues.push(`架构不匹配：${String(manifest.arch)} != ${process.arch}`);
    if (!manifest.binaries?.includes(runtimeName()))
        issues.push(`Manifest 未列出 ${runtimeName()}`);
    const expected = manifest.hashes?.[runtimeName()] ?? null;
    if (!expected)
        issues.push(`Manifest 缺少 ${runtimeName()} SHA-256`);
    else if (expected.toLowerCase() !== actual.toLowerCase())
        issues.push(`Runtime SHA-256 不匹配：expected=${expected} actual=${actual}`);
    return { valid: issues.length === 0, issues, sha256: actual, expectedSha256: expected };
}
function externalWebSocketUrl(value) {
    const url = new URL(value);
    if (!["ws:", "wss:"].includes(url.protocol))
        throw new Error("外部 app-server URL 必须使用 ws:// 或 wss://");
    if (url.username || url.password || url.hash)
        throw new Error("外部 app-server URL 不得包含凭据或片段");
    if (!url.hostname)
        throw new Error("外部 app-server URL 缺少主机名");
    if (url.pathname !== "/" || url.search)
        throw new Error("app-server URL 不得包含路径或查询参数");
    return url;
}
function webSocketEndpoint(url) {
    return `${url.protocol}//${url.host}`;
}
function loopbackUrl(value) {
    const url = externalWebSocketUrl(value);
    if (url.protocol !== "ws:")
        throw new Error("托管 app-server URL 必须使用 ws://");
    const host = url.hostname.replace(/^\[|\]$/g, "").toLowerCase();
    if (!["127.0.0.1", "localhost", "::1"].includes(host))
        throw new Error("托管 app-server 必须绑定 loopback 地址");
    if (!url.port || !Number.isInteger(Number(url.port)) || Number(url.port) < 1 || Number(url.port) > 65535)
        throw new Error("托管 app-server URL 必须包含有效端口");
    if (url.search)
        throw new Error("托管 app-server URL 不得包含查询参数");
    return url;
}
function probe(url, timeoutMs = 350) {
    const endpoint = externalWebSocketUrl(url);
    return new Promise((resolveProbe) => {
        const socket = createConnection({ host: endpoint.hostname, port: Number(endpoint.port || (endpoint.protocol === "wss:" ? 443 : 80)) });
        let settled = false;
        const finish = (available) => {
            if (settled)
                return;
            settled = true;
            socket.destroy();
            resolveProbe(available);
        };
        socket.setTimeout(timeoutMs);
        socket.once("connect", () => finish(true));
        socket.once("error", () => finish(false));
        socket.once("timeout", () => finish(false));
    });
}
function allocateLoopbackUrl() {
    return new Promise((resolveUrl, reject) => {
        const server = createServer();
        server.unref();
        server.once("error", reject);
        server.listen({ host: "127.0.0.1", port: 0, exclusive: true }, () => {
            const address = server.address();
            if (!address || typeof address === "string") {
                server.close();
                reject(new Error("无法分配 loopback app-server 端口"));
                return;
            }
            server.close((error) => error ? reject(error) : resolveUrl(`ws://127.0.0.1:${address.port}`));
        });
    });
}
async function waitUntilReady(url, spawned, startupError, timeoutMs = STARTUP_TIMEOUT_MS) {
    const started = Date.now();
    while (Date.now() - started < timeoutMs) {
        const error = startupError();
        if (error)
            throw error;
        if (spawned.exitCode !== null || spawned.signalCode !== null)
            throw new Error(`app-server 在就绪前退出：code=${spawned.exitCode} signal=${spawned.signalCode}`);
        if (await probe(url, 250))
            return;
        await new Promise((resolveDelay) => setTimeout(resolveDelay, 250));
    }
    throw new Error(`等待 app-server 启动超时：${url}`);
}
function runtimeCommand() {
    const configured = process.env.HCODE_CLI ?? process.env.HCODE_CODEX_CLI;
    if (configured)
        return { command: configured, staged: false };
    const staged = stagedRuntimePath();
    if (existsSync(staged))
        return { command: staged, staged: true };
    return { command: "hcode", staged: false };
}
function trimRestartWindow(now = Date.now()) {
    restartTimes = restartTimes.filter((at) => now - at < RESTART_WINDOW_MS);
    state.restartCountInWindow = restartTimes.length;
}
function scheduleRestart() {
    if (stopping || restartTimer)
        return;
    trimRestartWindow();
    if (restartTimes.length >= MAX_RESTARTS) {
        setState({ phase: "failed", lastError: `Runtime 在 5 分钟内重启达到 ${MAX_RESTARTS} 次，已停止自动重启`, pid: null });
        return;
    }
    restartTimes.push(Date.now());
    const delay = Math.min(MAX_BACKOFF_MS, 500 * 2 ** Math.max(0, restartTimes.length - 1));
    setState({ phase: "backoff", restartCountInWindow: restartTimes.length });
    restartTimer = setTimeout(() => {
        restartTimer = null;
        void spawnRuntime().catch((error) => {
            setState({ lastError: error instanceof Error ? error.message : String(error), pid: null });
            scheduleRestart();
        });
    }, delay);
    restartTimer.unref();
}
async function spawnRuntime() {
    if (child || stopping || !state.wsUrl)
        return;
    if (await probe(state.wsUrl))
        throw new Error(`托管 app-server 端口已被占用：${state.wsUrl}`);
    const command = runtimeCommand();
    const pathToManifest = manifestPath();
    const integrity = command.staged ? verifyStagedRuntime(command.command, pathToManifest) : null;
    if (integrity && !integrity.valid)
        throw new Error(`Runtime 完整性校验失败：${integrity.issues.join("；")}`);
    setState({ phase: "starting", runtimePath: command.command, manifestPath: command.staged ? pathToManifest : null, integrity, lastError: null });
    const spawned = spawn(command.command, ["app-server", "--listen", state.wsUrl], {
        env: {
            ...process.env,
            // thread/list currently exceeds Tokio's 2 MiB Windows worker-stack
            // default while materializing the desktop task index.
            RUST_MIN_STACK: process.env.RUST_MIN_STACK ?? "16777216",
            HCODE_DESKTOP_PARENT_PID: String(process.pid),
            HCODE_DESKTOP_RUNTIME_OWNERSHIP: "strict-supervisor",
        },
        shell: process.platform === "win32" && !existsSync(command.command),
        stdio: ["ignore", "pipe", "pipe"],
        windowsHide: true,
    });
    child = spawned;
    spawned.stdout?.on("data", (data) => process.stdout.write(`[strict app-server stdout] ${data}`));
    spawned.stderr?.on("data", (data) => process.stderr.write(`[strict app-server stderr] ${data}`));
    let launchError = null;
    setState({ pid: spawned.pid ?? null });
    spawned.once("error", (error) => {
        launchError = error;
        if (child === spawned)
            child = null;
        setState({ pid: null, lastError: error.message });
    });
    spawned.once("exit", (code, signal) => {
        if (child === spawned)
            child = null;
        setState({ pid: null, lastExit: { code, signal, at: Date.now() } });
        const intentional = intentionalStops.has(spawned);
        intentionalStops.delete(spawned);
        if (!stopping && !intentional)
            scheduleRestart();
    });
    try {
        await waitUntilReady(state.wsUrl, spawned, () => launchError);
        trimRestartWindow();
        setState({ phase: "running", pid: spawned.pid ?? null, restartCountInWindow: restartTimes.length });
    }
    catch (error) {
        intentionalStops.add(spawned);
        if (!spawned.killed)
            spawned.kill();
        if (child === spawned)
            child = null;
        throw error;
    }
}
async function terminateCurrentRuntime() {
    const current = child;
    child = null;
    if (!current || current.killed || current.exitCode !== null || current.signalCode !== null)
        return;
    intentionalStops.add(current);
    await new Promise((resolveStop) => {
        const timer = setTimeout(resolveStop, 5_000);
        current.once("exit", () => { clearTimeout(timer); resolveStop(); });
        current.kill();
    });
    if (state.wsUrl) {
        const started = Date.now();
        while (Date.now() - started < 5_000 && await probe(state.wsUrl, 150))
            await new Promise((resolveDelay) => setTimeout(resolveDelay, 100));
    }
}
async function startManagedAndWait() {
    try {
        await spawnRuntime();
    }
    catch (error) {
        setState({ lastError: error instanceof Error ? error.message : String(error), pid: null });
        scheduleRestart();
    }
    const started = Date.now();
    while (Date.now() - started < 60_000) {
        if (state.phase === "running")
            return;
        if (state.phase === "failed")
            throw new Error(state.lastError ?? "Runtime 自动恢复失败");
        await new Promise((resolveDelay) => setTimeout(resolveDelay, 250));
    }
    throw new Error(state.lastError ?? "Runtime 在恢复窗口内未能启动");
}
export function getStrictRuntimeSupervisorState() {
    trimRestartWindow();
    return { ...state, integrity: state.integrity ? { ...state.integrity, issues: [...state.integrity.issues] } : null };
}
export async function restartStrictRuntime() {
    if (state.phase === "external")
        throw new Error("当前连接使用外部 app-server，桌面 Supervisor 无权重启");
    if (restartTimer) {
        clearTimeout(restartTimer);
        restartTimer = null;
    }
    restartTimes = [];
    await terminateCurrentRuntime();
    setState({ phase: "idle", pid: null, restartCountInWindow: 0, lastError: null });
    await startManagedAndWait();
    return getStrictRuntimeSupervisorState();
}
export async function prepareStrictRuntimeSupervisor() {
    const configured = process.env.HCODE_APP_SERVER_WS_URL ?? process.env.VITE_HCODE_APP_SERVER_WS_URL ?? null;
    const manageOverride = process.env.HCODE_DESKTOP_MANAGE_APP_SERVER;
    const shouldManage = manageOverride === undefined ? configured === null : manageOverride !== "0";
    if (!shouldManage && configured) {
        const url = webSocketEndpoint(externalWebSocketUrl(configured));
        setState({ phase: "external", wsUrl: url, lastError: null });
        return getStrictRuntimeSupervisorState();
    }
    const url = configured
        ? webSocketEndpoint(loopbackUrl(configured))
        : await allocateLoopbackUrl();
    state.wsUrl = url;
    process.env.HCODE_APP_SERVER_WS_URL = url;
    process.env.HCODE_DESKTOP_MANAGE_APP_SERVER = "0";
    await startManagedAndWait();
    app.once("before-quit", () => {
        stopping = true;
        if (restartTimer)
            clearTimeout(restartTimer);
        restartTimer = null;
        const current = child;
        child = null;
        if (current && !current.killed) {
            intentionalStops.add(current);
            current.kill();
        }
        setState({ phase: "stopped", pid: null });
    });
    return getStrictRuntimeSupervisorState();
}
