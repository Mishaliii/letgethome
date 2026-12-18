import { spawn } from 'node:child_process';

const isWin = process.platform === 'win32';
const pnpmCmd = isWin ? 'pnpm.cmd' : 'pnpm';
const backendPort = process.env.PORT || '4000';
const healthUrl = `http://127.0.0.1:${backendPort}/api/v1/health`;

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
const webProc = startApp('web', '@letgethome/web');

async function checkBackendHealth() {
  for (let i = 0; i < 15; i++) {
    await new Promise((r) => setTimeout(r, 1500));
    try {
      const res = await fetch(healthUrl);
      if (res.ok) {
        console.log(`[dev] Both apps running: Web http://localhost:3000 | API http://localhost:${backendPort}/api/v1`);
        return;
      }
    } catch {
      // still starting
    }
  }
  console.error(
    `\n[dev] ERROR: Backend is not reachable at ${healthUrl}. Check DATABASE_URL / PORT in .env and [api] logs above.\n`,
  );
}

checkBackendHealth();

function shutdown() {
  apiProc.kill();
  webProc.kill();
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
