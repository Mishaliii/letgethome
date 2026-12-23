import dotenv from 'dotenv';
import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { expect, test } from '@playwright/test';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });

test('E2E booking flow: search -> detail -> OTP sign-in -> mock pay -> guest ID + DB cleanup', async ({ page }) => {
  const testEmail = `pw-book-${Date.now()}@letgethome.com`;
  const pool = process.env.DATABASE_URL ? new pg.Pool({ connectionString: process.env.DATABASE_URL }) : null;
  const futureDate = new Date(Date.now() + 14 * 86_400_000).toISOString().slice(0, 10);

  try {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`/stays?q=Kochi&type=HOURLY&date=${futureDate}&startTime=14:00&hours=3&guests=2`);

    await expect(page.getByRole('heading', { name: 'Stays in Kochi' })).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText(/Marina Residency Suite|Palm Court Villa/).first()).toBeVisible({ timeout: 15_000 });

    // Open first stay detail
    await page.getByRole('link', { name: 'Book now' }).first().click();
    await expect(page).toHaveURL(/\/stays\/[0-9a-f-]+/);
    await expect(page.getByRole('heading', { name: 'Select your room' })).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText('Total', { exact: true })).toBeVisible({ timeout: 15_000 });

    // Mobile 390px horizontal overflow check on detail page
    await page.setViewportSize({ width: 390, height: 844 });
    const detailOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(detailOverflow).toBe(false);
    await page.setViewportSize({ width: 1440, height: 900 });

    // Continue to Checkout
    await page.getByRole('button', { name: /Reserve & Checkout/i }).click();
    await expect(page).toHaveURL(/\/checkout\?/);
    await expect(page.getByRole('heading', { name: 'Checkout' })).toBeVisible({ timeout: 15_000 });

    // Request OTP & verify with known test code hash written for this test email
    await page.getByLabel('Full name').fill('Playwright Booker');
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
      await expect(page.getByText(`Signed in as`)).toBeVisible({ timeout: 15_000 });
    }

    // Confirm hold + mock payment
    await page.getByRole('button', { name: 'Confirm & Pay (Mock)' }).click();
    await expect(page.getByRole('heading', { name: 'Booking Confirmed' })).toBeVisible({ timeout: 20_000 });

    // Capture guest ID
    await page.getByLabel('ID number').fill('PWID987654');
    await page.getByRole('button', { name: 'Save ID details' }).click();
    await expect(page.getByRole('button', { name: 'Guest ID saved' })).toBeVisible({ timeout: 15_000 });
  } finally {
    if (pool) {
      const userRes = await pool.query(`SELECT id FROM users WHERE email = $1 OR email LIKE 'pw-book-%'`, [testEmail]);
      const userIds = userRes.rows.map((r: { id: string }) => r.id);
      if (userIds.length > 0) {
        const bRes = await pool.query('SELECT id, reference_code FROM bookings WHERE guest_id = ANY($1::uuid[])', [userIds]);
        const bIds = bRes.rows.map((r: { id: string }) => r.id);
        const refCodes = bRes.rows.map((r: { reference_code: string }) => r.reference_code);
        if (bIds.length > 0) {
          for (const bid of bIds) {
            await pool.query(`DELETE FROM jobs WHERE payload::text LIKE $1`, [`%${bid}%`]);
          }
          for (const ref of refCodes) {
            await pool.query(`DELETE FROM jobs WHERE payload::text LIKE $1`, [`%${ref}%`]);
          }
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
      await pool.query(`DELETE FROM otp_codes WHERE email = $1 OR email LIKE 'pw-book-%'`, [testEmail]);
      await pool.end();
    }
  }
});

test('Results page has no horizontal scroll at 390px mobile viewport', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/stays?q=Kochi&type=HOURLY');
  await expect(page.getByRole('heading', { name: 'Stays in Kochi' })).toBeVisible({ timeout: 15_000 });
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth,
  );
  expect(overflow).toBe(false);
});
