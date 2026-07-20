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
exports.AppServerSupervisor = void 0;
const electron_1 = require("electron");
const crypto_1 = require("crypto");
const child_process_1 = require("child_process");
const fs_1 = require("fs");
const path = __importStar(require("path"));
const MAX_RESTARTS = 5;
const RESTART_WINDOW_MS = 5 * 60_000;
const GRACEFUL_STOP_TIMEOUT_MS = 5_000;
function validateRuntimeListenUrl(value) {
    let url;
    try {
        url = new URL(value);
    }
    catch {
        throw new Error('Runtime listen URL is invalid');
    }
    const host = url.hostname.toLowerCase();
    const loopbackHosts = new Set(['127.0.0.1', '[::1]', 'localhost']);
    if ((url.protocol !== 'ws:' && url.protocol !== 'wss:') || !loopbackHosts.has(host) || url.username || url.password || url.search || url.hash) {
        throw new Error('Runtime listen URL must be a credential-free loopback ws:// or wss:// endpoint');
    }
    return url.toString();
}
function packagedRuntime(logger) {
    const root = path.join(process.resourcesPath, 'runtime');
    const manifestPath = path.join(root, 'runtime-manifest.json');
    const manifest = JSON.parse((0, fs_1.readFileSync)(manifestPath, 'utf8'));
    if (manifest.schemaVersion !== 2 || manifest.platform !== process.platform || manifest.arch !== process.arch) {
        throw new Error(`Packaged runtime mismatch: ${manifest.platform}/${manifest.arch}, desktop is ${process.platform}/${process.arch}`);
    }
    const executable = path.resolve(root, manifest.executable);
    if (!executable.startsWith(`${path.resolve(root)}${path.sep}`) || !(0, fs_1.existsSync)(executable)) {
        throw new Error('Packaged runtime executable is missing or outside resources/runtime');
    }
    const digest = (0, crypto_1.createHash)('sha256').update((0, fs_1.readFileSync)(executable)).digest('hex');
    if (!/^[a-f0-9]{64}$/.test(manifest.sha256) || digest !== manifest.sha256) {
        throw new Error('Packaged runtime checksum does not match runtime-manifest.json');
    }
    logger.info('Resolved packaged runtime', { version: manifest.version, platform: manifest.platform, arch: manifest.arch });
    return executable;
}
function developmentRuntime() {
    if (process.env.HCODE_CODEX_BIN)
        return path.resolve(process.env.HCODE_CODEX_BIN);
    const executable = process.platform === 'win32' ? 'codex.exe' : 'codex';
    return path.resolve(__dirname, '../../../../target/debug', executable);
}
class AppServerSupervisor {
    wsUrl;
    logger;
    onStatus;
    child = null;
    stopping = false;
    restartTimer = null;
    restartTimes = [];
    statusValue = { state: 'stopped', restartCount: 0 };
    constructor(wsUrl, logger, onStatus) {
        this.wsUrl = wsUrl;
        this.logger = logger;
        this.onStatus = onStatus;
    }
    status() {
        return { ...this.statusValue };
    }
    start() {
        if (this.child || this.statusValue.state === 'starting')
            return;
        this.stopping = false;
        this.setStatus({ state: this.restartTimes.length ? 'restarting' : 'starting' });
        try {
            const executable = electron_1.app.isPackaged ? packagedRuntime(this.logger) : developmentRuntime();
            const listenUrl = validateRuntimeListenUrl(this.wsUrl);
            if (!(0, fs_1.existsSync)(executable))
                throw new Error(`Runtime executable not found: ${executable}`);
            const child = (0, child_process_1.spawn)(executable, ['app-server', '--listen', listenUrl], {
                stdio: ['ignore', 'pipe', 'pipe'],
                shell: false,
                windowsHide: true,
                env: { ...process.env, HCODE_DESKTOP_PARENT_PID: String(process.pid) },
            });
            this.child = child;
            child.stdout.setEncoding('utf8');
            child.stderr.setEncoding('utf8');
            child.stdout.on('data', (data) => this.logger.info('app-server stdout', data.trimEnd()));
            child.stderr.on('data', (data) => this.logger.warn('app-server stderr', data.trimEnd()));
            child.once('spawn', () => {
                if (this.child === child)
                    this.setStatus({ state: 'running', pid: child.pid, lastError: undefined });
            });
            child.once('error', (error) => {
                if (this.child !== child)
                    return;
                this.logger.error('app-server spawn failed', error);
                this.child = null;
                this.scheduleRestart(undefined, error.message);
            });
            child.once('exit', (code, signal) => {
                if (this.child !== child)
                    return;
                this.child = null;
                this.logger.warn('app-server exited', { code, signal, expected: this.stopping });
                if (this.stopping)
                    this.setStatus({ state: 'stopped', pid: undefined, lastExitCode: code });
                else
                    this.scheduleRestart(code, signal ? `terminated by ${signal}` : undefined);
            });
        }
        catch (error) {
            this.logger.error('Unable to start app-server', error);
            this.scheduleRestart(undefined, error instanceof Error ? error.message : String(error));
        }
    }
    restart() {
        this.stopping = false;
        this.restartTimes = [];
        if (this.restartTimer)
            clearTimeout(this.restartTimer);
        this.restartTimer = null;
        if (this.child) {
            const child = this.child;
            this.child = null;
            this.setStatus({ state: 'starting', pid: undefined, restartCount: 0, lastError: undefined });
            let restarted = false;
            const startNext = () => {
                if (restarted)
                    return;
                restarted = true;
                if (this.restartTimer)
                    clearTimeout(this.restartTimer);
                this.restartTimer = null;
                this.start();
            };
            child.once('exit', startNext);
            child.kill();
            this.restartTimer = setTimeout(() => {
                this.logger.warn('Runtime did not exit within the restart grace period; forcing termination');
                child.kill('SIGKILL');
                this.restartTimer = setTimeout(startNext, 250);
            }, GRACEFUL_STOP_TIMEOUT_MS);
            return;
        }
        this.start();
    }
    stop() {
        this.stopping = true;
        if (this.restartTimer)
            clearTimeout(this.restartTimer);
        this.restartTimer = null;
        const child = this.child;
        this.child = null;
        child?.kill();
        this.setStatus({ state: 'stopped', pid: undefined });
    }
    scheduleRestart(lastExitCode, lastError) {
        const now = Date.now();
        this.restartTimes = this.restartTimes.filter((entry) => now - entry < RESTART_WINDOW_MS);
        if (this.restartTimes.length >= MAX_RESTARTS) {
            this.setStatus({ state: 'failed', pid: undefined, lastExitCode, lastError: lastError ?? 'Runtime repeatedly exited' });
            return;
        }
        this.restartTimes.push(now);
        const delay = Math.min(1_000 * 2 ** (this.restartTimes.length - 1), 30_000);
        this.setStatus({ state: 'restarting', pid: undefined, restartCount: this.restartTimes.length, lastExitCode, lastError });
        this.restartTimer = setTimeout(() => { this.restartTimer = null; this.start(); }, delay);
    }
    setStatus(change) {
        this.statusValue = { ...this.statusValue, ...change };
        this.onStatus(this.status());
    }
}
exports.AppServerSupervisor = AppServerSupervisor;
