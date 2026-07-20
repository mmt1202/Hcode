import { spawn } from 'node:child_process';
import { connect } from 'node:net';
import path from 'node:path';
import process from 'node:process';

const appRoot = path.resolve(import.meta.dirname, '..');
const pnpm = process.platform === 'win32' ? 'pnpm.cmd' : 'pnpm';
const children = new Set();

function start(command, args) {
  const child = spawn(command, args, { cwd: appRoot, stdio: 'inherit', shell: false, windowsHide: true });
  children.add(child);
  child.once('exit', () => children.delete(child));
  return child;
}

function waitForRenderer(port, timeoutMs = 30_000) {
  const startedAt = Date.now();
  return new Promise((resolve, reject) => {
    const probe = () => {
      const socket = connect({ host: '127.0.0.1', port });
      socket.once('connect', () => { socket.destroy(); resolve(); });
      socket.once('error', () => {
        socket.destroy();
        if (Date.now() - startedAt >= timeoutMs) reject(new Error(`Renderer did not listen on 127.0.0.1:${port} within ${timeoutMs} ms`));
        else setTimeout(probe, 200);
      });
    };
    probe();
  });
}

function stopChildren() {
  for (const child of children) child.kill();
}

process.once('SIGINT', () => { stopChildren(); process.exitCode = 130; });
process.once('SIGTERM', () => { stopChildren(); process.exitCode = 143; });
process.once('exit', stopChildren);

const renderer = start(pnpm, ['exec', 'vite', '--host', '127.0.0.1', '--port', '5173', '--strictPort']);
renderer.once('exit', (code) => {
  if (children.size) stopChildren();
  if (code && process.exitCode === undefined) process.exitCode = code;
});

await waitForRenderer(5173);
const electron = start(pnpm, ['exec', 'electron', '.']);
const exitCode = await new Promise((resolve) => electron.once('exit', (code) => resolve(code ?? 0)));
stopChildren();
process.exitCode = exitCode;
