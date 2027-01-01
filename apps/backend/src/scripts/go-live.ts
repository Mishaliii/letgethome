import { PrismaPg } from '@prisma/adapter-pg';
import pg from 'pg';
import { PrismaClient } from '../generated/prisma/client.js';
import { loadScriptEnv } from './script-env.util.js';

async function main(): Promise<void> {
  loadScriptEnv();
  const failures: string[] = [];

  if (process.env.DEMO_ACCOUNTS?.trim().toLowerCase() === 'true') {
    failures.push('DEMO_ACCOUNTS is enabled ("true"). Set DEMO_ACCOUNTS=false before going live.');
  }
  if (process.env.DEMO_MODE?.trim().toLowerCase() === 'true') {
    failures.push('DEMO_MODE is enabled ("true"). Set DEMO_MODE=false before going live.');
  }
  if (process.env.DEMO_PAYMENTS?.trim().toLowerCase() === 'true') {
    failures.push('DEMO_PAYMENTS is enabled ("true"). Set DEMO_PAYMENTS=false before going live.');
  }
  if (process.env.ADMIN_REQUIRE_OTP?.trim().toLowerCase() === 'false') {
    failures.push('ADMIN_REQUIRE_OTP is "false". Admin OTP must be enabled before going live.');
  }

  const jwt = process.env.JWT_SECRET?.trim() ?? '';
  if (!jwt || jwt.length < 16 || jwt.includes('change-me')) {
    failures.push('JWT_SECRET is missing or uses a weak/default placeholder.');
  }
  const cron = process.env.CRON_SECRET?.trim() ?? '';
  if (!cron || cron.length < 12 || cron.includes('change-me')) {
    failures.push('CRON_SECRET is missing or uses a weak/default placeholder.');
  }

  const connectionString = process.env.DIRECT_URL ?? process.env.DATABASE_URL;
  if (!connectionString) {
    failures.push('DATABASE_URL / DIRECT_URL is missing.');
  } else {
    const pool = new pg.Pool({ connectionString });
    const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });
    try {
      const [demoUserCount, demoPropCount, demoBookingCount] = await Promise.all([
        prisma.user.count({
          where: { OR: [{ isDemo: true }, { email: { endsWith: '@demo.letgethome.test' } }] },
        }),
        prisma.property.count({ where: { referenceCode: { startsWith: 'LGH-DEMO-' } } }),
        prisma.booking.count({ where: { referenceCode: { startsWith: 'BK-DEMO-' } } }),
      ]);
      if (demoUserCount > 0 || demoPropCount > 0 || demoBookingCount > 0) {
        failures.push(
          `Demo records still present in database (${demoUserCount} user(s), ${demoPropCount} stay(s), ${demoBookingCount} booking(s)). Run pnpm demo:clear first.`,
        );
      }
    } finally {
      await prisma.$disconnect();
      await pool.end();
    }
  }

  if (failures.length > 0) {
    console.error('Go-live check FAILED:');
    for (const msg of failures) console.error(`  - ${msg}`);
    process.exit(1);
  }

  console.log('Go-live check PASSED: demo flags are off, secrets are set, and no demo accounts remain in the database.');
}

void main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
