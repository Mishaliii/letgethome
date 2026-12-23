import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const isWin = process.platform === 'win32';
const pnpmCmd = isWin ? 'pnpm.cmd' : 'pnpm';
const isWatch = process.argv.includes('--watch');
const backendPort = process.env.PORT || '4000';
const healthUrl = `http://127.0.0.1:${backendPort}/api/v1/health`;
const webUrl = 'http://127.0.0.1:3000';

function isPrivateIpv4(ip) {
  const parts = ip.split('.').map(Number);
  if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) return false;
  if (parts[0] === 10) return true;
  if (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) return true;
  return parts[0] === 192 && parts[1] === 168;
}

function getPrivateLanIp() {
  for (const ifaces of Object.values(os.networkInterfaces())) {
    for (const iface of ifaces ?? []) {
      if (iface.family === 'IPv4' && !iface.internal && isPrivateIpv4(iface.address)) {
        return iface.address;
      }
    }
  }
  return null;
}

function getLatestMtimeMs(targetPath) {
  if (!fs.existsSync(targetPath)) return 0;
  const stat = fs.statSync(targetPath);
  if (!stat.isDirectory()) return stat.mtimeMs;
  let max = stat.mtimeMs;
  for (const entry of fs.readdirSync(targetPath)) {
    const child = getLatestMtimeMs(path.join(targetPath, entry));
    if (child > max) max = child;
  }
  return max;
}

function isBackendDistFresh() {
  const distMain = path.resolve('apps/backend/dist/main.js');
  if (!fs.existsSync(distMain)) return false;
  const distMtime = fs.statSync(distMain).mtimeMs;
  const newestSrc = Math.max(
    getLatestMtimeMs(path.resolve('apps/backend/src')),
    getLatestMtimeMs(path.resolve('apps/backend/tsconfig.json')),
    getLatestMtimeMs(path.resolve('packages/types/src')),
  );
  return distMtime >= newestSrc;
}

function runSyncLike(args, cwd) {
  return new Promise((resolve, reject) => {
    const child = spawn(pnpmCmd, args, { stdio: 'inherit', shell: isWin, cwd });
    child.on('exit', (code) => {
      if (code === 0) resolve();
      else reject(new Error(`${args.join(' ')} exited with code ${code}`));
    });
  });
}

async function pollReady(url, maxSeconds) {
  const deadline = Date.now() + maxSeconds * 1000;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(url);
      if (res.ok) return true;
    } catch {
      // still starting
    }
    await new Promise((r) => setTimeout(r, 1000));
  }
  return false;
}

let apiProc = null;
let webProc = null;

function shutdown() {
  if (apiProc) apiProc.kill();
  if (webProc) webProc.kill();
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

async function main() {
  const tStart = performance.now();
  if (!isWatch) {
    if (isBackendDistFresh()) {
      console.log('[dev] Backend dist is up-to-date; skipping rebuild.');
    } else {
      console.log('[dev] Building backend once...');
      const tBuild = performance.now();
      await runSyncLike(['--filter', '@letgethome/backend', 'build']);
      console.log(`[dev] Backend build finished in ${Math.round(performance.now() - tBuild)}ms.`);
    }
  }

  const backendArgs = isWatch
    ? ['--filter', '@letgethome/backend', 'dev']
    : ['--filter', '@letgethome/backend', 'start'];

  apiProc = spawn(pnpmCmd, backendArgs, { stdio: 'inherit', shell: isWin });
  apiProc.on('exit', (code) => {
    if (code && code !== 0) console.error(`[api] exited with code ${code}.`);
  });

  const apiOk = await pollReady(healthUrl, 30);
  if (!apiOk) {
    console.error(`\n[dev] ERROR: Backend failed health check at ${healthUrl}. Web app not started.\n`);
    shutdown();
  }
  const backendReadyMs = Math.round(performance.now() - tStart);

  webProc = spawn(pnpmCmd, ['--filter', '@letgethome/web', 'dev'], { stdio: 'inherit', shell: isWin });
  webProc.on('exit', (code) => {
    if (code && code !== 0) console.error(`[web] exited with code ${code}.`);
  });

  const webOk = await pollReady(webUrl, 45);
  if (!webOk) {
    console.error(`\n[dev] ERROR: Web app did not respond at ${webUrl} within 45s.\n`);
    shutdown();
  }

  const netIp = getPrivateLanIp();
  console.log(`\n[dev] Ready! (Backend ready in ${backendReadyMs}ms)`);
  console.log('[dev]   Local:   http://localhost:3000');
  if (netIp) console.log(`[dev]   Network: http://${netIp}:3000`);
  console.log(`[dev]   API:     http://127.0.0.1:${backendPort}/api/v1`);
  console.log(`[dev]   Swagger: http://127.0.0.1:${backendPort}/api/docs\n`);
}

main().catch((err) => {
  console.error('[dev] Startup failed:', err);
  shutdown();
});
