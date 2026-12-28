import dotenv from 'dotenv';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { expect, test } from '@playwright/test';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });

const PNG_1X1 = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
);

async function signInOwnerViaOtp(page: import('@playwright/test').Page, pool: pg.Pool, email: string) {
  await page.goto('/owner');
  await expect(page).toHaveURL(/\/signin\?role=owner&redirect=%2Fowner/, { timeout: 15_000 });
  await expect(page.getByRole('heading', { name: 'Partner Owner sign in' })).toBeVisible({ timeout: 15_000 });
  await page.getByRole('button', { name: 'Sign in with email OTP' }).click();
  await page.getByLabel('Owner email').fill(email);
  await page.getByRole('button', { name: 'Send OTP' }).click();
  await expect(page.getByLabel('6-digit OTP')).toBeVisible({ timeout: 15_000 });

  const testOtp = '654321';
  const hash = crypto
    .createHmac('sha256', process.env.JWT_SECRET!)
    .update(`${email}:${testOtp}`)
    .digest('hex');
  await pool.query(
    `UPDATE otp_codes SET code_hash = $1 WHERE id = (
       SELECT id FROM otp_codes WHERE email = $2 ORDER BY created_at DESC LIMIT 1
     )`,
    [hash, email],
  );
  await page.getByLabel('6-digit OTP').fill(testOtp);
  await page.getByRole('button', { name: 'Verify & Sign in' }).click();
  await expect(page).toHaveURL('/owner', { timeout: 15_000 });
}

