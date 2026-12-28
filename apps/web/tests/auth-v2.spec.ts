import dotenv from 'dotenv';
import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { expect, test } from '@playwright/test';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });

test('Auth v2: signup with password + OTP verification, resend countdown survives reload, and password sign-in', async ({
  page,
}) => {
  const testEmail = `pw-authv2-${Date.now()}@letgethome.com`;
  const testPassword = 'KochiGuest2026!';
  const pool = process.env.DATABASE_URL ? new pg.Pool({ connectionString: process.env.DATABASE_URL }) : null;

  try {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/signin?mode=signup');
    const mobileOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    expect(mobileOverflow).toBe(false);

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.getByLabel('Full name').fill('Playwright Auth Guest');
    await page.getByLabel('Email address').fill(testEmail);
    await page.getByLabel('Password', { exact: true }).fill(testPassword);
    await page.getByLabel('Confirm password', { exact: true }).fill(testPassword);
    await page.getByRole('button', { name: 'Send verification code' }).click();

    await expect(page.getByLabel('6-digit OTP')).toBeVisible({ timeout: 15_000 });
    const resendBtn = page.getByRole('button', { name: /Resend in \d+s/ });
    await expect(resendBtn).toBeDisabled();

    let otpToUse = '482910';
    const demoBox = page.getByText(/Demo mode: your verification code is/i);
    if (await demoBox.isVisible().catch(() => false)) {
      const codeText = await demoBox.locator('code').innerText();
      if (/^\d{6}$/.test(codeText.trim())) {
        otpToUse = codeText.trim();
      }
    }

    // Reload page and verify server-backed resend countdown persists
    await page.reload();
    await expect(page.getByLabel('6-digit OTP')).toBeVisible({ timeout: 15_000 });
    await expect(page.getByRole('button', { name: /Resend in \d+s/ })).toBeDisabled();

    if (pool && process.env.JWT_SECRET) {
      const hash = crypto
        .createHmac('sha256', process.env.JWT_SECRET)
        .update(`${testEmail}:${otpToUse}`)
        .digest('hex');
      await pool.query(
        `UPDATE otp_codes SET code_hash = $1 WHERE id = (
           SELECT id FROM otp_codes WHERE email = $2 ORDER BY created_at DESC LIMIT 1
         )`,
        [hash, testEmail],
      );
    }

    await page.getByLabel('6-digit OTP').fill(otpToUse);
    await page.getByRole('button', { name: 'Verify & Create account' }).click();
    await expect(page).toHaveURL('/', { timeout: 15_000 });
    await expect(page.getByRole('button', { name: 'Sign out' }).first()).toBeVisible({ timeout: 15_000 });

    // Sign out and sign back in using email + password
    await page.getByRole('button', { name: 'Sign out' }).first().click();
    await expect(page).toHaveURL('/signin', { timeout: 15_000 });
    await expect(page.getByLabel('Email address')).toBeVisible({ timeout: 15_000 });
    await page.getByLabel('Email address').fill(testEmail);
    await page.getByLabel('Password', { exact: true }).fill(testPassword);
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    await expect(page).toHaveURL('/', { timeout: 15_000 });
    await expect(page.getByRole('button', { name: 'Sign out' }).first()).toBeVisible({ timeout: 15_000 });
  } finally {
    if (pool) {
      const userRes = await pool.query(`SELECT id FROM users WHERE email = $1 OR email LIKE 'pw-authv2-%'`, [testEmail]);
      const userIds = userRes.rows.map((r: { id: string }) => r.id);
      if (userIds.length > 0) {
        await pool.query('DELETE FROM audit_logs WHERE actor_id = ANY($1::uuid[])', [userIds]);
        await pool.query('DELETE FROM refresh_tokens WHERE user_id = ANY($1::uuid[])', [userIds]);
        await pool.query('DELETE FROM users WHERE id = ANY($1::uuid[])', [userIds]);
      }
      await pool.query(`DELETE FROM login_attempts WHERE scope_key = $1`, [`email:${testEmail}`]);
      await pool.query(`DELETE FROM pending_signups WHERE email = $1 OR email LIKE 'pw-authv2-%'`, [testEmail]);
      await pool.query(`DELETE FROM otp_codes WHERE email = $1 OR email LIKE 'pw-authv2-%'`, [testEmail]);
      await pool.query(`DELETE FROM jobs WHERE payload::text LIKE $1`, [`%${testEmail}%`]);
      await pool.end();
    }
  }
});
