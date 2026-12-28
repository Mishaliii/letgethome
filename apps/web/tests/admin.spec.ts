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

test('Admin panel: approve PENDING owner + PENDING_REVIEW property -> confirm stars -> visible in guest search + 390px check', async ({
  page,
}) => {
  const ts = Date.now();
  const adminEmail = `pw-adm-actor-${ts}@letgethome.com`;
  const adminPass = `AdminPanelPass${ts}!`;
  const ownerEmail = `pw-adm-own-${ts}@letgethome.com`;
  const bizName = `PW Admin Owner ${ts}`;
  const propName = `PW Admin Stay ${ts}`;
  const refCode = `PWA-${String(ts).slice(-5)}`;
  const pool = process.env.DATABASE_URL ? new pg.Pool({ connectionString: process.env.DATABASE_URL }) : null;

  if (!pool || !process.env.JWT_SECRET) {
    throw new Error('DATABASE_URL and JWT_SECRET are required for admin Playwright test');
  }

  let ownerUserId = '';
  let ownerProfileId = '';
  let propId = '';

  try {
    // Seed PENDING owner & PENDING_REVIEW property in Kochi
    const cityRes = await pool.query(`SELECT c.id AS city_id, a.id AS area_id FROM cities c JOIN areas a ON a.city_id = c.id WHERE c.slug = 'kochi' LIMIT 1`);
    const { city_id: cityId, area_id: areaId } = cityRes.rows[0] as { city_id: string; area_id: string };

    ownerUserId = crypto.randomUUID();
    ownerProfileId = crypto.randomUUID();
    propId = crypto.randomUUID();
    const roomId = crypto.randomUUID();

    await pool.query(
      `INSERT INTO users (id, email, name, role, referral_code, updated_at)
       VALUES ($1, $2, 'PW Pending Partner', 'OWNER', $3, NOW())`,
      [ownerUserId, ownerEmail, `PA${crypto.randomBytes(3).toString('hex').toUpperCase()}`],
    );
    await pool.query(
      `INSERT INTO owner_profiles (id, user_id, business_name, status)
       VALUES ($1, $2, $3, 'PENDING')`,
      [ownerProfileId, ownerUserId, bizName],
    );
    await pool.query(
      `INSERT INTO properties (id, owner_id, reference_code, name, type, description, about, address_line, city_id, area_id, lat, lng, status, bedrooms, bathrooms, area_sqft, star_class, star_class_confirmed, updated_at)
       VALUES ($1, $2, $3, $4, 'HOMESTAY', 'Admin test stay ready for review.', 'Bright waterfront homestay near Marine Drive Kochi with clean rooms.', 'Marine Drive, Kochi', $5, $6, 9.96, 76.27, 'PENDING_REVIEW', 2, 1, 780, 4, false, NOW())`,
      [propId, ownerProfileId, refCode, propName, cityId, areaId],
    );
    await pool.query(
      `INSERT INTO rooms (id, property_id, name, room_type, max_guests, bed_summary, bath_summary, size_sqm, bathroom_count, is_active)
       VALUES ($1, $2, 'Kochi Bay Room', 'Deluxe', 2, '1 Queen bed', '1 Attached bath', 26, 1, true)`,
      [roomId, propId],
    );
    await pool.query(
      `INSERT INTO rate_plans (id, room_id, type, slot_hours, min_hours, price_paise, active_days, is_active)
       VALUES ($1, $2, 'HOURLY', 3, 3, 79900, '{0,1,2,3,4,5,6}', true)`,
      [crypto.randomUUID(), roomId],
    );

    // 1. Admin 2FA sign-in on /signin?role=admin
    execFileSync(process.execPath, [path.join(repoRoot, 'apps/backend/dist/scripts/create-admin.js')], {
      cwd: repoRoot,
      env: { ...process.env, ADMIN_EMAIL: adminEmail, ADMIN_INITIAL_PASSWORD: adminPass },
      stdio: 'pipe',
    });
    await pool.query('UPDATE users SET must_change_password = false WHERE email = $1', [adminEmail]);

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/signin?role=admin');
    await expect(page.getByRole('heading', { name: 'Admin sign in' })).toBeVisible({ timeout: 15_000 });
    await page.getByLabel('Admin email').fill(adminEmail);
    await page.getByLabel('Admin password', { exact: true }).fill(adminPass);
    await page.getByRole('button', { name: 'Continue to verification' }).click();
    await expect(page.getByLabel('Admin 6-digit verification code')).toBeVisible({ timeout: 15_000 });

    const testOtp = '778899';
    const hash = crypto
      .createHmac('sha256', process.env.JWT_SECRET)
      .update(`${adminEmail}:${testOtp}`)
      .digest('hex');
    await pool.query(
      `UPDATE otp_codes SET code_hash = $1 WHERE id = (
         SELECT id FROM otp_codes WHERE email = $2 ORDER BY created_at DESC LIMIT 1
       )`,
      [hash, adminEmail],
    );
    await page.getByLabel('Admin 6-digit verification code').fill(testOtp);
    await page.getByRole('button', { name: 'Verify & Sign in as Admin' }).click();
    await expect(page).toHaveURL('/admin', { timeout: 15_000 });
    await expect(page.getByText(adminEmail)).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText("Today's bookings", { exact: true })).toBeVisible();

    // 2. Approve owner + property + confirm 4-star class on /admin/approvals
    await page.goto('/admin/approvals');
    const ownerCard = page.locator('article').filter({ hasText: ownerEmail });
    await expect(ownerCard).toBeVisible({ timeout: 15_000 });
    await ownerCard.getByRole('button', { name: 'Approve owner' }).click();
    await expect(page.getByText(`Approved owner ${bizName}.`)).toBeVisible({ timeout: 15_000 });

    const propCard = page.locator('article').filter({ hasText: propName });
    await expect(propCard).toBeVisible({ timeout: 15_000 });
    await propCard.getByRole('button', { name: 'Approve stay' }).click();
    await expect(page.getByText(`Approved property ${propName}.`)).toBeVisible({ timeout: 15_000 });
    await propCard.getByRole('button', { name: 'Confirm stars' }).click();
    await expect(page.getByText(`Confirmed star class for ${propName}.`)).toBeVisible({ timeout: 15_000 });

    // 3. Visit other admin sections + 390px mobile overflow check
    for (const route of ['/admin/bookings', '/admin/payouts', '/admin/users', '/admin/marketing', '/admin/support', '/admin/settings']) {
      await page.goto(route);
      await expect(page.locator('h1')).toBeVisible({ timeout: 15_000 });
    }
    await page.setViewportSize({ width: 390, height: 844 });
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    expect(overflow).toBe(false);

    // 4. Verify approved stay now appears in guest search on /stays?q=Kochi&propertyType=HOMESTAY
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/stays?q=Kochi&propertyType=HOMESTAY');
    await expect(page.getByRole('heading', { name: propName, exact: true }).first()).toBeVisible({ timeout: 15_000 });
  } finally {
    if (pool) {
      const admRes = await pool.query('SELECT id FROM users WHERE email = $1', [adminEmail]);
      const admIds = admRes.rows.map((r: { id: string }) => r.id);
      await pool.query('DELETE FROM audit_logs WHERE actor_id = ANY($1::uuid[]) OR entity_id = ANY($2::text[])', [
        admIds,
        [...admIds, ownerProfileId, propId, adminEmail],
      ]);
      await pool.query('DELETE FROM refresh_tokens WHERE user_id = ANY($1::uuid[])', [admIds]);
      await pool.query('DELETE FROM login_attempts WHERE scope_key = $1', [`email:${adminEmail}`]);
      await pool.query('DELETE FROM properties WHERE id = $1', [propId]);
      await pool.query('DELETE FROM owner_profiles WHERE id = $1', [ownerProfileId]);
      await pool.query('DELETE FROM users WHERE id = ANY($1::uuid[])', [[ownerUserId, ...admIds]]);
      await pool.query('DELETE FROM otp_codes WHERE email = $1', [adminEmail]);
      await pool.query(`DELETE FROM jobs WHERE payload::text LIKE $1 OR payload::text LIKE $2`, [
        `%${propName}%`,
        `%${ownerEmail}%`,
      ]);
      await pool.end();
    }
  }
});
