import { spawn } from 'node:child_process';
import os from 'node:os';

const isWin = process.platform === 'win32';
const pnpmCmd = isWin ? 'pnpm.cmd' : 'pnpm';
const backendPort = process.env.PORT || '4000';
const healthUrl = `http://127.0.0.1:${backendPort}/api/v1/health`;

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

function startApp(label, filter) {
  const child = spawn(pnpmCmd, ['--filter', filter, 'dev'], {
    stdio: 'inherit',
    shell: isWin,
  });
  child.on('exit', (code) => {
    if (code && code !== 0) {
      console.error(`[${label}] exited with code ${code}.`);
    }
  });
  return child;
}

const apiProc = startApp('api', '@letgethome/backend');
let webProc = null;

async function waitForBackendAndStartWeb() {
  for (let i = 0; i < 30; i++) {
    await new Promise((r) => setTimeout(r, 1000));
    try {
      const res = await fetch(healthUrl);
      if (res.ok) {
        webProc = startApp('web', '@letgethome/web');
        const netIp = getNetworkIp();
        console.log(`\n[dev] Backend healthy. Starting Web app:`);
        console.log(`[dev]   Local:   http://localhost:3000`);
        console.log(`[dev]   Network: http://${netIp}:3000`);
        console.log(`[dev]   API:     http://localhost:${backendPort}/api/v1`);
        console.log(`[dev]   Swagger: http://localhost:${backendPort}/api/docs\n`);
        return;
      }
    } catch {
      // still starting
    }
  }
  console.error(
    `\n[dev] ERROR: Backend is not reachable at ${healthUrl}. Web app was not started. Check DATABASE_URL / PORT in .env and [api] logs above.\n`,
  );
  apiProc.kill();
  process.exit(1);
}

waitForBackendAndStartWeb();

function shutdown() {
  apiProc.kill();
  if (webProc) webProc.kill();
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
