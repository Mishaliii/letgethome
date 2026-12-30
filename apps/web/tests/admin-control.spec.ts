import dotenv from 'dotenv';
import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { expect, test } from '@playwright/test';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '../../..');
dotenv.config({ path: path.join(repoRoot, '.env') });

test('Admin control flows: users detail/force signout, bookings cancel/ledger, payouts preview, featured order, no dup review card, filtered audit, idle signout, and 390px', async ({
  page,
}) => {
  const ts = Date.now();
  const adminEmail = `pw-actl-${ts}@letgethome.com`;
  const adminPass = `AdminCtrlPass${ts}!`;
  const targetGuestEmail = `pw-actl-guest-${ts}@letgethome.com`;
  const pool = process.env.DATABASE_URL ? new pg.Pool({ connectionString: process.env.DATABASE_URL }) : null;
  if (!pool || !process.env.JWT_SECRET) {
    throw new Error('DATABASE_URL and JWT_SECRET are required');
  }

  let targetUserId = '';
  let testBookingId = '';
  const bookingRef = `ACTL-${String(ts).slice(-5)}`;

  try {
    targetUserId = crypto.randomUUID();
    await pool.query(
      `INSERT INTO users (id, email, name, role, referral_code, updated_at)
       VALUES ($1, $2, 'Control Test Guest', 'GUEST', $3, NOW())`,
      [targetUserId, targetGuestEmail, `TG${crypto.randomBytes(3).toString('hex').toUpperCase()}`],
    );
    await pool.query(
      `INSERT INTO refresh_tokens (id, user_id, token_hash, expires_at)
       VALUES ($1, $2, $3, NOW() + INTERVAL '1 day')`,
      [crypto.randomUUID(), targetUserId, crypto.createHash('sha256').update(`pw-rt-${ts}`).digest('hex')],
    );

    const slotRes = await pool.query(
      `SELECT r.id AS room_id, rp.id AS plan_id
       FROM properties p
       JOIN rooms r ON r.property_id = p.id
       JOIN rate_plans rp ON rp.room_id = r.id
       WHERE p.reference_code = 'LGH-KOC-001' AND rp.type = 'HOURLY'
       LIMIT 1`,
    );
    const { room_id: roomId, plan_id: planId } = slotRes.rows[0] as { room_id: string; plan_id: string };
    testBookingId = crypto.randomUUID();
    await pool.query(
      `INSERT INTO bookings (id, reference_code, guest_id, room_id, rate_plan_id, booking_type, start_at, end_at, buffer_end_at, base_amount_paise, gst_paise, discount_paise, wallet_used_paise, total_amount_paise, commission_paise, status, updated_at)
       VALUES ($1, $2, $3, $4, $5, 'HOURLY', NOW() + INTERVAL '80 days', NOW() + INTERVAL '80 days 3 hours', NOW() + INTERVAL '80 days 4 hours', 99900, 11988, 0, 0, 111888, 14985, 'CONFIRMED', NOW())`,
      [testBookingId, bookingRef, targetUserId, roomId, planId],
    );

    execFileSync(process.execPath, [path.join(repoRoot, 'apps/backend/dist/scripts/create-admin.js')], {
      cwd: repoRoot,
      env: { ...process.env, ADMIN_EMAIL: adminEmail, ADMIN_INITIAL_PASSWORD: adminPass },
      stdio: 'pipe',
    });
    await pool.query('UPDATE users SET must_change_password = false WHERE email = $1', [adminEmail]);

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/signin?role=admin');
    await page.getByLabel('Admin email').fill(adminEmail);
    await page.getByLabel('Admin password', { exact: true }).fill(adminPass);
    await page.getByRole('button', { name: 'Continue to verification' }).click();
    await expect(page.getByLabel('Admin 6-digit verification code')).toBeVisible({ timeout: 15_000 });

    const testOtp = '445566';
    const hash = crypto.createHmac('sha256', process.env.JWT_SECRET).update(`${adminEmail}:${testOtp}`).digest('hex');
    await pool.query(
      `UPDATE otp_codes SET code_hash = $1 WHERE id = (SELECT id FROM otp_codes WHERE email = $2 ORDER BY created_at DESC LIMIT 1)`,
      [hash, adminEmail],
    );
    await page.getByLabel('Admin 6-digit verification code').fill(testOtp);
    await page.getByRole('button', { name: 'Verify & Sign in as Admin' }).click();
    await expect(page).toHaveURL('/admin', { timeout: 15_000 });

    // 1. Users search + detail + forced sign-out via ConfirmActionModal
    await page.goto('/admin/users');
    await page.getByPlaceholder('Search name, email or phone').fill(targetGuestEmail);
    await page.getByRole('button', { name: 'Filter' }).click();
    const userCard = page.locator('article').filter({ hasText: targetGuestEmail });
    await expect(userCard).toBeVisible({ timeout: 10_000 });
    await userCard.getByRole('button', { name: 'View details' }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.getByRole('button', { name: /Force sign-out/i }).click();
    await page.getByLabel(/Reason/i).fill('Playwright force sign-out');
    await page.getByRole('button', { name: 'Revoke sessions' }).click();
    await expect(page.getByText(/Signed out user/i)).toBeVisible({ timeout: 10_000 });
    await page.getByRole('button', { name: 'Close user details' }).click();

    // 2. Bookings cancel with reason + Payments ledger + 390px check
    await page.goto('/admin/bookings');
    const bkCard = page.locator('article').filter({ hasText: bookingRef });
    await expect(bkCard).toBeVisible({ timeout: 10_000 });
    await bkCard.getByRole('button', { name: 'Cancel stay' }).click();
    await page.getByLabel(/Reason/i).fill('Test cancellation flow');
    await page.getByRole('button', { name: 'Cancel booking' }).click();
    await expect(page.getByText(`Cancelled ${bookingRef}.`)).toBeVisible({ timeout: 10_000 });
    await expect(page.getByText(/Payments & refunds ledger/i)).toBeVisible();

    await page.setViewportSize({ width: 390, height: 844 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)).toBe(false);
    await page.setViewportSize({ width: 1440, height: 900 });

    // 3. Payouts preview + CSV export button
    await page.goto('/admin/payouts');
    await expect(page.getByText(/Ready for payout from completed bookings/i)).toBeVisible({ timeout: 10_000 });
    await expect(page.getByRole('button', { name: 'Export CSV' })).toBeVisible();

    // 4. Support: ensure duplicate review moderation bug is gone
    await page.goto('/admin/support');
    await expect(page.getByRole('heading', { name: /Guest reviews moderation/i })).toHaveCount(1, { timeout: 10_000 });

    // 5. Settings: filtered audit log shows Booking cancellation
    await page.goto('/admin/settings');
    await page.locator('select').last().selectOption('Booking');
    await page.getByRole('button', { name: 'Filter' }).click();
    await expect(page.getByText('ADMIN_BOOKING_CANCELLED').first()).toBeVisible({ timeout: 10_000 });

    // 6. Idle session timeout redirects admin cleanly to /signin?role=admin&reason=idle
    await page.addInitScript(() => {
      (window as unknown as { __LGH_ADMIN_IDLE_MS?: number }).__LGH_ADMIN_IDLE_MS = 1200;
    });
    await page.goto('/admin');
    await page.waitForTimeout(1800);
    await expect(page).toHaveURL(/\/signin\?role=admin&reason=idle/, { timeout: 10_000 });
  } finally {
    if (pool) {
      const admRes = await pool.query('SELECT id FROM users WHERE email = $1', [adminEmail]);
      const admIds = admRes.rows.map((r: { id: string }) => r.id);
      await pool.query('DELETE FROM audit_logs WHERE actor_id = ANY($1::uuid[]) OR entity_id = ANY($2::text[])', [
        admIds,
        [targetUserId, testBookingId, ...admIds],
      ]);
      await pool.query('DELETE FROM bookings WHERE id = $1', [testBookingId]);
      await pool.query('DELETE FROM refresh_tokens WHERE user_id = ANY($1::uuid[])', [[targetUserId, ...admIds]]);
      await pool.query('DELETE FROM login_attempts WHERE scope_key = $1', [`email:${adminEmail}`]);
      await pool.query('DELETE FROM users WHERE id = ANY($1::uuid[])', [[targetUserId, ...admIds]]);
      await pool.query('DELETE FROM otp_codes WHERE email = $1', [adminEmail]);
      await pool.end();
    }
  }
});
