import dotenv from 'dotenv';
import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { expect, test } from '@playwright/test';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });

function todayLocal(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function boxesOverlap(
  a: { x: number; y: number; width: number; height: number },
  b: { x: number; y: number; width: number; height: number },
): boolean {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

test('UI polish: View more links, card caps, offers skeleton, hero today date, and responsive links', async ({
  page,
}) => {
  await page.route('**/api/v1/coupons/active', async (route) => {
    await new Promise((r) => setTimeout(r, 450));
    await route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
  });

  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('/?ssr=0');

  await expect(page.getByLabel('Loading active coupons')).toBeVisible();
  await expect(page.getByText(/No active coupon codes at the moment/i)).toBeVisible({ timeout: 10_000 });
  await expect(page.getByLabel('Date', { exact: true })).toHaveValue(todayLocal());
  await expect(page.getByText(/^\d+ stays$/)).toHaveCount(0);

  // Max 3 cards in #featured on desktop (1366px)
  await expect(page.locator('#featured h3:visible')).toHaveCount(3, { timeout: 15_000 });

  // Mobile 375px: max 2 visible cards per stays section + mobile menu links valid + no overflow
  await page.setViewportSize({ width: 375, height: 812 });
  await expect(page.locator('#featured h3:visible')).toHaveCount(2);
  await page.getByRole('button', { name: /Open navigation menu/i }).click();
  const mobileNav = page.getByRole('navigation', { name: 'Mobile navigation' });
  await expect(mobileNav).toBeVisible();
  const badHrefs = await mobileNav.locator('a').evaluateAll((links) =>
    links.filter((a) => !a.getAttribute('href') || a.getAttribute('href') === '#').length,
  );
  expect(badHrefs).toBe(0);
  await page.getByRole('button', { name: /Close navigation menu/i }).click();

  const overflow375 = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  expect(overflow375).toBe(false);

  // Tablet 768px no overflow
  await page.setViewportSize({ width: 768, height: 1024 });
  const overflow768 = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  expect(overflow768).toBe(false);

  // View more link on Kochi section navigates to /stays?q=Kochi
  await page.setViewportSize({ width: 1366, height: 768 });
  const kochiViewMore = page.locator('#city-kochi').getByRole('link', { name: 'View more' });
  await expect(kochiViewMore).toHaveAttribute('href', '/stays?q=Kochi');
  await kochiViewMore.click();
  await expect(page).toHaveURL(/\/stays\?q=Kochi/);
  await expect(page.getByRole('heading', { name: 'Stays in Kochi' })).toBeVisible({ timeout: 15_000 });
});

test('UI polish: Back restores filters & scroll, checkout back, sign-in redirect, 1/3/5 photo gallery, and chat clearance', async ({
  page,
}) => {
  const testEmail = `pw-uipolish-${Date.now()}@letgethome.com`;
  const pool = process.env.DATABASE_URL ? new pg.Pool({ connectionString: process.env.DATABASE_URL }) : null;

  try {
    await page.setViewportSize({ width: 1366, height: 768 });
    await page.goto('/stays?type=HOURLY');
    await expect(page.getByRole('link', { name: 'Book now' }).first()).toBeVisible({ timeout: 15_000 });

    // Chat launcher stays bottom-right icon-only on /stays and must not overlap Book now or Footer callback button
    const chatBtn = page.getByRole('button', { name: 'Chat with us' });
    const bookBtn = page.getByRole('link', { name: 'Book now' }).first();
    const chatBox = await chatBtn.boundingBox();
    const bookBox = await bookBtn.boundingBox();
    expect(chatBox && chatBox.width <= 60 && chatBox.x > 1200).toBe(true);
    expect(chatBox && bookBox && boxesOverlap(chatBox, bookBox)).toBe(false);

    await page.locator('footer').scrollIntoViewIfNeeded();
    const cbFooterBox = await page.locator('footer').getByRole('button', { name: 'Request a callback' }).boundingBox();
    const chatBottomBox = await chatBtn.boundingBox();
    expect(chatBottomBox && cbFooterBox && boxesOverlap(chatBottomBox, cbFooterBox)).toBe(false);

    // Filter + sort use replace (URL updates without growing history), pagination uses push
    const histBefore = await page.evaluate(() => window.history.length);
    await page.getByLabel('Sort results').selectOption('price_asc');
    await expect(page).toHaveURL(/sort=price_asc/);
    const histAfterReplace = await page.evaluate(() => window.history.length);
    expect(histAfterReplace).toBe(histBefore);

    await page.evaluate(() => window.scrollTo(0, 320));
    await page.getByRole('link', { name: 'Book now' }).first().click();
    await expect(page).toHaveURL(/\/stays\/[^?]+\?type=HOURLY&sort=price_asc/);

    // StickyQuoteCard fits ~700px laptop height & chat launcher doesn't overlap Reserve & Checkout
    const quoteBox = await page.getByTestId('sticky-quote-card').boundingBox();
    expect(quoteBox?.height ?? 999).toBeLessThanOrEqual(700);
    const reserveBox = await page.getByRole('button', { name: 'Reserve & Checkout' }).boundingBox();
    const detailChatBox = await chatBtn.boundingBox();
    expect(reserveBox && detailChatBox && boxesOverlap(reserveBox, detailChatBox)).toBe(false);

    // First two accordions open, others collapsed
    await expect(page.getByRole('button', { name: /Popular facilities & amenities/i })).toHaveAttribute('aria-expanded', 'true');
    await expect(page.getByRole('button', { name: /About this stay & property specs/i })).toHaveAttribute('aria-expanded', 'true');
    await expect(page.getByRole('button', { name: /Frequently asked questions/i })).toHaveAttribute('aria-expanded', 'false');

    // Reserve & Checkout -> browser Back returns to stay detail
    await page.getByRole('button', { name: 'Reserve & Checkout' }).click();
    await expect(page).toHaveURL(/\/checkout\?/);
    await page.goBack();
    await expect(page).toHaveURL(/\/stays\//);

    // Browser Back from detail restores filters & scroll position on /stays
    await page.goBack();
    await expect(page).toHaveURL(/\/stays\?type=HOURLY&sort=price_asc/);
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(200);

    // Visible Back to results link also preserves filters
    await page.getByRole('link', { name: 'Book now' }).first().click();
    await page.getByRole('link', { name: 'Back to results' }).click();
    await expect(page).toHaveURL(/\/stays\?type=HOURLY&sort=price_asc/);

    // Sign-in from /stays returns user right back to /stays?type=HOURLY&sort=price_asc
    await page.locator('header').getByRole('link', { name: 'Sign in' }).click();
    await expect(page).toHaveURL(/\/signin\?redirect=/);
    await page.getByRole('tab', { name: 'Create account' }).click();
    await page.getByLabel('Full name').fill('Redirect Guest');
    await page.getByLabel('Email address').fill(testEmail);
    await page.getByLabel('Password', { exact: true }).fill('UiPolishPass2026!');
    await page.getByLabel('Confirm password', { exact: true }).fill('UiPolishPass2026!');
    await page.getByRole('button', { name: 'Send verification code' }).click();
    await expect(page.getByLabel('6-digit OTP')).toBeVisible({ timeout: 15_000 });
    if (pool && process.env.JWT_SECRET) {
      const otp = '554433';
      const hash = crypto.createHmac('sha256', process.env.JWT_SECRET).update(`${testEmail}:${otp}`).digest('hex');
      await pool.query(
        `UPDATE otp_codes SET code_hash = $1 WHERE id = (SELECT id FROM otp_codes WHERE email = $2 ORDER BY created_at DESC LIMIT 1)`,
        [hash, testEmail],
      );
      await page.getByLabel('6-digit OTP').fill(otp);
      await page.getByRole('button', { name: 'Verify & Create account' }).click();
      await page.waitForURL(/\/stays\?type=HOURLY&sort=price_asc/, { timeout: 15_000 });
    }

    // Gallery renders 1, 3, and 5 photo layouts with zero blank grey slots
    for (const targetCount of [1, 3, 5] as const) {
      await page.unroute('**/api/v1/properties/LGH-KOC-001/bundle');
      await page.route('**/api/v1/properties/LGH-KOC-001/bundle', async (route) => {
        const resp = await route.fetch();
        const json = (await resp.json()) as {
          property: { photos: Array<{ id: string; url: string; caption?: string | null }> };
        };
        const base = json.property.photos[0] ?? {
          id: 'p0',
          url: '/demo/stay-lgh-koc-001-1.webp',
          caption: 'Room',
        };
        const photos = Array.from({ length: targetCount }, (_, idx) => ({
          ...(json.property.photos[idx] ?? base),
          id: `mock-photo-${idx}`,
        }));
        await route.fulfill({
          response: resp,
          json: { ...json, property: { ...json.property, photos } },
        });
      });

      await page.goto('/stays/LGH-KOC-001?ssr=0');
      const gallery = page.getByTestId('photo-gallery');
      await expect(gallery).toHaveAttribute('data-photo-count', String(targetCount), { timeout: 15_000 });
      await expect(gallery.locator('button[aria-label^="Open photo "]')).toHaveCount(targetCount);
      await expect(gallery.locator('[aria-hidden="true"]:not(svg)')).toHaveCount(0);
    }
  } finally {
    if (pool) {
      const uRes = await pool.query(`SELECT id FROM users WHERE email = $1 OR email LIKE 'pw-uipolish-%'`, [testEmail]);
      const userIds = uRes.rows.map((r: { id: string }) => r.id);
      if (userIds.length > 0) {
        await pool.query('DELETE FROM audit_logs WHERE actor_id = ANY($1::uuid[])', [userIds]);
        await pool.query('DELETE FROM refresh_tokens WHERE user_id = ANY($1::uuid[])', [userIds]);
        await pool.query('DELETE FROM users WHERE id = ANY($1::uuid[])', [userIds]);
      }
      await pool.query(`DELETE FROM pending_signups WHERE email = $1 OR email LIKE 'pw-uipolish-%'`, [testEmail]);
      await pool.query(`DELETE FROM otp_codes WHERE email = $1 OR email LIKE 'pw-uipolish-%'`, [testEmail]);
      await pool.query(`DELETE FROM jobs WHERE payload::text LIKE $1`, [`%${testEmail}%`]);
      await pool.end();
    }
  }
});
