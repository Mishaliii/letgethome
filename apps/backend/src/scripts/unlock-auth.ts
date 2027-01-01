import dotenv from 'dotenv';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PrismaPg } from '@prisma/adapter-pg';
import pg from 'pg';
import { PrismaClient } from '../generated/prisma/client.js';

function loadRootOrBackendEnv(): string {
  const __dirname = path.dirname(fileURLToPath(import.meta.url));
  const candidates = [
    path.resolve(__dirname, '../../../.env'),
    path.resolve(process.cwd(), '../../.env'),
    path.resolve(process.cwd(), '.env'),
    path.resolve(__dirname, '../../.env'),
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      dotenv.config({ path: candidate });
      const rel = path.relative(path.resolve(__dirname, '../../..'), candidate).replace(/\\/g, '/');
      return rel && !rel.startsWith('..') ? rel : path.basename(candidate);
    }
  }
  return 'process environment only';
}

async function main() {
  const loadedFrom = loadRootOrBackendEnv();
  const rawEmail = process.argv.slice(2).find((a) => !a.startsWith('-')) ?? process.env.UNLOCK_EMAIL ?? '';
  const email = rawEmail.trim().toLowerCase();
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error('Provide an email to unlock: pnpm auth:unlock <email> (or UNLOCK_EMAIL env).');
  }

  const connectionString = process.env.DIRECT_URL ?? process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error('DATABASE_URL or DIRECT_URL environment variable is required.');
  }

  const pool = new pg.Pool({ connectionString });
  const adapter = new PrismaPg(pool);
  const prisma = new PrismaClient({ adapter });

  try {
    const scopeKey = `email:${email}`;
    const result = await prisma.loginAttempt.deleteMany({ where: { scopeKey } });
    await prisma.auditLog.create({
      data: {
        action: 'CLI_AUTH_LOGIN_UNLOCKED',
        entityType: 'auth',
        entityId: email,
        metadata: { deletedCount: result.count, envSource: loadedFrom },
      },
    });
    console.log(`Unlocked sign-in for ${email} (removed ${result.count} lockout record(s)).`);
  } finally {
    await prisma.$disconnect();
    await pool.end();
  }
}

void main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
