import dotenv from 'dotenv';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PrismaPg } from '@prisma/adapter-pg';
import pg from 'pg';
import { UserRole } from '@letgethome/types';
import { PrismaClient } from '../generated/prisma/client.js';
import { hashPassword, validatePasswordPolicy } from '../modules/auth/password-policy.js';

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
  return 'process environment only (no .env file found)';
}

async function main() {
  const loadedEnvLabel = loadRootOrBackendEnv();
  console.log(`Loaded environment from: ${loadedEnvLabel}`);

  const forcePromote = process.argv.includes('--force');
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const initialPassword = process.env.ADMIN_INITIAL_PASSWORD ?? '';
  const connectionString = process.env.DIRECT_URL ?? process.env.DATABASE_URL;

  if (!email || !email.includes('@')) {
    throw new Error('ADMIN_EMAIL environment variable must be a valid email address.');
  }
  if (!initialPassword) {
    throw new Error('ADMIN_INITIAL_PASSWORD environment variable is required.');
  }
  if (!connectionString) {
    throw new Error('DATABASE_URL or DIRECT_URL environment variable is required.');
  }

  validatePasswordPolicy(initialPassword, { role: UserRole.ADMIN, email });
  const passwordHash = await hashPassword(initialPassword);

  const pool = new pg.Pool({ connectionString });
  const adapter = new PrismaPg(pool);
  const prisma = new PrismaClient({ adapter });

  try {
    const now = new Date();
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      if (existing.role !== 'ADMIN' && !forcePromote) {
        throw new Error(
          `Account ${email} already exists with role ${existing.role}. Re-run with --force to promote it to ADMIN.`,
        );
      }
      await prisma.$transaction(async (tx) => {
        await tx.user.update({
          where: { id: existing.id },
          data: {
            role: 'ADMIN',
            passwordHash,
            mustChangePassword: true,
            passwordChangedAt: now,
            emailVerifiedAt: existing.emailVerifiedAt ?? now,
            isActive: true,
          },
        });
        await tx.refreshToken.updateMany({
          where: { userId: existing.id, revokedAt: null },
          data: { revokedAt: now },
        });
      });
    } else {
      await prisma.user.create({
        data: {
          email,
          name: 'Admin User',
          role: 'ADMIN',
          passwordHash,
          mustChangePassword: true,
          passwordChangedAt: now,
          emailVerifiedAt: now,
          isActive: true,
          referralCode: `ADM${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
        },
      });
    }

    console.log(`Admin account ready for ${email} (mustChangePassword=true).`);
  } finally {
    await prisma.$disconnect();
    await pool.end();
  }
}

main().catch((err) => {
  const message = err instanceof Error ? err.message : 'Admin creation failed.';
  console.error(message);
  process.exit(1);
});
