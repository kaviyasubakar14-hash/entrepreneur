import { spawn } from 'node:child_process';
import path from 'node:path';

const rootDir = process.cwd();
const viteBin = path.resolve(rootDir, 'node_modules', 'vite', 'bin', 'vite.js');

const backendProc = spawn(process.execPath, ['backend/server.js'], {
  cwd: rootDir,
  stdio: 'inherit',
});

const frontendProc = spawn(process.execPath, [viteBin], {
  cwd: rootDir,
  stdio: 'inherit',
});

let shuttingDown = false;
function shutdown(code = 0) {
  if (shuttingDown) return;
  shuttingDown = true;
  if (!backendProc.killed) backendProc.kill('SIGTERM');
  if (!frontendProc.killed) frontendProc.kill('SIGTERM');
  process.exit(code);
}

backendProc.on('exit', (code) => {
  if (!shuttingDown) {
    console.error(`[dev:all] Backend exited unexpectedly with code ${code ?? 1}`);
    shutdown(code ?? 1);
  }
});

frontendProc.on('exit', (code) => {
  if (!shuttingDown) {
    console.error(`[dev:all] Vite frontend exited unexpectedly with code ${code ?? 1}`);
    shutdown(code ?? 1);
  }
});

process.on('SIGINT', () => shutdown(0));
process.on('SIGTERM', () => shutdown(0));
