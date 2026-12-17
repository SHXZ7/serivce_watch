import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const frontend = new URL('./frontend/', import.meta.url);
const require = createRequire(new URL('package.json', frontend));
const next = require.resolve('next/dist/bin/next');
const apiPort = process.env.USAGE_API_PORT ?? '3001';
const children = [
  spawn(process.execPath, [fileURLToPath(new URL('./backend/server.mjs', import.meta.url))], {
    stdio: 'inherit'
  }),
  spawn(process.execPath, [next, 'dev'], {
    cwd: frontend,
    stdio: 'inherit',
    env: { ...process.env, USAGE_API_ORIGIN: `http://127.0.0.1:${apiPort}` }
  })
];

function stop(code) {
  if (process.exitCode !== undefined) return;
  process.exitCode = code;
  for (const child of children) child.kill();
}

for (const child of children) {
  child.on('exit', code => stop(code ?? 1));
  child.on('error', error => {
    console.error(error.message);
    stop(1);
  });
}
process.on('SIGINT', () => stop(0));
process.on('SIGTERM', () => stop(0));
