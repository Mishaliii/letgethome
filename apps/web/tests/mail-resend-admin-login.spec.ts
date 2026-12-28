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

test('Sign-in role switch (User, Owner, Admin), console-mode honesty, admin:create + 2FA + forced password change', async ({
  page,
}) => {
  const ts = Date.now();
  const adminEmail = `pw-mra-adm-${ts}@letgethome.com`;
  const initPass = `InitAdminPass${ts}!`;
  const rotatedPass = `RotatedAdmin${ts}!`;
  const pool = process.env.DATABASE_URL ? new pg.Pool({ connectionString: process.env.DATABASE_URL }) : null;

  if (!pool || !process.env.JWT_SECRET) {
    throw new Error('DATABASE_URL and JWT_SECRET are required for mail-resend-admin-login Playwright test');
  }

  try {
    await page.setViewportSize({ width: 1440, height: 900 });

    // Create initial admin via compiled backend create-admin script (never logs secrets)
    execFileSync(process.execPath, [path.join(repoRoot, 'apps/backend/dist/scripts/create-admin.js')], {
      cwd: repoRoot,
      env: { ...process.env, ADMIN_EMAIL: adminEmail, ADMIN_INITIAL_PASSWORD: initPass },
      stdio: 'pipe',
    });

    await page.goto('/signin');

    // 1. Role switch renders User, Owner, Admin
    const roleGroup = page.getByRole('group', { name: 'Sign in as' });
    await expect(roleGroup.getByRole('button', { name: 'User' })).toBeVisible();
    await expect(roleGroup.getByRole('button', { name: 'Owner' })).toBeVisible();
    await expect(roleGroup.getByRole('button', { name: 'Admin' })).toBeVisible();

    // 2. Owner tab renders Owner sign in + Create account directly inside /signin
    await roleGroup.getByRole('button', { name: 'Owner' }).click();
    await expect(page.getByRole('heading', { name: 'Partner Owner sign in' })).toBeVisible();
    await expect(page.getByRole('tab', { name: 'Create account' })).toBeVisible();

    // 3. Console-mode honesty in User OTP flow (mock mailerProvider=console to test regardless of .env)
    await roleGroup.getByRole('button', { name: 'User' }).click();
    await page.getByRole('button', { name: 'Sign in with email OTP' }).click();
    await page.route('**/api/v1/auth/otp/request', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          message: 'OTP sent',
          expiresInMinutes: 10,
          retryAfterSeconds: 60,
          cooldownSeconds: 60,
          nextResendAt: new Date(Date.now() + 60_000).toISOString(),
          mailerProvider: 'console',
        }),
      });
    });
    await page.getByLabel('Email address').fill('console-honesty@letgethome.com');
    await page.getByRole('button', { name: 'Send OTP' }).click();
    await expect(page.getByText('Email is not configured. The code was printed in the server terminal.')).toBeVisible();
    await expect(page.getByText(/Verification code sent/i)).toHaveCount(0);
    await page.unroute('**/api/v1/auth/otp/request');

    // 4. Admin role switch -> no Create account tab, 2FA password -> OTP -> mustChangePassword
    await roleGroup.getByRole('button', { name: 'Admin' }).click();
    await expect(page.getByRole('tab', { name: 'Create account' })).toHaveCount(0);
    await expect(page.getByRole('heading', { name: 'Admin sign in' })).toBeVisible();

    // Non-admin or wrong password gets generic error
    await page.getByLabel('Admin email').fill(`not-admin-${ts}@letgethome.com`);
    await page.getByLabel('Admin password', { exact: true }).fill('SomeValidLength123!');
    await page.getByRole('button', { name: 'Continue to verification' }).click();
    await expect(page.getByText('Invalid email or password')).toBeVisible({ timeout: 15_000 });

    // Real admin step 1
    await page.getByLabel('Admin email').fill(adminEmail);
    await page.getByLabel('Admin password', { exact: true }).fill(initPass);
    await page.getByRole('button', { name: 'Continue to verification' }).click();
    await expect(page.getByLabel('Admin 6-digit verification code')).toBeVisible({ timeout: 15_000 });

    const otp1 = '612945';
    const hash1 = crypto.createHmac('sha256', process.env.JWT_SECRET).update(`${adminEmail}:${otp1}`).digest('hex');
    await pool.query(
      `UPDATE otp_codes SET code_hash = $1 WHERE id = (
         SELECT id FROM otp_codes WHERE email = $2 ORDER BY created_at DESC LIMIT 1
       )`,
      [hash1, adminEmail],
    );
    await page.getByLabel('Admin 6-digit verification code').fill(otp1);
    await page.getByRole('button', { name: 'Verify & Sign in as Admin' }).click();

    // First-login password change forced before dashboard access
    await expect(page.getByRole('heading', { name: 'Password change required' })).toBeVisible({ timeout: 15_000 });
    await page.getByLabel('Current password', { exact: true }).fill(initPass);
    await page.getByLabel('New password', { exact: true }).fill(rotatedPass);
    await page.getByLabel('Confirm new password', { exact: true }).fill(rotatedPass);
    await page.getByRole('button', { name: 'Update password' }).click();
    await expect(page.getByText('Password updated. Sign in with your new password.')).toBeVisible({ timeout: 15_000 });

    // Mobile 390px check
    await page.setViewportSize({ width: 390, height: 844 });
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    expect(overflow).toBe(false);
  } finally {
    if (pool) {
      const uRes = await pool.query(`SELECT id FROM users WHERE email = $1 OR email LIKE 'pw-mra-adm-%'`, [adminEmail]);
      const userIds = uRes.rows.map((r: { id: string }) => r.id);
      await pool.query(`DELETE FROM audit_logs WHERE entity_id = ANY($1::text[])`, [[...userIds, adminEmail]]);
      await pool.query(`DELETE FROM refresh_tokens WHERE user_id = ANY($1::uuid[])`, [userIds]);
      await pool.query(`DELETE FROM login_attempts WHERE scope_key LIKE $1 OR scope_key LIKE 'email:not-admin-%'`, [
        `email:${adminEmail}`,
      ]);
      await pool.query(`DELETE FROM otp_codes WHERE email = $1`, [adminEmail]);
      await pool.query(`DELETE FROM users WHERE id = ANY($1::uuid[])`, [userIds]);
      await pool.end();
    }
  }
});
