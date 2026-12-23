import { createRequire } from 'node:module';
import path from 'node:path';

const requireFromBackend = createRequire(path.resolve('apps/backend/package.json'));
const dotenv = requireFromBackend('dotenv');
const pg = requireFromBackend('pg');

dotenv.config({ path: path.resolve('.env') });

async function main() {
  if (!process.env.DATABASE_URL) {
    throw new Error('DATABASE_URL is not set in .env');
  }
  const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
  try {
    const before = await pool.query('SELECT id, type, status, payload::text AS payload FROM jobs ORDER BY created_at DESC');
    const res = await pool.query(`
      DELETE FROM jobs
      WHERE (
        type = 'HOLD_EXPIRY'
        AND NOT EXISTS (
          SELECT 1 FROM bookings b WHERE b.id::text = jobs.payload->>'bookingId'
        )
      )
      OR (
        type = 'SEND_EMAIL'
        AND payload::jsonb->'data'->>'referenceCode' IS NOT NULL
        AND NOT EXISTS (
          SELECT 1 FROM bookings b WHERE b.reference_code = jobs.payload::jsonb->'data'->>'referenceCode'
        )
      )
      OR payload::text ~* 'pw-[^"]*@(letgethome|example)\\.com|Playwright|TEST_FAIL_|soc-|s08-|s12-|s14-|rew-|chat-u|cb-admin-|otp-test|Hardened Guest|Chat Escalated Guest'
    `);
    console.log(`[db:clean-test-jobs] Deleted ${res.rowCount ?? 0} leftover test job row(s) out of ${before.rowCount ?? 0}.`);

    const after = await pool.query('SELECT id, type, status, payload::text AS payload FROM jobs ORDER BY created_at DESC LIMIT 20');
    console.log(`[db:clean-test-jobs] Remaining jobs: ${after.rowCount ?? 0}`);
    for (const row of after.rows) {
      console.log(`  - ${row.type} [${row.status}] ${row.payload.slice(0, 120)}`);
    }
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error('[db:clean-test-jobs] Failed:', err instanceof Error ? err.message : err);
  process.exit(1);
});
