import { spawn } from 'node:child_process';
import os from 'node:os';

const isWin = process.platform === 'win32';
const pnpmCmd = isWin ? 'pnpm.cmd' : 'pnpm';
const isWatch = process.argv.includes('--watch');
const backendPort = process.env.PORT || '4000';
const healthUrl = `http://127.0.0.1:${backendPort}/api/v1/health`;
const webUrl = 'http://127.0.0.1:3000';

function getNetworkIp() {
  for (const ifaces of Object.values(os.networkInterfaces())) {
    for (const iface of ifaces ?? []) {
      if (iface.family === 'IPv4' && !iface.internal) {
        return iface.address;
      }
    }
  }
  return '127.0.0.1';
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
    console.log('[dev] Building backend once...');
    const tBuild = performance.now();
    await runSyncLike(['--filter', '@letgethome/backend', 'build']);
    console.log(`[dev] Backend build finished in ${Math.round(performance.now() - tBuild)}ms.`);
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

  const netIp = getNetworkIp();
  console.log(`\n[dev] Ready! (Backend ready in ${backendReadyMs}ms)`);
  console.log(`[dev]   Local:   http://127.0.0.1:3000`);
  console.log(`[dev]   Network: http://${netIp}:3000`);
  console.log(`[dev]   API:     http://127.0.0.1:${backendPort}/api/v1`);
  console.log(`[dev]   Swagger: http://127.0.0.1:${backendPort}/api/docs\n`);
}

main().catch((err) => {
  console.error('[dev] Startup failed:', err);
  shutdown();
});
