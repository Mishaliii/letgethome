import { spawn, type ChildProcess } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test } from '@playwright/test';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '../../..');

function isPrivateIpv4(ip: string): boolean {
  const parts = ip.split('.').map(Number);
  if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) return false;
  if (parts[0] === 10) return true;
  if (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) return true;
  return parts[0] === 192 && parts[1] === 168;
}

function getPrivateLanIp(): string | null {
  for (const ifaces of Object.values(os.networkInterfaces())) {
    for (const iface of ifaces ?? []) {
      if (iface.family === 'IPv4' && !iface.internal && isPrivateIpv4(iface.address)) {
        return iface.address;
      }
    }
  }
  return null;
}

function killTree(proc: ChildProcess) {
  if (!proc.pid) return;
  if (process.platform === 'win32') {
    spawn('taskkill', ['/pid', String(proc.pid), '/T', '/F'], { stdio: 'ignore' });
  } else {
    proc.kill('SIGTERM');
  }
}

test('pnpm dev hydrates cleanly across localhost, 127.0.0.1, and LAN IP without Blocked cross-origin', async ({
  page,
}) => {
  const isWin = process.platform === 'win32';
  let terminalLogs = '';
  const proc = spawn(isWin ? 'pnpm.cmd' : 'pnpm', ['dev'], {
    cwd: repoRoot,
    shell: isWin,
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  proc.stdout?.on('data', (chunk: Buffer) => {
    terminalLogs += chunk.toString();
  });
  proc.stderr?.on('data', (chunk: Buffer) => {
    terminalLogs += chunk.toString();
  });

  try {
    await expect
      .poll(() => terminalLogs.includes('[dev] Ready!'), { timeout: 60_000, intervals: [500] })
      .toBe(true);

    expect(terminalLogs).toContain('http://localhost:3000');

    const origins = ['http://localhost:3000', 'http://127.0.0.1:3000'];
    const lanIp = getPrivateLanIp();
    if (lanIp) {
      expect(terminalLogs).toContain(`http://${lanIp}:3000`);
      origins.push(`http://${lanIp}:3000`);
    }

    const consoleMessages: string[] = [];
    page.on('console', (msg) => consoleMessages.push(msg.text()));
    page.on('pageerror', (err) => consoleMessages.push(err.message));

    for (const origin of origins) {
      await page.goto(origin);
      await expect(page.getByText('Marina Residency Suite').first()).toBeVisible({ timeout: 25_000 });
      await page.getByRole('button', { name: 'Search stays' }).click();
      await expect(page).toHaveURL(/\/stays\?/, { timeout: 15_000 });
    }

    await page.goto('http://localhost:3000/stays/LGH-KOC-001');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible({ timeout: 25_000 });
    await page.getByRole('button', { name: /See all photos/i }).click();
    await expect(page.getByRole('dialog', { name: /photo gallery/i })).toBeVisible();
    await page.keyboard.press('Escape');
    await page.getByRole('navigation', { name: 'Property sections' }).getByRole('button', { name: 'Things to do' }).click();
    await expect(page.getByRole('heading', { name: 'Plan your journey' })).toBeVisible();
    await page.getByRole('navigation', { name: 'Property sections' }).getByRole('button', { name: 'Policies' }).click();
    await expect(page.getByRole('heading', { name: 'Your private note' })).toBeVisible();
    const queenChip = page.getByRole('button', { name: 'Queen bed' });
    await queenChip.click();
    await expect(queenChip).toHaveAttribute('aria-pressed', 'true');

    const blockedInBrowser = consoleMessages.some((m) => m.includes('Blocked cross-origin'));
    const blockedInTerminal = terminalLogs.includes('Blocked cross-origin');
    expect(blockedInBrowser).toBe(false);
    expect(blockedInTerminal).toBe(false);
  } finally {
    killTree(proc);
  }
});
