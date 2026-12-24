import dotenv from 'dotenv';
import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { expect, test } from '@playwright/test';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });

test('Detail V2: mosaic lightbox, sticky tabs, room filter, things to do, location map, policies, reviews & private note + cleanup', async ({
  page,
}) => {
  const testEmail = `pw-detail-${Date.now()}@letgethome.com`;
  const testCbName = `PWDetailGuest-${Date.now()}`;
  const pool = process.env.DATABASE_URL ? new pg.Pool({ connectionString: process.env.DATABASE_URL }) : null;

  try {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/stays/LGH-KOC-001');

    // 1. Breadcrumb, title & zero TODO-confirm leak
    await expect(page.getByRole('navigation', { name: 'Breadcrumb' })).toBeVisible();
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.getByText(/TODO-confirm/i)).toHaveCount(0);

    // 2. Photo mosaic + Lightbox arrows + Escape close
    await page.getByRole('button', { name: /See all photos/i }).click();
    const lightbox = page.getByRole('dialog', { name: /photo gallery/i });
    await expect(lightbox).toBeVisible();
    await expect(lightbox.getByText(/^1 \/ /)).toBeVisible();
    await page.getByRole('button', { name: 'Next photo' }).click();
    await expect(lightbox.getByText(/^2 \/ /)).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(lightbox).toHaveCount(0);

    // 3. Sticky tabs scroll-spy & View rooms CTA
    const tabsNav = page.getByRole('navigation', { name: 'Property sections' });
    await expect(tabsNav).toBeVisible();
    await tabsNav.getByRole('button', { name: 'Policies' }).click();
    await expect(tabsNav.getByRole('button', { name: 'Policies' })).toHaveAttribute('aria-current', 'location');
    await page.getByRole('button', { name: 'View rooms' }).click();
    await expect(page.getByRole('heading', { name: 'Select your room' })).toBeVisible();

    // 4. Guest score card, Host card & Room filter chips
    await expect(page.getByText('Guests who stayed here liked')).toBeVisible();
    await expect(page.getByText('Hosted by')).toBeVisible();
    const queenChip = page.getByRole('button', { name: 'Queen bed' });
    await queenChip.click();
    await expect(queenChip).toHaveAttribute('aria-pressed', 'true');
    await queenChip.click();

    const rateBtn = page.getByRole('button', { name: /Room only/i }).first();
    await rateBtn.click();
    await expect(rateBtn).toHaveAttribute('aria-pressed', 'true');

    // 5. Things to do + Plan your journey -> prefilled Callback modal
    await tabsNav.getByRole('button', { name: 'Things to do' }).click();
    await expect(page.getByRole('button', { name: /Things to do & journey options/i })).toHaveAttribute('aria-expanded', 'true');
    await page.getByRole('button', { name: 'Enquire' }).first().click();
    const cbDialog = page.getByRole('dialog', { name: /Request a callback/i });
    await expect(cbDialog).toBeVisible();
    await expect(cbDialog.getByLabel('Callback note')).toHaveValue(/Airport transfer request/i);
    await cbDialog.getByLabel('Callback name').fill(testCbName);
    await cbDialog.getByLabel('Callback phone number').fill('9876543210');
    await cbDialog.getByRole('button', { name: 'Confirm callback request' }).click();
    await expect(cbDialog.getByText(/Callback request received/i)).toBeVisible({ timeout: 15_000 });
    await page.keyboard.press('Escape');

    // 6. Full Amenities (open by default), Location (open via sticky tab), Policies (open via sticky tab) & Reviews filters
    await expect(page.getByText('All grouped amenities')).toBeVisible();
    await tabsNav.getByRole('button', { name: 'Location' }).click();
    await expect(page.getByText('Note: straight-line distances')).toBeVisible();
    await tabsNav.getByRole('button', { name: 'Policies' }).click();
    await expect(page.getByText('Stay rules & charges')).toBeVisible();
    await expect(page.getByText('What guests liked')).toBeVisible();

    await page.getByLabel('Filter reviews by guest type').selectOption('business');
    await expect(page.locator('#reviews')).toContainText(/business/i, { timeout: 15_000 });
    await page.getByLabel('Filter reviews by guest type').selectOption('');

    // 7. Signed-in private 500-char Your Note persistence across reload
    await page.goto(`/signin?mode=signup&redirect=${encodeURIComponent('/stays/LGH-KOC-001')}`);
    await page.getByLabel('Full name').fill('Playwright Note Guest');
    await page.getByLabel('Email address').fill(testEmail);
    await page.getByLabel('Password', { exact: true }).fill('DetailNotePass2026!');
    await page.getByLabel('Confirm password', { exact: true }).fill('DetailNotePass2026!');
    await page.getByRole('button', { name: 'Send verification code' }).click();
    await expect(page.getByLabel('6-digit OTP')).toBeVisible({ timeout: 15_000 });

    if (!pool || !process.env.JWT_SECRET) {
      throw new Error('DATABASE_URL and JWT_SECRET must be set to test signed-in private notes');
    }
    const testOtp = '135790';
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
    await page.waitForURL(/\/stays\/LGH-KOC-001/, { timeout: 15_000 });

    await page.getByRole('navigation', { name: 'Property sections' }).getByRole('button', { name: 'Policies' }).click();
    const noteInput = page.locator('#private-stay-note');
    await expect(noteInput).toBeVisible({ timeout: 15_000 });
    await noteInput.fill('Need ground-floor quiet room near marina.');
    await page.getByRole('button', { name: 'Save note' }).click();
    await expect(page.getByText(/Saved/)).toBeVisible({ timeout: 15_000 });

    await page.reload();
    await page.getByRole('navigation', { name: 'Property sections' }).getByRole('button', { name: 'Policies' }).click();
    await expect(page.locator('#private-stay-note')).toHaveValue('Need ground-floor quiet room near marina.', {
      timeout: 15_000,
    });

    // 8. 390px mobile overflow check
    await page.setViewportSize({ width: 390, height: 844 });
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    expect(overflow).toBe(false);
  } finally {
    if (pool) {
      await pool.query('DELETE FROM callbacks WHERE name = $1', [testCbName]);
      await pool.query(`DELETE FROM jobs WHERE payload::text LIKE $1 OR payload::text LIKE $2`, [
        `%${testCbName}%`,
        `%${testEmail}%`,
      ]);
      const uRes = await pool.query('SELECT id FROM users WHERE email = $1', [testEmail]);
      const userIds = uRes.rows.map((r: { id: string }) => r.id);
      if (userIds.length > 0) {
        await pool.query('DELETE FROM property_notes WHERE user_id = ANY($1::uuid[])', [userIds]);
        await pool.query('DELETE FROM audit_logs WHERE actor_id = ANY($1::uuid[])', [userIds]);
        await pool.query('DELETE FROM wallets WHERE user_id = ANY($1::uuid[])', [userIds]);
        await pool.query('DELETE FROM refresh_tokens WHERE user_id = ANY($1::uuid[])', [userIds]);
        await pool.query('DELETE FROM users WHERE id = ANY($1::uuid[])', [userIds]);
      }
      await pool.query('DELETE FROM pending_signups WHERE email = $1', [testEmail]);
      await pool.query('DELETE FROM otp_codes WHERE email = $1', [testEmail]);
      await pool.end();
    }
  }
});
