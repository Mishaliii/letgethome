import dotenv from 'dotenv';
import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { expect, test } from '@playwright/test';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });

test('Demo payments ON: shows test payment banner on checkout, confirmation card, and booking detail', async ({ page }) => {
  const testEmail = `pw-demopay-${Date.now()}@letgethome.com`;
  const pool = process.env.DATABASE_URL ? new pg.Pool({ connectionString: process.env.DATABASE_URL }) : null;
  const futureDate = new Date(Date.now() + 21 * 86_400_000).toISOString().slice(0, 10);

  try {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`/stays?q=Kochi&type=HOURLY&date=${futureDate}&startTime=14:00&hours=3&guests=2`);

    await expect(page.getByRole('heading', { name: 'Stays in Kochi' })).toBeVisible({ timeout: 15_000 });
    await page.getByRole('link', { name: 'Book now' }).first().click();
    await expect(page).toHaveURL(/\/stays\/[0-9a-f-]+/);
    await expect(page.getByRole('heading', { name: 'Select your room' })).toBeVisible({ timeout: 15_000 });

    await page.getByRole('button', { name: /Reserve & Checkout/i }).click();
    await expect(page).toHaveURL(/\/checkout\?/);
    await expect(page.getByRole('heading', { name: 'Checkout' })).toBeVisible({ timeout: 15_000 });

    await expect(page.getByText(/Test payment, no real money/i)).toBeVisible({ timeout: 15_000 });

    await page.getByLabel('Full name').fill('Demo Pay Tester');
    await page.getByLabel('Guest email').fill(testEmail);
    await page.getByRole('button', { name: 'Send OTP' }).click();
    await expect(page.getByLabel('6-digit OTP')).toBeVisible({ timeout: 15_000 });

    if (pool && process.env.JWT_SECRET) {
      const testOtp = '123456';
      const hash = crypto
        .createHmac('sha256', process.env.JWT_SECRET)
        .update(`${testEmail}:${testOtp}`)
        .digest('hex');
      await pool.query(
        `UPDATE otp_codes SET code_hash = $1 WHERE id = (
           SELECT id FROM otp_codes WHERE email = $2 ORDER BY created_at DESC LIMIT 1
         )`,
        [hash, testEmail],
      );
      await page.getByLabel('6-digit OTP').fill(testOtp);
      await page.getByRole('button', { name: 'Verify OTP' }).click();
      await expect(page.getByText('Signed in as')).toBeVisible({ timeout: 15_000 });
    }

    const payButton = page.getByRole('button', { name: 'Confirm & Pay (Mock)' });
    await expect(payButton).toBeEnabled({ timeout: 15_000 });
    await payButton.click();

    await expect(page.getByRole('heading', { name: 'Booking Confirmed' })).toBeVisible({ timeout: 20_000 });
    await expect(page.getByText('Test payment, no real money')).toBeVisible();

    if (pool) {
      const bRes = await pool.query(
        `SELECT b.id FROM bookings b JOIN users u ON u.id = b.guest_id WHERE u.email = $1 LIMIT 1`,
        [testEmail],
      );
      const bookingId = bRes.rows[0]?.id as string | undefined;
      if (bookingId) {
        await page.goto(`/bookings/${bookingId}`);
        await expect(page.getByText(/Test payment, no real money/i)).toBeVisible({ timeout: 15_000 });
      }
    }
  } finally {
    if (pool) {
      const userRes = await pool.query(`SELECT id FROM users WHERE email = $1 OR email LIKE 'pw-demopay-%'`, [testEmail]);
      const userIds = userRes.rows.map((r: { id: string }) => r.id);
      if (userIds.length > 0) {
        const bRes = await pool.query('SELECT id, reference_code FROM bookings WHERE guest_id = ANY($1::uuid[])', [userIds]);
        const bIds = bRes.rows.map((r: { id: string }) => r.id);
        const refCodes = bRes.rows.map((r: { reference_code: string }) => r.reference_code);
        for (const bid of bIds) {
          await pool.query(`DELETE FROM jobs WHERE payload::text LIKE $1`, [`%${bid}%`]);
        }
        for (const ref of refCodes) {
          await pool.query(`DELETE FROM jobs WHERE payload::text LIKE $1`, [`%${ref}%`]);
        }
        if (bIds.length > 0) {
          await pool.query('DELETE FROM ledger_entries WHERE booking_id = ANY($1::uuid[])', [bIds]);
          await pool.query('DELETE FROM refunds WHERE booking_id = ANY($1::uuid[])', [bIds]);
          await pool.query('DELETE FROM payments WHERE booking_id = ANY($1::uuid[])', [bIds]);
          await pool.query('DELETE FROM bookings WHERE id = ANY($1::uuid[])', [bIds]);
        }
        await pool.query(`DELETE FROM jobs WHERE payload::text LIKE $1`, [`%${testEmail}%`]);
        await pool.query(
          'DELETE FROM wallet_ledger WHERE wallet_id IN (SELECT id FROM wallets WHERE user_id = ANY($1::uuid[]))',
          [userIds],
        );
        await pool.query('DELETE FROM wallets WHERE user_id = ANY($1::uuid[])', [userIds]);
        for (const uid of userIds) {
          await pool.query('DELETE FROM idempotency_keys WHERE key LIKE $1', [`%${uid}%`]);
        }
        await pool.query('DELETE FROM refresh_tokens WHERE user_id = ANY($1::uuid[])', [userIds]);
        await pool.query('DELETE FROM users WHERE id = ANY($1::uuid[])', [userIds]);
      }
      await pool.query(`DELETE FROM otp_codes WHERE email = $1 OR email LIKE 'pw-demopay-%'`, [testEmail]);
      await pool.end();
    }
  }
});

test('Demo payments OFF: shows disabled alert and disables mock pay button', async ({ page }) => {
  await page.route('**/api/v1/payments/config', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ provider: 'MOCK', demoPaymentsEnabled: false }),
    });
  });

  const futureDate = new Date(Date.now() + 22 * 86_400_000).toISOString().slice(0, 10);
  await page.goto(`/stays?q=Kochi&type=HOURLY&date=${futureDate}&startTime=14:00&hours=3&guests=2`);
  await expect(page.getByRole('heading', { name: 'Stays in Kochi' })).toBeVisible({ timeout: 15_000 });
  await page.getByRole('link', { name: 'Book now' }).first().click();
  await expect(page.getByRole('heading', { name: 'Select your room' })).toBeVisible({ timeout: 15_000 });
  await page.getByRole('button', { name: /Reserve & Checkout/i }).click();
  await expect(page).toHaveURL(/\/checkout\?/);

  await expect(page.getByText(/Demo mock payment is currently turned off on this server/i)).toBeVisible({
    timeout: 15_000,
  });
  await expect(page.getByRole('button', { name: 'Confirm & Pay (Mock)' })).toBeDisabled();
});
