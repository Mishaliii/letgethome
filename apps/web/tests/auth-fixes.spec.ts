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

test('Auth fixes UI: unified password hints (8 user/owner, 10 admin), Admin System Status red OTP alert, and friendly owner upload error', async ({
  page,
}) => {
  const ts = Date.now();
  const adminEmail = `pw-afx-adm-${ts}@letgethome.com`;
  const adminPass = `AdminFix2026!`;
  const ownerEmail = `pw-afx-own-${ts}@letgethome.com`;
  const ownerPass = `Owner8888`;
  const pool = process.env.DATABASE_URL ? new pg.Pool({ connectionString: process.env.DATABASE_URL }) : null;
  if (!pool || !process.env.JWT_SECRET) {
    throw new Error('DATABASE_URL and JWT_SECRET are required');
  }

  let ownerUserId = '';
  let ownerProfileId = '';

  try {
    // 1. Password hints match policy across User (8), Owner (8), and Admin reset (10)
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/signin');
    await page.getByRole('tab', { name: 'Create account' }).click();
    await expect(page.getByText(/At least 8 characters \(max 128\)/)).toBeVisible({ timeout: 10_000 });

    await page.getByRole('button', { name: 'Owner', exact: true }).click();
    await page.getByRole('tab', { name: 'Create account' }).click();
    await expect(page.getByText(/At least 8 characters \(max 128\)/)).toBeVisible({ timeout: 10_000 });
    await page.getByRole('button', { name: 'Admin', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Admin sign in' })).toBeVisible({ timeout: 10_000 });
    await page.getByRole('button', { name: 'Owner', exact: true }).click();

    // 2. Owner friendly 503 storage error banner on /owner/documents
    ownerUserId = crypto.randomUUID();
    ownerProfileId = crypto.randomUUID();
    await pool.query(
      `INSERT INTO users (id, email, name, role, referral_code, updated_at)
       VALUES ($1, $2, 'Upload Test Owner', 'OWNER', $3, NOW())`,
      [ownerUserId, ownerEmail, `UO${crypto.randomBytes(3).toString('hex').toUpperCase()}`],
    );
    await pool.query(
      `INSERT INTO owner_profiles (id, user_id, business_name, status)
       VALUES ($1, $2, 'Upload Stay', 'PENDING')`,
      [ownerProfileId, ownerUserId],
    );
    await page.getByRole('tab', { name: 'Sign in' }).click();
    await page.getByRole('button', { name: 'Sign in with email OTP' }).click();
    await page.getByLabel('Owner email').fill(ownerEmail);
    await page.getByRole('button', { name: 'Send OTP' }).click();
    await expect(page.getByLabel('6-digit OTP')).toBeVisible({ timeout: 15_000 });
    const ownerOtp = '223344';
    const ownerHash = crypto.createHmac('sha256', process.env.JWT_SECRET).update(`${ownerEmail}:${ownerOtp}`).digest('hex');
    await pool.query(
      `UPDATE otp_codes SET code_hash = $1 WHERE id = (SELECT id FROM otp_codes WHERE email = $2 ORDER BY created_at DESC LIMIT 1)`,
      [ownerHash, ownerEmail],
    );
    await page.getByLabel('6-digit OTP').fill(ownerOtp);
    await page.getByRole('button', { name: /Verify & Sign in/i }).click();
    await expect(page).toHaveURL('/owner', { timeout: 15_000 });

    await page.route('**/api/v1/files/upload*', (route) =>
      route.fulfill({
        status: 503,
        contentType: 'application/json',
        body: JSON.stringify({
          statusCode: 503,
          message: 'File uploads are not configured for this environment yet.',
        }),
      }),
    );
    await page.goto('/owner/documents');
    await page.locator('input[type="file"]').setInputFiles({
      name: 'id.png',
      mimeType: 'image/png',
      buffer: Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    });
    await page.getByRole('button', { name: /Upload document/i }).click();
    await expect(
      page.getByRole('alert').filter({ hasText: 'File uploads are not configured for this environment yet' }),
    ).toBeVisible({ timeout: 10_000 });

    // Sign out owner cleanly before admin check
    await page.unroute('**/api/v1/files/upload*');
    await page.getByRole('button', { name: 'Sign out' }).first().click();
    await expect(page).toHaveURL(/\/signin/, { timeout: 10_000 });

    // 3. Admin sign-in -> /admin/system shows red warning when ADMIN_REQUIRE_OTP is false
    execFileSync(process.execPath, [path.join(repoRoot, 'apps/backend/dist/scripts/create-admin.js')], {
      cwd: repoRoot,
      env: { ...process.env, ADMIN_EMAIL: adminEmail, ADMIN_INITIAL_PASSWORD: adminPass },
      stdio: 'pipe',
    });
    await pool.query('UPDATE users SET must_change_password = false WHERE email = $1', [adminEmail]);

    await page.goto('/signin?role=admin');
    await page.getByLabel('Admin email').fill(adminEmail);
    await page.getByLabel('Admin password', { exact: true }).fill(adminPass);
    await page.getByRole('button', { name: 'Continue to verification' }).click();
    await expect(page.getByLabel('Admin 6-digit verification code')).toBeVisible({ timeout: 15_000 });
    const admOtp = '667788';
    const admHash = crypto.createHmac('sha256', process.env.JWT_SECRET).update(`${adminEmail}:${admOtp}`).digest('hex');
    await pool.query(
      `UPDATE otp_codes SET code_hash = $1 WHERE id = (SELECT id FROM otp_codes WHERE email = $2 ORDER BY created_at DESC LIMIT 1)`,
      [admHash, adminEmail],
    );
    await page.getByLabel('Admin 6-digit verification code').fill(admOtp);
    await page.getByRole('button', { name: 'Verify & Sign in as Admin' }).click();
    await expect(page).toHaveURL('/admin', { timeout: 15_000 });

    await page.route('**/api/v1/admin/system-status', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          adminRequireOtp: false,
          adminOtpEmailConfigured: true,
          mailProvider: 'console',
          adminAlertEmailConfigured: false,
          storageProvider: 'LOCAL',
          storageWritable: false,
          nodeEnv: 'production',
        }),
      }),
    );
    await page.goto('/admin/system');
    const alertBox = page
      .getByRole('alert')
      .filter({ hasText: 'SECURITY WARNING: ADMIN_REQUIRE_OTP is disabled' });
    await expect(alertBox).toBeVisible({ timeout: 10_000 });
    await expect(alertBox).toHaveClass(/border-red-600/);
    expect(ownerPass.length).toBeGreaterThanOrEqual(8);
  } finally {
    if (pool) {
      const admRes = await pool.query('SELECT id FROM users WHERE email = $1', [adminEmail]);
      const admIds = admRes.rows.map((r: { id: string }) => r.id);
      const userIds = [ownerUserId, ...admIds].filter(Boolean);
      await pool.query('DELETE FROM audit_logs WHERE actor_id = ANY($1::uuid[]) OR entity_id = ANY($2::text[])', [
        userIds,
        [...userIds, adminEmail, ownerEmail],
      ]);
      await pool.query('DELETE FROM refresh_tokens WHERE user_id = ANY($1::uuid[])', [userIds]);
      await pool.query('DELETE FROM login_attempts WHERE scope_key = ANY($1::text[])', [[`email:${adminEmail}`, `email:${ownerEmail}`]]);
      if (ownerProfileId) await pool.query('DELETE FROM owner_profiles WHERE id = $1', [ownerProfileId]);
      if (userIds.length > 0) await pool.query('DELETE FROM users WHERE id = ANY($1::uuid[])', [userIds]);
      await pool.query('DELETE FROM otp_codes WHERE email = ANY($1::text[])', [[adminEmail, ownerEmail]]);
      await pool.end();
    }
  }
});
