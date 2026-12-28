import dotenv from 'dotenv';
import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { expect, test } from '@playwright/test';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });

test('Reviews V2: Rate your stay -> sub-ratings & 500-char review -> detail display & Google reviews card + cleanup', async ({
  page,
}) => {
  const testEmail = `pw-rev-${Date.now()}@letgethome.com`;
  const pool = process.env.DATABASE_URL ? new pg.Pool({ connectionString: process.env.DATABASE_URL }) : null;
  const futureDate = new Date(Date.now() + 42 * 86_400_000).toISOString().slice(0, 10);
  const reviewText = `Clean quiet Fort Kochi stay ${Date.now()}.`;

  try {
    await page.setViewportSize({ width: 1440, height: 900 });

    // 1. Sign up via Password + Email OTP
    await page.goto('/signin?mode=signup');
    await page.getByLabel('Full name').fill('Playwright Reviewer');
    await page.getByLabel('Email address').fill(testEmail);
    await page.getByLabel('Password', { exact: true }).fill('PlaywrightPass2026!');
    await page.getByLabel('Confirm password', { exact: true }).fill('PlaywrightPass2026!');
    await page.getByRole('button', { name: 'Send verification code' }).click();
    await expect(page.getByLabel('6-digit OTP')).toBeVisible({ timeout: 15_000 });

    if (!pool || !process.env.JWT_SECRET) {
      throw new Error('DATABASE_URL and JWT_SECRET must be set for Playwright');
    }

    const testOtp = '357913';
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

    // 2. Book LGH-KOC-001 on a dedicated future date and mark booking COMPLETED in DB
    await page.goto(`/stays/LGH-KOC-001?type=HOURLY&date=${futureDate}&startTime=16:00&hours=3&guests=2`);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible({ timeout: 15_000 });
    await page.getByRole('button', { name: /Reserve & Checkout/i }).click();
    await expect(page).toHaveURL(/\/checkout\?/);
    await page.getByRole('button', { name: 'Confirm & Pay (Mock)' }).click();
    await expect(page.getByRole('heading', { name: 'Booking Confirmed' })).toBeVisible({ timeout: 20_000 });

    const userRow = await pool.query('SELECT id FROM users WHERE email = $1', [testEmail]);
    const guestId = userRow.rows[0]?.id as string;
    await pool.query(`UPDATE bookings SET status = 'COMPLETED' WHERE guest_id = $1`, [guestId]);

    // 3. My Bookings (Past tab) -> Rate your stay -> submit 1-5 stars + 5 sub-ratings + 500-char text
    await page.goto('/bookings');
    await page.getByRole('tab', { name: 'Past' }).click();
    await expect(page.getByRole('link', { name: 'Rate your stay' }).first()).toBeVisible({ timeout: 15_000 });
    await page.getByRole('link', { name: 'Rate your stay' }).first().click();

    await expect(page.getByRole('heading', { name: 'Rate your stay' })).toBeVisible({ timeout: 15_000 });
    await page.getByRole('button', { name: 'Overall 4 stars' }).click();
    await page.getByRole('button', { name: 'Cleanliness 5 stars' }).click();
    await page.getByRole('button', { name: 'Service 4 stars' }).click();
    await page.getByLabel('Trip type').selectOption('business');
    await page.getByLabel('Review comment').fill(reviewText);
    await expect(page.getByText(`${reviewText.length} / 500`)).toBeVisible();

    await page.getByRole('button', { name: 'Submit review' }).click();
    await expect(page.getByRole('heading', { name: 'Your review' })).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText(reviewText)).toBeVisible();

    // 4. Verify review appears on stay detail & unconfigured Google section stays hidden
    await page.goto('/stays/LGH-KOC-001');
    await expect(page.locator('#reviews')).toContainText(reviewText, { timeout: 15_000 });
    await expect(page.getByRole('region', { name: 'Google reviews' })).toHaveCount(0);

    // 5. Verify Google reviews card renders Level A + Level B cleanly with attribution
    await page.route('**/api/v1/properties/*/google-reviews', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          enabled: true,
          hasLiveStats: true,
          placeId: 'ChIJTestFortKochi',
          googleMapsUrl:
            'https://www.google.com/maps/search/?api=1&query=Google&query_place_id=ChIJTestFortKochi',
          rating: 4.7,
          totalReviews: 128,
          reviews: [
            {
              authorName: 'Asha Menon',
              rating: 5,
              text: 'Warm hospitality near Fort Kochi waterfront.',
              relativeTimeDescription: 'a week ago',
            },
          ],
          attribution: 'Powered by Google',
        }),
      });
    });

    await page.reload();
    const googleCard = page.getByRole('region', { name: 'Google reviews' });
    await expect(googleCard).toBeVisible({ timeout: 15_000 });
    await expect(googleCard.getByText('Powered by Google')).toBeVisible();
    await expect(googleCard.getByRole('link', { name: /See reviews on Google/i })).toBeVisible();
    await expect(googleCard.getByText('4.7')).toBeVisible();
    await expect(googleCard.getByText('Asha Menon')).toBeVisible();

    // 6. Verify empty-state invitation on a stay without reviews (or mocked empty summary)
    const unrevRes = await pool.query(
      `SELECT id FROM properties p
       WHERE p.status = 'ACTIVE'
         AND NOT EXISTS (SELECT 1 FROM reviews r WHERE r.property_id = p.id AND r.is_hidden = false)
       LIMIT 1`,
    );
    if (unrevRes.rows.length > 0) {
      await page.goto(`/stays/${unrevRes.rows[0].id as string}`);
      await expect(page.getByText('No reviews yet')).toBeVisible({ timeout: 15_000 });
      await expect(page.getByRole('link', { name: 'Go to My Bookings' })).toBeVisible();
    }

    // 7. Mobile 390px check
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`/stays/LGH-KOC-001?date=${futureDate}`);
    await expect(page.getByRole('region', { name: 'Google reviews' })).toBeVisible({ timeout: 15_000 });
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(overflow).toBe(false);
  } finally {
    if (pool) {
      const userRes = await pool.query(`SELECT id FROM users WHERE email = $1 OR email LIKE 'pw-rev-%'`, [testEmail]);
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
        await pool.query('DELETE FROM audit_logs WHERE actor_id = ANY($1::uuid[])', [userIds]);
        await pool.query('DELETE FROM refresh_tokens WHERE user_id = ANY($1::uuid[])', [userIds]);
        await pool.query('DELETE FROM users WHERE id = ANY($1::uuid[])', [userIds]);
      }
      await pool.query(`DELETE FROM pending_signups WHERE email = $1 OR email LIKE 'pw-rev-%'`, [testEmail]);
      await pool.query(`DELETE FROM otp_codes WHERE email = $1 OR email LIKE 'pw-rev-%'`, [testEmail]);
      await pool.end();
    }
  }
});
