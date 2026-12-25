import 'dotenv/config';
import crypto from 'node:crypto';
import { PrismaPg } from '@prisma/adapter-pg';
import pg from 'pg';
import { UserRole } from '@letgethome/types';
import { PrismaClient } from '../generated/prisma/client.js';
import { hashPassword, validatePasswordPolicy } from '../modules/auth/password-policy.js';

async function main() {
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
