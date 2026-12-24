import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

function runProcess(name, args, cwd) {
  const child = spawn(process.execPath, args, {
    cwd,
    stdio: 'pipe',
    env: process.env,
  });

  const prefix = name === 'server' ? '\x1b[34m[API]\x1b[0m' : '\x1b[32m[WEB]\x1b[0m';
  child.stdout.on('data', (chunk) => {
    for (const line of chunk.toString().split(/\r?\n/)) {
      if (line.trim()) console.log(`${prefix} ${line}`);
    }
  });
  child.stderr.on('data', (chunk) => {
    for (const line of chunk.toString().split(/\r?\n/)) {
      if (line.trim()) console.error(`${prefix} ${line}`);
    }
  });
  child.on('exit', (code) => {
    if (code !== 0 && code !== null) {
      console.error(`${prefix} exited with code ${code}`);
    }
  });
  return child;
}

const server = runProcess('server', ['--watch', path.join(rootDir, 'server/src/index.js')], rootDir);
const client = runProcess(
  'client',
  [path.join(rootDir, 'client/node_modules/vite/bin/vite.js'), '--config', path.join(rootDir, 'client/vite.config.js'), path.join(rootDir, 'client')],
  rootDir
);

function shutdown() {
  server.kill();
  client.kill();
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
