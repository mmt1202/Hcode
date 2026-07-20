import { app } from 'electron';
import { createHash } from 'crypto';
import { spawn, type ChildProcessByStdio } from 'child_process';
import { existsSync, readFileSync } from 'fs';
import type { Readable } from 'stream';
import { createServer } from 'net';
import * as path from 'path';
import type { HcodeLogger } from './logger.cjs';

export type RuntimeState = 'stopped' | 'starting' | 'running' | 'restarting' | 'failed';

export interface RuntimeStatus {
  state: RuntimeState;
  pid?: number;
  restartCount: number;
  lastExitCode?: number | null;
  lastError?: string;
}

interface RuntimeManifest {
  schemaVersion: number;
  executable: string;
  platform: string;
  arch: string;
  version: string;
  sha256: string;
  listenOwnership: 'desktop-managed';
  appServerTransport: 'websocket-loopback';
}

const MAX_RESTARTS = 5;
const RESTART_WINDOW_MS = 5 * 60_000;
const GRACEFUL_STOP_TIMEOUT_MS = 5_000;

function validateRuntimeListenUrl(value: string): string {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error('Runtime listen URL is invalid');
  }
  const host = url.hostname.toLowerCase();
  const loopbackHosts = new Set(['127.0.0.1', '[::1]', 'localhost']);
  if ((url.protocol !== 'ws:' && url.protocol !== 'wss:') || !loopbackHosts.has(host) || url.username || url.password || url.search || url.hash) {
    throw new Error('Runtime listen URL must be a credential-free loopback ws:// or wss:// endpoint');
  }
  return url.toString();
}

async function assertManagedPortAvailable(value: string): Promise<void> {
  const url = new URL(value);
  const port = Number(url.port);
  const host = url.hostname.startsWith('[') && url.hostname.endsWith(']') ? url.hostname.slice(1, -1) : url.hostname;
  if (!Number.isSafeInteger(port) || port < 1 || port > 65_535) throw new Error('Managed runtime listen URL must include an explicit port');
  await new Promise<void>((resolve, reject) => {
    const server = createServer();
    server.unref();
    server.once('error', (error: NodeJS.ErrnoException) => {
      reject(error.code === 'EADDRINUSE'
        ? new Error(`Managed runtime port ${host}:${port} is already owned by another process`)
        : error);
    });
    server.listen({ host, port, exclusive: true }, () => server.close((error) => error ? reject(error) : resolve()));
  });
}

function packagedRuntime(logger: HcodeLogger): string {
  const root = path.join(process.resourcesPath, 'runtime');
  const manifestPath = path.join(root, 'runtime-manifest.json');
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8')) as RuntimeManifest;
  if (
    manifest.schemaVersion !== 2
    || manifest.platform !== process.platform
    || manifest.arch !== process.arch
    || manifest.listenOwnership !== 'desktop-managed'
    || manifest.appServerTransport !== 'websocket-loopback'
  ) {
    throw new Error(`Packaged runtime mismatch: ${manifest.platform}/${manifest.arch}, desktop is ${process.platform}/${process.arch}`);
  }
  const executable = path.resolve(root, manifest.executable);
  if (!executable.startsWith(`${path.resolve(root)}${path.sep}`) || !existsSync(executable)) {
    throw new Error('Packaged runtime executable is missing or outside resources/runtime');
  }
  const digest = createHash('sha256').update(readFileSync(executable)).digest('hex');
  if (!/^[a-f0-9]{64}$/.test(manifest.sha256) || digest !== manifest.sha256) {
    throw new Error('Packaged runtime checksum does not match runtime-manifest.json');
  }
  logger.info('Resolved packaged runtime', { version: manifest.version, platform: manifest.platform, arch: manifest.arch });
  return executable;
}

function developmentRuntime(): string {
  if (process.env.HCODE_CODEX_BIN) return path.resolve(process.env.HCODE_CODEX_BIN);
  const executable = process.platform === 'win32' ? 'codex.exe' : 'codex';
  return path.resolve(__dirname, '../../../target/debug', executable);
}

