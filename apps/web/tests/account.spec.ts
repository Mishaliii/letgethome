import dotenv from 'dotenv';
import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { expect, test } from '@playwright/test';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });

test('Account flow: OTP sign-in -> book & cancel with refund preview -> buy & redeem gift card -> wallet ledger + DB cleanup', async ({
  page,
}) => {
  const testEmail = `pw-acc-${Date.now()}@letgethome.com`;
  const pool = process.env.DATABASE_URL ? new pg.Pool({ connectionString: process.env.DATABASE_URL }) : null;
  const futureDate = new Date(Date.now() + 20 * 86_400_000).toISOString().slice(0, 10);

  try {
    await page.setViewportSize({ width: 1440, height: 900 });

    // 1. Sign up / sign in via /signin with Password + Email OTP
    await page.goto('/signin?mode=signup');
    await page.getByLabel('Full name').fill('Playwright Account Guest');
    await page.getByLabel('Email address').fill(testEmail);
    await page.getByLabel('Password', { exact: true }).fill('PlaywrightPass2026!');
    await page.getByLabel('Confirm password', { exact: true }).fill('PlaywrightPass2026!');
    await page.getByRole('button', { name: 'Send verification code' }).click();
    await expect(page.getByLabel('6-digit OTP')).toBeVisible({ timeout: 15_000 });

    if (!pool || !process.env.JWT_SECRET) {
      throw new Error('DATABASE_URL and JWT_SECRET must be set to verify OTP in Playwright');
    }

    const testOtp = '246810';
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
    await page.getByRole('button', { name: 'Verify & Create account' }).click();
    await expect(page).toHaveURL('/', { timeout: 15_000 });
    await expect(page.getByRole('button', { name: 'Sign out' }).first()).toBeVisible({ timeout: 15_000 });

    // 2. Book a stay on /stays -> /checkout -> Mock Pay, then cancel on /bookings/[id]
    await page.goto(`/stays?q=Kochi&type=HOURLY&date=${futureDate}&startTime=14:00&hours=3&guests=2`);
    await page.getByRole('link', { name: 'Book now' }).first().click();
    await expect(page).toHaveURL(/\/stays\/[0-9a-f-]+/);
    await page.getByRole('button', { name: /Reserve & Checkout/i }).click();
    await expect(page).toHaveURL(/\/checkout\?/);
    await page.getByRole('button', { name: 'Confirm & Pay (Mock)' }).click();
    await expect(page.getByRole('heading', { name: 'Booking Confirmed' })).toBeVisible({ timeout: 20_000 });

    await page.goto('/bookings');
    await expect(page.getByRole('heading', { name: 'My bookings' })).toBeVisible({ timeout: 15_000 });
    await page.getByRole('link', { name: 'Manage booking' }).first().click();
    await expect(page.getByRole('heading', { name: /Cancel booking & refund preview/i })).toBeVisible({
      timeout: 15_000,
    });
    await expect(page.getByText(/Estimated refund:/)).toBeVisible();
    await page.getByRole('button', { name: 'Confirm cancellation' }).click();
    await expect(page.getByText(/Booking cancelled\./)).toBeVisible({ timeout: 15_000 });

    // 3. Buy, mock-activate, and redeem a gift card into the wallet
    await page.goto('/gift-cards');
    await expect(page.getByRole('heading', { name: 'Gift cards' })).toBeVisible({ timeout: 15_000 });
    await page.getByLabel('Amount (INR, minimum ₹100)').fill('500');
    await page.getByLabel('Recipient email').fill(testEmail);
    await page.getByRole('button', { name: 'Purchase gift card' }).click();

    await expect(page.getByRole('button', { name: 'Complete Mock Payment & Activate' })).toBeVisible({
      timeout: 15_000,
    });
    await page.getByRole('button', { name: 'Complete Mock Payment & Activate' }).click();
    await expect(page.getByText(/is now ACTIVE and ready to redeem\./)).toBeVisible({ timeout: 15_000 });

    await page.getByRole('button', { name: 'Redeem to wallet' }).click();
    await expect(page.getByText(/Added ₹500\.00 to wallet\./)).toBeVisible({ timeout: 15_000 });

    // 4. Verify wallet balance & ledger reflect gift card redemption
    await page.goto('/wallet');
    await expect(page.getByText('₹500.00').first()).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText('GIFT_CARD_REDEEM')).toBeVisible({ timeout: 15_000 });

    // 5. Verify 390px mobile responsiveness across key account pages
    await page.setViewportSize({ width: 390, height: 844 });
    for (const route of ['/account', '/bookings', '/wallet', '/rewards', '/wishlist', '/gift-cards']) {
      await page.goto(route);
      await expect(page.getByRole('heading').first()).toBeVisible({ timeout: 15_000 });
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth,
      );
      expect(overflow).toBe(false);
    }
  } finally {
    if (pool) {
      const userRes = await pool.query(`SELECT id FROM users WHERE email = $1 OR email LIKE 'pw-acc-%'`, [testEmail]);
      const userIds = userRes.rows.map((r: { id: string }) => r.id);
      if (userIds.length > 0) {
        const gcRes = await pool.query(
          'SELECT id, payment_id FROM gift_cards WHERE purchaser_id = ANY($1::uuid[]) OR redeemed_by = ANY($1::uuid[])',
          [userIds],
        );
        const gcPaymentIds = gcRes.rows
          .map((r: { payment_id: string | null }) => r.payment_id)
          .filter((v): v is string => Boolean(v));
        await pool.query(
          'DELETE FROM gift_cards WHERE purchaser_id = ANY($1::uuid[]) OR redeemed_by = ANY($1::uuid[])',
          [userIds],
        );
        if (gcPaymentIds.length > 0) {
          await pool.query('DELETE FROM payments WHERE id = ANY($1::uuid[])', [gcPaymentIds]);
        }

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
          await pool.query('DELETE FROM reviews WHERE booking_id = ANY($1::uuid[])', [bIds]);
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
        await pool.query('DELETE FROM wishlist WHERE user_id = ANY($1::uuid[])', [userIds]);
        await pool.query('DELETE FROM audit_logs WHERE actor_id = ANY($1::uuid[])', [userIds]);
        await pool.query('DELETE FROM refresh_tokens WHERE user_id = ANY($1::uuid[])', [userIds]);
        await pool.query('DELETE FROM users WHERE id = ANY($1::uuid[])', [userIds]);
      }
      await pool.query(`DELETE FROM pending_signups WHERE email = $1 OR email LIKE 'pw-acc-%'`, [testEmail]);
      await pool.query(`DELETE FROM otp_codes WHERE email = $1 OR email LIKE 'pw-acc-%'`, [testEmail]);
      await pool.end();
    }
  }
});