test('Owner panel: pending approval gate + approved owner adds property with photos and submits for review', async ({
  page,
}) => {
  const ts = Date.now();
  const pendingEmail = `pw-own-pend-${ts}@letgethome.com`;
  const approvedEmail = `pw-own-app-${ts}@letgethome.com`;
  const propName = `PW Test Residency ${ts}`;
  const pool = process.env.DATABASE_URL ? new pg.Pool({ connectionString: process.env.DATABASE_URL }) : null;

  if (!pool || !process.env.JWT_SECRET) {
    throw new Error('DATABASE_URL and JWT_SECRET are required for owner Playwright test');
  }

  try {
    // Seed a PENDING owner and an APPROVED owner
    for (const cfg of [
      { email: pendingEmail, status: 'PENDING', name: 'Pending Owner', biz: 'Pending Stays' },
      { email: approvedEmail, status: 'APPROVED', name: 'Approved Owner', biz: 'Approved Stays' },
    ]) {
      const uid = crypto.randomUUID();
      const oid = crypto.randomUUID();
      await pool.query(
        `INSERT INTO users (id, email, name, role, referral_code, updated_at)
         VALUES ($1, $2, $3, 'OWNER', $4, NOW())`,
        [uid, cfg.email, cfg.name, `PWO${crypto.randomBytes(3).toString('hex').toUpperCase()}`],
      );
      await pool.query(
        `INSERT INTO owner_profiles (id, user_id, business_name, status)
         VALUES ($1, $2, $3, $4::"OwnerStatus")`,
        [oid, uid, cfg.biz, cfg.status],
      );
    }

    // 1. Verify waiting-for-approval screen for PENDING owner
    await page.setViewportSize({ width: 1440, height: 900 });
    await signInOwnerViaOtp(page, pool, pendingEmail);
    await expect(page.getByRole('heading', { name: 'Waiting for admin approval' })).toBeVisible({
      timeout: 15_000,
    });

    // Sign out via /account context clear or fresh context for APPROVED owner
    await page.context().clearCookies();

    // 2. Sign in as APPROVED owner -> add property with uploaded photo -> submit for approval
    await signInOwnerViaOtp(page, pool, approvedEmail);
    await expect(page.getByText('Account: APPROVED')).toBeVisible({ timeout: 15_000 });

    await page.goto('/owner/properties');
    await expect(page.getByRole('heading', { name: 'My properties' })).toBeVisible({ timeout: 15_000 });
    await page.getByRole('button', { name: 'Add property' }).click();

    await page.getByLabel('Property name').fill(propName);
    await page.getByLabel('Street address').fill('12 Marine Drive Walkway, Kochi');
    await page.getByLabel('Property description').fill('Spacious test property with clean hourly rooms.');
    await page.getByLabel('Bedrooms').fill('2');
    await page.getByLabel('Bathrooms').fill('2');
    await page.getByLabel('Area sq ft').fill('850');
    await page.getByLabel('Proposed star class').selectOption('4');
    await page.getByLabel('Property photos').setInputFiles({
      name: 'stay-sample.png',
      mimeType: 'image/png',
      buffer: PNG_1X1,
    });
    await expect(page.getByText('1 photo queued for upload')).toBeVisible();
    await page.getByRole('button', { name: 'Create property' }).click();

    await expect(page.getByText(propName)).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText(/1 photos · 0 rooms/)).toBeVisible();
    await expect(page.getByText('DRAFT', { exact: true })).toBeVisible();

    // Incomplete listing submit shows clear fieldErrors
    await page.getByRole('button', { name: 'Submit for approval' }).first().click();
    await expect(page.getByText(/Please complete required listing fields/i)).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText(/Add an About description/i)).toBeVisible();
    await expect(page.getByText(/Add at least 1 active room/i)).toBeVisible();

    // Edit property to add About + nearby place + FAQ, then add room in /owner/rooms
    await page.getByRole('button', { name: 'Edit' }).first().click();
    await page.getByLabel('About property').fill('Waterfront boutique villa with quiet sunlit rooms and nearby ferry links.');
    await page.getByRole('button', { name: 'Add nearby place' }).click();
    await page.getByLabel('Nearby place 1 name').fill('Ernakulam Jetty');
    await page.getByRole('button', { name: 'Add FAQ' }).click();
    await page.getByLabel('FAQ 1 question').fill('Are late check-ins supported?');
    await page.getByLabel('FAQ 1 answer').fill('Yes, front desk operates late.');
    await page.getByRole('button', { name: 'Save changes' }).click();
    await expect(page.getByRole('button', { name: 'Save changes' })).toHaveCount(0, { timeout: 15_000 });
    await expect(page.getByRole('heading', { name: propName, exact: true })).toBeVisible({ timeout: 15_000 });

    await page.goto('/owner/rooms');
    await page.getByLabel('Room name').fill('Harbour Suite 101');
    await page.getByLabel('Room size sqm').fill('28');
    await page.getByLabel('Balcony or terrace').check();
    await page.getByRole('button', { name: 'Add room' }).click();
    await expect(page.getByText('Room added.')).toBeVisible({ timeout: 15_000 });

    await page.goto('/owner/properties');
    await page.getByRole('button', { name: 'Submit for approval' }).first().click();
    await expect(page.getByText('PENDING_REVIEW', { exact: true })).toBeVisible({ timeout: 15_000 });

    // 3. Mobile 390px horizontal overflow check
    await page.setViewportSize({ width: 390, height: 844 });
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(overflow).toBe(false);
  } finally {
    const userRes = await pool.query(
      `SELECT id FROM users WHERE email = ANY($1::text[]) OR email LIKE 'pw-own-%'`,
      [[pendingEmail, approvedEmail]],
    );
    const userIds = userRes.rows.map((r: { id: string }) => r.id);
    if (userIds.length > 0) {
      const ownerRes = await pool.query(
        'SELECT id FROM owner_profiles WHERE user_id = ANY($1::uuid[])',
        [userIds],
      );
      const ownerIds = ownerRes.rows.map((r: { id: string }) => r.id);
      if (ownerIds.length > 0) {
        const propRes = await pool.query(
          'SELECT id FROM properties WHERE owner_id = ANY($1::uuid[])',
          [ownerIds],
        );
        const propIds = propRes.rows.map((r: { id: string }) => r.id);
        if (propIds.length > 0) {
          const phRes = await pool.query(
            'SELECT storage_key FROM property_photos WHERE property_id = ANY($1::uuid[])',
            [propIds],
          );
          for (const row of phRes.rows as Array<{ storage_key: string }>) {
            const fp = path.resolve(
              __dirname,
              '../../backend',
              process.env.LOCAL_STORAGE_DIR ?? './uploads',
              row.storage_key,
            );
            await fs.rm(fp, { force: true }).catch(() => {});
          }
          await pool.query('DELETE FROM property_photos WHERE property_id = ANY($1::uuid[])', [propIds]);
          await pool.query('DELETE FROM property_amenities WHERE property_id = ANY($1::uuid[])', [propIds]);
          await pool.query('DELETE FROM properties WHERE id = ANY($1::uuid[])', [propIds]);
        }
        await pool.query('DELETE FROM documents WHERE owner_id = ANY($1::uuid[])', [ownerIds]);
        await pool.query('DELETE FROM owner_profiles WHERE id = ANY($1::uuid[])', [ownerIds]);
      }
      await pool.query('DELETE FROM audit_logs WHERE actor_id = ANY($1::uuid[])', [userIds]);
      await pool.query('DELETE FROM refresh_tokens WHERE user_id = ANY($1::uuid[])', [userIds]);
      await pool.query('DELETE FROM users WHERE id = ANY($1::uuid[])', [userIds]);
    }
    await pool.query(
      `DELETE FROM otp_codes WHERE email = ANY($1::text[]) OR email LIKE 'pw-own-%'`,
      [[pendingEmail, approvedEmail]],
    );
    await pool.query(
      `DELETE FROM jobs WHERE payload::text LIKE $1 OR payload::text LIKE $2`,
      [`%${pendingEmail}%`, `%${approvedEmail}%`],
    );
    await pool.end();
  }
});
