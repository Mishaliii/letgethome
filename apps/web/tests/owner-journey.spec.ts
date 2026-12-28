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

async function signInOwnerOtp(page: import('@playwright/test').Page, pool: pg.Pool, email: string) {
  await page.goto('/owner');
  await expect(page).toHaveURL(/\/signin\?role=owner&redirect=%2Fowner/, { timeout: 15_000 });
  await page.getByRole('button', { name: 'Sign in with email OTP' }).click();
  await page.getByLabel('Owner email').fill(email);
  await page.getByRole('button', { name: 'Send OTP' }).click();
  await expect(page.getByLabel('6-digit OTP')).toBeVisible({ timeout: 15_000 });
  const code = '654321';
  const hash = crypto.createHmac('sha256', process.env.JWT_SECRET!).update(`${email}:${code}`).digest('hex');
  await pool.query(
    `UPDATE otp_codes SET code_hash = $1 WHERE id = (SELECT id FROM otp_codes WHERE email = $2 ORDER BY created_at DESC LIMIT 1)`,
    [hash, email],
  );
  await page.getByLabel('6-digit OTP').fill(code);
  await page.getByRole('button', { name: 'Verify & Sign in' }).click();
  await expect(page).toHaveURL('/owner', { timeout: 15_000 });
}

test('Owner journey stages: pending locked nav -> profile masking & KYC -> approved -> rejected resubmit -> live', async ({ page }) => {
  const ts = Date.now();
  const email = `pw-oj-${ts}@letgethome.com`;
  const propName = `PW Journey Stay ${ts}`;
  const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
  const uid = crypto.randomUUID();
  const oid = crypto.randomUUID();

  try {
    await pool.query(
      `INSERT INTO users (id, email, name, role, referral_code, updated_at) VALUES ($1, $2, $3, 'OWNER', $4, NOW())`,
      [uid, email, 'Journey Owner', `PWOJ${crypto.randomBytes(2).toString('hex').toUpperCase()}`],
    );
    await pool.query(
      `INSERT INTO owner_profiles (id, user_id, business_name, status) VALUES ($1, $2, $3, 'PENDING'::"OwnerStatus")`,
      [oid, uid, 'Journey Stays'],
    );

    // Stage 1: Pending owner sees locked nav items with reason, checklist, and completes masked profile + KYC
    await page.setViewportSize({ width: 1440, height: 900 });
    await signInOwnerOtp(page, pool, email);
    await expect(page.getByRole('heading', { name: 'Waiting for admin approval' })).toBeVisible({ timeout: 15_000 });
    await expect(page.getByRole('region', { name: 'Getting started checklist' })).toBeVisible();
    await expect(page.locator('[aria-disabled="true"]').filter({ hasText: 'Properties' })).toBeVisible();
    await expect(page.getByText('Pending approval').first()).toBeVisible();

    await page.goto('/owner/profile');
    await page.getByLabel('Phone number').fill('+919876500112');
    await page.getByLabel('Account holder name').fill('Journey Owner');
    await page.getByLabel('IFSC code').fill('SBIN0004321');
    await page.getByLabel(/Account number/i).fill('987654321098');
    await page.getByRole('button', { name: 'Save owner profile' }).click();
    await expect(page.getByText('Partner profile saved.')).toBeVisible({ timeout: 15_000 });
    await page.reload();
    await expect(page.getByLabel(/Account number/i)).toHaveValue('••••••1098');

    // Approve owner -> Stage 2/3 -> create property & submit for review (Stage 4)
    await pool.query(`UPDATE owner_profiles SET status = 'APPROVED'::"OwnerStatus", approved_at = NOW() WHERE id = $1`, [oid]);
    await page.goto('/owner/properties');
    await expect(page.getByRole('heading', { name: 'My properties' })).toBeVisible({ timeout: 15_000 });
    await page.getByRole('button', { name: 'Add property' }).click();
    await page.getByLabel('Property name').fill(propName);
    await page.getByLabel('Street address').fill('Beach Road, Fort Kochi');
    await page.getByLabel('Property description').fill('Comfortable stay with reliable Wi-Fi and hourly slots.');
    await page.getByLabel('Bedrooms').fill('2');
    await page.getByLabel('Bathrooms').fill('2');
    await page.getByLabel('Area sq ft').fill('900');
    await page.getByLabel('Property photos').setInputFiles({ name: 'stay.png', mimeType: 'image/png', buffer: PNG_1X1 });
    await page.getByRole('button', { name: 'Create property' }).click();
    await expect(page.getByText(propName)).toBeVisible({ timeout: 15_000 });

    // Simulate admin rejection -> Stage 6 (Rejected badge + reason + Edit & fix / Resubmit)
    await pool.query(
      `UPDATE properties SET status = 'DRAFT'::"PropertyStatus", rejection_reason = 'Add clearer exterior photo' WHERE owner_id = $1`,
      [oid],
    );
    await page.goto('/owner');
    await expect(page.getByText(/Listing changes requested by admin/i)).toBeVisible({ timeout: 15_000 });
    await page.getByRole('link', { name: 'Fix & resubmit', exact: true }).click();
    await expect(page.getByText('REJECTED', { exact: true })).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText('Admin feedback: Add clearer exterior photo')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Resubmit for approval' })).toBeVisible();

    // Activate property -> Stage 5 Live dashboard metrics, bookings filter & earnings summary
    await pool.query(
      `UPDATE properties SET status = 'ACTIVE'::"PropertyStatus", rejection_reason = NULL WHERE owner_id = $1`,
      [oid],
    );
    await page.goto('/owner');
    await expect(page.getByText(/Live partner account/i)).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText('Today occupancy')).toBeVisible();

    // Suspended state check (Stage 7)
    await pool.query(
      `UPDATE owner_profiles SET status = 'SUSPENDED'::"OwnerStatus", rejection_reason = 'KYC mismatch' WHERE id = $1`,
      [oid],
    );
    await page.goto('/owner');
    await expect(page.getByText('Account suspended', { exact: true })).toBeVisible({ timeout: 15_000 });
    await expect(page.getByRole('button', { name: 'Contact support' })).toBeVisible();
  } finally {
    const pRes = await pool.query('SELECT id FROM properties WHERE owner_id = $1', [oid]);
    const pIds = pRes.rows.map((r: { id: string }) => r.id);
    if (pIds.length > 0) {
      const photos = await pool.query('SELECT storage_key FROM property_photos WHERE property_id = ANY($1::uuid[])', [pIds]);
      for (const ph of photos.rows as Array<{ storage_key: string }>) {
        await fs.unlink(path.resolve(__dirname, '../../backend/uploads', ph.storage_key)).catch(() => {});
      }
      await pool.query('DELETE FROM property_photos WHERE property_id = ANY($1::uuid[])', [pIds]);
      await pool.query('DELETE FROM properties WHERE id = ANY($1::uuid[])', [pIds]);
    }
    await pool.query('DELETE FROM audit_logs WHERE actor_id = $1', [uid]);
    await pool.query('DELETE FROM owner_profiles WHERE id = $1', [oid]);
    await pool.query('DELETE FROM otp_codes WHERE email = $1', [email]);
    await pool.query('DELETE FROM refresh_tokens WHERE user_id = $1', [uid]);
    await pool.query('DELETE FROM users WHERE id = $1', [uid]);
    await pool.end();
  }
});