export class AppServerSupervisor {
  private child: ChildProcessByStdio<null, Readable, Readable> | null = null;
  private startInFlight = false;
  private stopping = false;
  private restartTimer: NodeJS.Timeout | null = null;
  private restartTimes: number[] = [];
  private statusValue: RuntimeStatus = { state: 'stopped', restartCount: 0 };

  constructor(
    private readonly wsUrl: string,
    private readonly logger: HcodeLogger,
    private readonly onStatus: (status: RuntimeStatus) => void,
  ) {}

  status(): RuntimeStatus {
    return { ...this.statusValue };
  }

  start(): void {
    void this.startManaged();
  }

  private async startManaged(): Promise<void> {
    if (this.child || this.startInFlight) return;
    this.startInFlight = true;
    this.stopping = false;
    this.setStatus({ state: this.restartTimes.length ? 'restarting' : 'starting' });
    try {
      const executable = app.isPackaged ? packagedRuntime(this.logger) : developmentRuntime();
      const listenUrl = validateRuntimeListenUrl(this.wsUrl);
      if (!existsSync(executable)) throw new Error(`Runtime executable not found: ${executable}`);
      await assertManagedPortAvailable(listenUrl);
      if (this.stopping) return;
      const child = spawn(executable, ['app-server', '--listen', listenUrl], {
        stdio: ['ignore', 'pipe', 'pipe'],
        shell: false,
        windowsHide: true,
        env: {
          ...process.env,
          HCODE_DESKTOP_PARENT_PID: String(process.pid),
          HCODE_DESKTOP_RUNTIME_OWNERSHIP: 'desktop-managed',
        },
      });
      this.child = child;
      child.stdout.setEncoding('utf8');
      child.stderr.setEncoding('utf8');
      child.stdout.on('data', (data: string) => this.logger.info('app-server stdout', data.trimEnd()));
      child.stderr.on('data', (data: string) => this.logger.warn('app-server stderr', data.trimEnd()));
      child.once('spawn', () => {
        if (this.child === child) this.setStatus({ state: 'running', pid: child.pid, lastError: undefined });
      });
      child.once('error', (error) => {
        if (this.child !== child) return;
        this.logger.error('app-server spawn failed', error);
        this.child = null;
        this.scheduleRestart(undefined, error.message);
      });
      child.once('exit', (code, signal) => {
        if (this.child !== child) return;
        this.child = null;
        this.logger.warn('app-server exited', { code, signal, expected: this.stopping });
        if (this.stopping) this.setStatus({ state: 'stopped', pid: undefined, lastExitCode: code });
        else this.scheduleRestart(code, signal ? `terminated by ${signal}` : undefined);
      });
    } catch (error) {
      this.logger.error('Unable to start app-server', error);
      this.scheduleRestart(undefined, error instanceof Error ? error.message : String(error));
    } finally {
      this.startInFlight = false;
    }
  }

  restart(): void {
    this.stopping = false;
    this.restartTimes = [];
    if (this.restartTimer) clearTimeout(this.restartTimer);
    this.restartTimer = null;
    if (this.child) {
      const child = this.child;
      this.child = null;
      this.setStatus({ state: 'starting', pid: undefined, restartCount: 0, lastError: undefined });
      let restarted = false;
      const startNext = () => {
        if (restarted) return;
        restarted = true;
        if (this.restartTimer) clearTimeout(this.restartTimer);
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

  stop(): void {
    this.stopping = true;
    if (this.restartTimer) clearTimeout(this.restartTimer);
    this.restartTimer = null;
    const child = this.child;
    this.child = null;
    child?.kill();
    this.setStatus({ state: 'stopped', pid: undefined });
  }

  private scheduleRestart(lastExitCode?: number | null, lastError?: string): void {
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

  private setStatus(change: Partial<RuntimeStatus>): void {
    this.statusValue = { ...this.statusValue, ...change };
    this.onStatus(this.status());
  }
}
