import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '..');
const typesDir = path.join(repoRoot, 'packages', 'types');
const srcDir = path.join(typesDir, 'src');
const distDir = path.join(typesDir, 'dist');
const lockDir = path.join(typesDir, '.build-lock');

const sleepBuf = new Int32Array(new SharedArrayBuffer(4));
function sleepMs(ms) {
  Atomics.wait(sleepBuf, 0, 0, ms);
}

function maxMtimeMs(targetPath) {
  if (!fs.existsSync(targetPath)) return 0;
  const stat = fs.statSync(targetPath);
  if (!stat.isDirectory()) return stat.mtimeMs;
  let max = stat.mtimeMs;
  for (const entry of fs.readdirSync(targetPath)) {
    const childMax = maxMtimeMs(path.join(targetPath, entry));
    if (childMax > max) max = childMax;
  }
  return max;
}

function minOutputMtimeMs() {
  const required = [path.join(distDir, 'index.js'), path.join(distDir, 'index.d.ts')];
  let min = Infinity;
  for (const file of required) {
    if (!fs.existsSync(file)) return 0;
    const mtime = fs.statSync(file).mtimeMs;
    if (mtime < min) min = mtime;
  }
  return Number.isFinite(min) ? min : 0;
}

function isFresh() {
  const outTime = minOutputMtimeMs();
  if (!outTime) return false;
  const srcTime = Math.max(
    maxMtimeMs(srcDir),
    maxMtimeMs(path.join(typesDir, 'package.json')),
    maxMtimeMs(path.join(typesDir, 'tsconfig.json')),
  );
  return outTime >= srcTime;
}

function acquireLock() {
  const deadline = Date.now() + 90_000;
  while (true) {
    try {
      fs.mkdirSync(lockDir);
      return;
    } catch (err) {
      if (err?.code !== 'EEXIST') throw err;
      try {
        const lockStat = fs.statSync(lockDir);
        if (Date.now() - lockStat.mtimeMs > 120_000) {
          fs.rmSync(lockDir, { recursive: true, force: true });
          continue;
        }
      } catch {
        // Lock was released between checks
      }
      if (Date.now() > deadline) {
        throw new Error('Timed out waiting for @letgethome/types build lock');
      }
      sleepMs(100);
    }
  }
}

acquireLock();
try {
  if (!isFresh()) {
    const requireFromTypes = createRequire(path.join(typesDir, 'package.json'));
    const tscBin = requireFromTypes.resolve('typescript/bin/tsc');
    execFileSync(process.execPath, [tscBin, '-p', path.join(typesDir, 'tsconfig.json')], {
      cwd: typesDir,
      stdio: 'inherit',
    });
  }
} finally {
  fs.rmSync(lockDir, { recursive: true, force: true });
}
