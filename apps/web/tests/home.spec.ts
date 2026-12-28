import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { expect, test } from '@playwright/test';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });

test('Home page renders live stays, transparent PNG logo/badge, callback form with DB cleanup, and alt texts', async ({ page }) => {
  const testGuestName = `Playwright Guest ${Date.now()}`;
  const pool = process.env.DATABASE_URL ? new pg.Pool({ connectionString: process.env.DATABASE_URL }) : null;

  try {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');

    await expect(page.getByRole('heading', { name: /FIND YOUR/i })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Hourly', exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Daily', exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: /Near me/i })).toBeVisible();

    // Header links go to real routes; no Hourly/Daily in header nav
    const header = page.locator('header');
    await expect(header.getByRole('link', { name: 'Stays' })).toHaveAttribute('href', '/stays');
    await expect(header.getByRole('link', { name: 'Sign in' })).toHaveAttribute('href', '/signin');
    await expect(header.getByRole('link', { name: 'Hourly', exact: true })).toHaveCount(0);
    await expect(header.getByRole('link', { name: 'Daily', exact: true })).toHaveCount(0);

    // Search card Hourly vs Daily fields
    await expect(page.getByLabel('Start time')).toBeVisible();
    await expect(page.getByLabel('Duration')).toBeVisible();
    await page.getByRole('button', { name: 'Daily', exact: true }).click();
    await expect(page.getByLabel('Check-in')).toBeVisible();
    await expect(page.getByLabel('Check-out')).toBeVisible();
    await expect(page.getByText('Per night', { exact: true })).toHaveCount(0);

    // By amenity tab shows friendly message instead of blank cards
    await page.getByRole('tab', { name: 'By amenity' }).click();
    await expect(page.getByText(/No by amenity filter data is configured yet/i)).toBeVisible();

    // Sample coupon rendered without TODO-confirm/Sample labels by default
    await expect(page.getByText('SAMPLE3HR')).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText(/TODO-confirm/i)).toHaveCount(0);

    // Real PNG logo & badge loaded with transparent outer corner
    const headerLogo = page.locator('header img[alt="Let Get Home"]');
    await expect(headerLogo).toBeVisible();
    expect(await headerLogo.getAttribute('src')).toBe('/brand/logo.png');
    expect(await headerLogo.evaluate((el: HTMLImageElement) => el.naturalWidth > 0)).toBe(true);

    const footerLogo = page.locator('footer img[alt="Let Get Home"]');
    expect(await footerLogo.getAttribute('src')).toBe('/brand/logo.png');
    await expect(page.locator('footer').getByText('Sample photos for demo')).toBeVisible();

    await expect(page.getByText('Marina Residency Suite').first()).toBeVisible({ timeout: 15_000 });
    const stayImg = page.locator('img[alt*="Marina Residency Suite"]').first();
    await stayImg.scrollIntoViewIfNeeded();
    await expect
      .poll(() => stayImg.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0))
      .toBe(true);
    const badge = page.locator('img[alt="Verified property"]').first();
    await expect(badge).toBeVisible();
    expect(await badge.getAttribute('src')).toBe('/brand/badge.png');

    const cornerAlphas = await page.evaluate(async () => {
      async function getCornerAlpha(src: string): Promise<number> {
        const img = new Image();
        img.src = src;
        await new Promise((res, rej) => {
          img.onload = res;
          img.onerror = rej;
        });
        const canvas = document.createElement('canvas');
        canvas.width = img.naturalWidth;
        canvas.height = img.naturalHeight;
        const ctx = canvas.getContext('2d')!;
        ctx.drawImage(img, 0, 0);
        return ctx.getImageData(0, 0, 1, 1).data[3];
      }
      return {
        logoCorner: await getCornerAlpha('/brand/logo.png'),
        badgeCorner: await getCornerAlpha('/brand/badge.png'),
      };
    });
    expect(cornerAlphas.logoCorner).toBe(0);
    expect(cornerAlphas.badgeCorner).toBe(0);

    // Every image has non-empty alt
    const missingAlt = await page.locator('img').evaluateAll((imgs) =>
      imgs.filter((img) => !img.getAttribute('alt')?.trim()).length,
    );
    expect(missingAlt).toBe(0);

    // Submit Request a callback
    await page.getByLabel('Your name').fill(testGuestName);
    await page.getByLabel('Phone number').fill('9876543210');
    await page.getByRole('button', { name: 'Request callback' }).click();
    await expect(page.getByText('Callback request saved. Our team will reach out.')).toBeVisible();
  } finally {
    if (pool) {
      await pool.query('DELETE FROM callbacks WHERE name = $1', [testGuestName]);
      await pool.query(`DELETE FROM jobs WHERE payload::text LIKE $1`, [`%${testGuestName}%`]);
      await pool.end();
    }
  }
});

test('Home page has no horizontal scroll at 390px mobile viewport', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');

  await expect(page.locator('#featured h3:visible').first()).toBeVisible({ timeout: 15_000 });
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth,
  );
  expect(overflow).toBe(false);
});

test('Home page auto-retries when backend starts late and hides TODO-confirm labels', async ({ page }) => {
  let calls = 0;
  await page.route('**/api/v1/properties*', async (route) => {
    calls++;
    if (calls <= 2) {
      await route.fulfill({ status: 503, body: '{"message":"Starting"}' });
      return;
    }
    await route.continue();
  });

  await page.goto('/?ssr=0');
  await expect(page.getByText('Marina Residency Suite').first()).toBeVisible({ timeout: 20_000 });
  expect(calls).toBeGreaterThanOrEqual(3);
  await expect(page.getByText(/TODO-confirm/i)).toHaveCount(0);
});
