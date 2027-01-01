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

test('Admin team, owner approval state UI, unlock sign-in, fixed left rail, session expired & sign-in tabs isolation', async ({
  page,
}) => {
  const ts = Date.now();
  const adminEmail = `pw-admt-${ts}@letgethome.com`;
  const adminPass = `AdminTeamPw${ts}!`;
  const createdAdminEmail = `pw-admt-new-${ts}@letgethome.com`;
  const ownerEmail = `pw-admt-own-${ts}@letgethome.com`;
  const lockedGuestEmail = `pw-admt-guest-${ts}@letgethome.com`;
  const allEmails = [adminEmail, createdAdminEmail, ownerEmail, lockedGuestEmail];

  const pool = process.env.DATABASE_URL ? new pg.Pool({ connectionString: process.env.DATABASE_URL }) : null;
  if (!pool) throw new Error('DATABASE_URL is required');

  let ownerUserId = '';
  let ownerProfileId = '';
  let guestUserId = '';

  try {
    // 1. Sign-in tabs isolation & input names/autocomplete
    await page.setViewportSize({ width: 1366, height: 768 });
    await page.goto('/signin');

    await page.locator('#user-signin-email').fill('user.typed@example.com');
    await page.locator('#user-signin-password').fill('UserPass123');
    expect(await page.locator('#user-signin-email').getAttribute('name')).toBe('user-signin-email');
    expect(await page.locator('#user-signin-email').getAttribute('autocomplete')).toContain('section-user-signin');

    await page.getByRole('tab', { name: 'Create account' }).click();
    await expect(page.locator('#user-signup-email')).toHaveValue('');
    await page.locator('#user-signup-email').fill('signup.typed@example.com');
    expect(await page.locator('#user-signup-email').getAttribute('name')).toBe('user-signup-email');

    await page.getByRole('button', { name: 'Owner', exact: true }).click();
    await expect(page.locator('#owner-signin-email')).toHaveValue('');
    await expect(page.locator('#owner-signin-password')).toHaveValue('');
    expect(await page.locator('#owner-signin-email').getAttribute('name')).toBe('owner-signin-email');
    expect(await page.locator('#owner-signin-email').getAttribute('autocomplete')).toContain('section-owner-signin');
    await page.locator('#owner-signin-email').fill('owner.typed@example.com');

    await page.getByRole('button', { name: 'Admin', exact: true }).click();
    await expect(page.locator('#admin-login-email')).toHaveValue('');
    await expect(page.locator('#admin-login-password')).toHaveValue('');
    expect(await page.locator('#admin-login-email').getAttribute('name')).toBe('admin-signin-email');
    expect(await page.locator('#admin-login-email').getAttribute('autocomplete')).toContain('section-admin-signin');

    // 2. Seed admin via admin:create CLI, pending owner, and locked guest
    execFileSync(process.execPath, [path.join(repoRoot, 'apps/backend/dist/scripts/create-admin.js')], {
      cwd: repoRoot,
      env: { ...process.env, ADMIN_EMAIL: adminEmail, ADMIN_INITIAL_PASSWORD: adminPass },
      stdio: 'pipe',
    });
    await pool.query(`UPDATE users SET must_change_password = false WHERE email = $1`, [adminEmail]);

    ownerUserId = crypto.randomUUID();
    ownerProfileId = crypto.randomUUID();
    await pool.query(
      `INSERT INTO users (id, email, name, role, referral_code, email_verified_at, updated_at)
       VALUES ($1, $2, 'UI State Owner', 'OWNER', $3, NOW(), NOW())`,
      [ownerUserId, ownerEmail, `PO${crypto.randomBytes(3).toString('hex').toUpperCase()}`],
    );
    await pool.query(
      `INSERT INTO owner_profiles (id, user_id, business_name, status) VALUES ($1, $2, $3, 'PENDING')`,
      [ownerProfileId, ownerUserId, `UI State Homestay ${ts}`],
    );

    guestUserId = crypto.randomUUID();
    await pool.query(
      `INSERT INTO users (id, email, name, role, referral_code, email_verified_at, updated_at)
       VALUES ($1, $2, 'Locked User', 'GUEST', $3, NOW(), NOW())`,
      [guestUserId, lockedGuestEmail, `PG${crypto.randomBytes(3).toString('hex').toUpperCase()}`],
    );
    await pool.query(
      `INSERT INTO login_attempts (id, scope_key, failed_count, locked_until, window_start, updated_at)
       VALUES ($1, $2, 5, NOW() + INTERVAL '10 minutes', NOW(), NOW())`,
      [crypto.randomUUID(), `email:${lockedGuestEmail}`],
    );

    // Sign in as admin (step 1 password, step 2 OTP from DB)
    await page.locator('#admin-login-email').fill(adminEmail);
    await page.locator('#admin-login-password').fill(adminPass);
    await page.getByRole('button', { name: 'Continue to verification' }).click();
    await expect(page.locator('#admin-step2-otp')).toBeVisible({ timeout: 15_000 });

    if (!process.env.JWT_SECRET) throw new Error('JWT_SECRET required');
    const otp = '654321';
    const otpHash = crypto.createHmac('sha256', process.env.JWT_SECRET).update(`${adminEmail}:${otp}`).digest('hex');
    await pool.query(
      `UPDATE otp_codes SET code_hash = $1 WHERE id = (SELECT id FROM otp_codes WHERE email = $2 ORDER BY created_at DESC LIMIT 1)`,
      [otpHash, adminEmail],
    );
    await page.locator('#admin-step2-otp').fill(otp);
    await page.getByRole('button', { name: /Verify & Sign in as Admin/i }).click();
    await expect(page).toHaveURL('/admin', { timeout: 15_000 });

    // 3. Fixed left rail + content-only scroll + window.scrollY === 0 across Admin tabs
    const scrollPane = page.getByTestId('portal-content-scroll');
    await expect(scrollPane).toBeVisible();
    await page.getByRole('link', { name: 'Approvals' }).click();
    await expect(page).toHaveURL('/admin/approvals');

    // Scroll content pane down then switch to Admin Team -> content scrollTop resets to 0 & window stays at 0
    await scrollPane.evaluate((el) => {
      el.scrollTop = 250;
    });
    await page.getByRole('link', { name: 'Admin Team' }).click();
    await expect(page).toHaveURL('/admin/team');
    await expect.poll(() => scrollPane.evaluate((el) => el.scrollTop)).toBe(0);
    expect(await page.evaluate(() => window.scrollY)).toBe(0);

    // 4. Create admin on /admin/team -> temp password shown once with Copy button
    await page.locator('#team-new-name').fill('Created Ops Admin');
    await page.locator('#team-new-email').fill(createdAdminEmail);
    await page.getByRole('button', { name: 'Create admin' }).click();
    await expect(page.getByTestId('admin-temp-password-box')).toBeVisible({ timeout: 10_000 });
    await expect(page.getByRole('button', { name: /Copy password/i })).toBeVisible();

    // 5. Unlock sign-in on /admin/users
    await page.getByRole('link', { name: 'Users' }).click();
    await expect(page).toHaveURL('/admin/users');
    await page.getByPlaceholder(/Search name, email or phone/i).fill(lockedGuestEmail);
    await page.getByRole('button', { name: 'Filter' }).click();
    await expect(page.getByText(lockedGuestEmail)).toBeVisible({ timeout: 10_000 });
    await page.getByRole('button', { name: 'Unlock sign-in' }).first().click();
    await expect(page.getByText(`Sign-in lockout cleared for ${lockedGuestEmail}`)).toBeVisible({ timeout: 10_000 });

    const lockAfter = await pool.query(`SELECT * FROM login_attempts WHERE scope_key = $1`, [`email:${lockedGuestEmail}`]);
    expect(lockAfter.rows.length).toBe(0);

    // 6. Owner approval state UI transitions (/admin/approvals)
    await page.getByRole('link', { name: 'Approvals' }).click();
    const row = page.getByTestId(`admin-owner-row-${ownerProfileId}`);
    await expect(row).toHaveAttribute('data-owner-status', 'PENDING', { timeout: 10_000 });
    await expect(row.getByRole('button', { name: 'Approve owner' })).toBeVisible();
    await expect(row.getByRole('button', { name: 'Request docs' })).toBeVisible();
    await expect(row.getByRole('button', { name: 'Reject', exact: true })).toBeVisible();

    await row.getByRole('button', { name: 'Reject', exact: true }).click();
    await page.getByRole('dialog').locator('textarea').fill('Blurry PAN scan');
    await page.getByRole('dialog').getByRole('button', { name: 'Reject owner' }).click();

    await expect(row).toHaveAttribute('data-owner-status', 'REJECTED', { timeout: 10_000 });
    await expect(row.getByRole('button', { name: 'Approve owner' })).toHaveCount(0);
    await expect(row.getByRole('button', { name: 'Reopen review' })).toBeVisible();

    await row.getByRole('button', { name: 'Reopen review' }).click();
    await page.getByRole('dialog').locator('textarea').fill('Owner resubmitted docs');
    await page.getByRole('dialog').getByRole('button', { name: 'Reopen review' }).click();

    await expect(row).toHaveAttribute('data-owner-status', 'PENDING', { timeout: 10_000 });
    await row.getByRole('button', { name: 'Approve owner' }).click();
    await expect(row).toHaveAttribute('data-owner-status', 'APPROVED', { timeout: 10_000 });
    await expect(row.getByRole('button', { name: 'Suspend' })).toBeVisible();

    // 7. Mobile horizontal rail check at 390px
    await page.setViewportSize({ width: 390, height: 844 });
    const overflow390 = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    expect(overflow390).toBe(false);

    // 8. Session expired panel on portal when refresh cookie is invalid while hint cookie is set
    await page.setViewportSize({ width: 1366, height: 768 });
    await page.context().clearCookies();
    await page.context().addCookies([{ name: 'lgh_session', value: '1', url: 'http://127.0.0.1:3000' }]);
    await page.goto('/owner');
    await expect(page.getByTestId('session-expired-panel')).toBeVisible({ timeout: 10_000 });
    await expect(page.getByText('Session expired, sign in again')).toBeVisible();
    await expect(page.getByRole('link', { name: 'Sign in again' })).toBeVisible();
  } finally {
    if (pool) {
      const uRes = await pool.query(`SELECT id FROM users WHERE email = ANY($1::text[])`, [allEmails]);
      const userIds = uRes.rows.map((r: { id: string }) => r.id);
      if (userIds.length > 0) {
        await pool.query(
          `DELETE FROM audit_logs WHERE actor_id = ANY($1::uuid[]) OR entity_id = ANY($2::text[])`,
          [userIds, [...userIds, ownerProfileId, ...allEmails]],
        );
        await pool.query(`DELETE FROM owner_profiles WHERE user_id = ANY($1::uuid[])`, [userIds]);
        await pool.query(`DELETE FROM refresh_tokens WHERE user_id = ANY($1::uuid[])`, [userIds]);
        await pool.query(`DELETE FROM users WHERE id = ANY($1::uuid[])`, [userIds]);
      }
      await pool.query(`DELETE FROM otp_codes WHERE email = ANY($1::text[])`, [allEmails]);
      await pool.query(
        `DELETE FROM login_attempts WHERE scope_key = ANY($1::text[])`,
        [allEmails.map((e) => `email:${e}`)],
      );
      await pool.end();
    }
  }
});
