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

async function applyKnownOtp(pool: pg.Pool, email: string, code: string) {
  const hash = crypto.createHmac('sha256', process.env.JWT_SECRET!).update(`${email}:${code}`).digest('hex');
  await pool.query(
    `UPDATE otp_codes SET code_hash = $1 WHERE id = (
       SELECT id FROM otp_codes WHERE email = $2 ORDER BY created_at DESC LIMIT 1
     )`,
    [hash, email],
  );
}

test('Auth portals: 404 /admin & robots, User signup redirect + sign-out, Owner signup -> Admin approval -> profile name edit', async ({
  page,
}) => {
  const ts = Date.now();
  const userEmail = `pw-ap-user-${ts}@letgethome.com`;
  const ownerEmail = `pw-ap-owner-${ts}@letgethome.com`;
  const adminEmail = `pw-ap-admin-${ts}@letgethome.com`;
  const ownerPhone = `+919844${String(ts).slice(-6)}`;
  const ownerBiz = `PW Portal Homestay ${ts}`;
  const adminPass = `AdminPortalPass${ts}!`;
  const pool = process.env.DATABASE_URL ? new pg.Pool({ connectionString: process.env.DATABASE_URL }) : null;

  if (!pool || !process.env.JWT_SECRET) {
    throw new Error('DATABASE_URL and JWT_SECRET are required');
  }

  try {
    await page.setViewportSize({ width: 1440, height: 900 });

    // 1. /admin shows 404 when signed out; /robots.txt & X-Robots-Tag present
    const adminRes = await page.goto('/admin');
    expect(adminRes?.headers()['x-robots-tag']).toContain('noindex');
    await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible({ timeout: 10_000 });
    await expect(page.getByText('Operations Admin Panel')).toHaveCount(0);

    const robotsResp = await page.request.get('/robots.txt');
    expect(robotsResp.ok()).toBe(true);
    const robotsTxt = await robotsResp.text();
    expect(robotsTxt).toContain('/admin');
    expect(robotsTxt).toContain('/owner');

    // 2. /owner redirects signed-out visitors to /signin?role=owner
    await page.goto('/owner');
    await expect(page).toHaveURL(/\/signin\?role=owner&redirect=%2Fowner/);
    await expect(page.getByRole('heading', { name: 'Partner Owner sign in' })).toBeVisible();

    // 3. User tab: "Too short" password hint, inline validation, signup with ?redirect=/wishlist, 404 on /admin, one-click Sign out -> /signin
    await page.goto('/signin?mode=signup&redirect=%2Fwishlist');
    await expect(page.getByRole('group', { name: 'Sign in as' }).getByRole('button', { name: 'User' })).toBeVisible();
    await page.getByLabel('Password', { exact: true }).fill('short1');
    await expect(page.getByText('Too short')).toBeVisible();

    await page.getByLabel('Full name').fill('Portal User');
    await page.getByLabel('Email address').fill(userEmail);
    await page.getByLabel('Password', { exact: true }).fill('PortalUserPass2026!');
    await page.getByLabel('Confirm password', { exact: true }).fill('PortalUserPass2026!');
    await page.getByRole('button', { name: 'Send verification code' }).click();
    await expect(page.getByLabel('6-digit OTP')).toBeVisible({ timeout: 15_000 });

    await applyKnownOtp(pool, userEmail, '135791');
    await page.getByLabel('6-digit OTP').fill('135791');
    await page.getByRole('button', { name: 'Verify & Create account' }).click();
    await expect(page).toHaveURL(/\/wishlist/, { timeout: 15_000 });

    // Signed-in User still sees 404 on /admin and /owner
    await page.goto('/admin');
    await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible({ timeout: 10_000 });
    await page.goto('/owner');
    await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible({ timeout: 10_000 });

    // One-click Sign out from /account goes directly to /signin
    await page.goto('/account');
    await expect(page.getByLabel('Full name')).toBeVisible({ timeout: 15_000 });
    await page.getByRole('button', { name: 'Sign out' }).first().click();
    await expect(page).toHaveURL('/signin', { timeout: 15_000 });

    // 4. Owner signup inside Owner tab -> immediate /owner waiting banner -> Sign out
    await page.getByRole('group', { name: 'Sign in as' }).getByRole('button', { name: 'Owner' }).click();
    await page.getByRole('tab', { name: 'Create account' }).click();
    await page.getByLabel('Password', { exact: true }).fill('Owner10chr');
    await expect(page.getByText('Too short')).toBeVisible();

    await page.getByLabel('Full name').fill('Portal Owner');
    await page.getByLabel('Business or homestay name').fill(ownerBiz);
    await page.getByLabel('Email address').fill(ownerEmail);
    await page.getByLabel('Phone number').fill(ownerPhone);
    await page.getByLabel('Password', { exact: true }).fill('OwnerSecretPass2026!');
    await page.getByLabel('Confirm password', { exact: true }).fill('OwnerSecretPass2026!');
    await page.getByRole('button', { name: 'Send verification code' }).click();
    await expect(page.getByLabel('6-digit OTP')).toBeVisible({ timeout: 15_000 });

    await applyKnownOtp(pool, ownerEmail, '246802');
    await page.getByLabel('6-digit OTP').fill('246802');
    await page.getByRole('button', { name: 'Verify & Register Owner account' }).click();
    await expect(page).toHaveURL('/owner', { timeout: 15_000 });
    await expect(page.getByRole('heading', { name: 'Waiting for admin approval' })).toBeVisible({ timeout: 15_000 });
    await page.getByRole('button', { name: 'Sign out' }).first().click();
    await expect(page).toHaveURL('/signin', { timeout: 15_000 });

    // 5. Admin signs in on /signin -> approves Owner -> edits Admin display name
    execFileSync(process.execPath, [path.join(repoRoot, 'apps/backend/dist/scripts/create-admin.js')], {
      cwd: repoRoot,
      env: { ...process.env, ADMIN_EMAIL: adminEmail, ADMIN_INITIAL_PASSWORD: adminPass },
      stdio: 'pipe',
    });
    await pool.query('UPDATE users SET must_change_password = false WHERE email = $1', [adminEmail]);

    await page.getByRole('group', { name: 'Sign in as' }).getByRole('button', { name: 'Admin' }).click();
    await page.getByLabel('Admin email').fill(adminEmail);
    await page.getByLabel('Admin password', { exact: true }).fill(adminPass);
    await page.getByRole('button', { name: 'Continue to verification' }).click();
    await expect(page.getByLabel('Admin 6-digit verification code')).toBeVisible({ timeout: 15_000 });

    await applyKnownOtp(pool, adminEmail, '918273');
    await page.getByLabel('Admin 6-digit verification code').fill('918273');
    await page.getByRole('button', { name: 'Verify & Sign in as Admin' }).click();
    await expect(page).toHaveURL('/admin', { timeout: 15_000 });

    // Admin edits own display name
    await page.getByLabel('Display name').fill('Lead Portal Admin');
    await page.getByRole('button', { name: 'Save name' }).click();
    await expect(page.getByText('Admin profile updated.')).toBeVisible({ timeout: 10_000 });
    await expect(page.getByText(`Admin: Lead Portal Admin (${adminEmail})`)).toBeVisible();

    // Approve owner
    await page.goto('/admin/approvals');
    const card = page.locator('article').filter({ hasText: ownerEmail });
    await expect(card).toBeVisible({ timeout: 15_000 });
    await card.getByRole('button', { name: 'Approve owner' }).click();
    await expect(page.getByText(`Approved owner ${ownerBiz}.`)).toBeVisible({ timeout: 15_000 });
    await page.getByRole('button', { name: 'Sign out' }).first().click();
    await expect(page).toHaveURL('/signin', { timeout: 15_000 });

    // Owner signs back in -> unblocked and APPROVED
    await page.getByRole('group', { name: 'Sign in as' }).getByRole('button', { name: 'Owner' }).click();
    await page.getByLabel('Owner email').fill(ownerEmail);
    await page.getByLabel('Password', { exact: true }).fill('OwnerSecretPass2026!');
    await page.getByRole('button', { name: 'Sign in as Owner' }).click();
    await expect(page).toHaveURL('/owner', { timeout: 15_000 });
    await expect(page.getByText('Account: APPROVED')).toBeVisible({ timeout: 15_000 });
    await expect(page.getByRole('heading', { name: 'Waiting for admin approval' })).toHaveCount(0);
  } finally {
    if (pool) {
      const emails = [userEmail, ownerEmail, adminEmail];
      const uRes = await pool.query('SELECT id FROM users WHERE email = ANY($1::text[])', [emails]);
      const userIds = uRes.rows.map((r: { id: string }) => r.id);
      const oRes = await pool.query('SELECT id FROM owner_profiles WHERE user_id = ANY($1::uuid[])', [userIds]);
      const ownerIds = oRes.rows.map((r: { id: string }) => r.id);
      await pool.query('DELETE FROM jobs WHERE payload::text LIKE $1 OR payload::text LIKE $2', [
        `%${ownerEmail}%`,
        `%${userEmail}%`,
      ]);
      await pool.query('DELETE FROM audit_logs WHERE actor_id = ANY($1::uuid[]) OR entity_id = ANY($2::text[])', [
        userIds,
        [...userIds, ...ownerIds, ...emails],
      ]);
      await pool.query('DELETE FROM refresh_tokens WHERE user_id = ANY($1::uuid[])', [userIds]);
      await pool.query('DELETE FROM login_attempts WHERE scope_key = ANY($1::text[])', [
        emails.map((e) => `email:${e}`),
      ]);
      await pool.query('DELETE FROM pending_signups WHERE email = ANY($1::text[])', [emails]);
      await pool.query('DELETE FROM otp_codes WHERE email = ANY($1::text[])', [emails]);
      await pool.query(
        'DELETE FROM wallet_ledger WHERE wallet_id IN (SELECT id FROM wallets WHERE user_id = ANY($1::uuid[]))',
        [userIds],
      );
      await pool.query('DELETE FROM wallets WHERE user_id = ANY($1::uuid[])', [userIds]);
      await pool.query('DELETE FROM wishlist WHERE user_id = ANY($1::uuid[])', [userIds]);
      await pool.query('DELETE FROM owner_profiles WHERE id = ANY($1::uuid[])', [ownerIds]);
      await pool.query('DELETE FROM users WHERE id = ANY($1::uuid[])', [userIds]);
      await pool.end();
    }
  }
});
