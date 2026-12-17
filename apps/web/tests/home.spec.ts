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

    // Real PNG logo & badge loaded with transparent outer corner
    const headerLogo = page.locator('header img[alt="Let Get Home"]');
    await expect(headerLogo).toBeVisible();
    expect(await headerLogo.getAttribute('src')).toBe('/brand/logo.png');
    expect(await headerLogo.evaluate((el: HTMLImageElement) => el.naturalWidth > 0)).toBe(true);

    const footerLogo = page.locator('footer img[alt="Let Get Home"]');
    expect(await footerLogo.getAttribute('src')).toBe('/brand/logo.png');

    await expect(page.getByText('Marina Residency Suite').first()).toBeVisible({ timeout: 15_000 });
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
      await pool.end();
    }
  }
});

test('Home page has no horizontal scroll at 390px mobile viewport', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');

  await expect(page.getByText('Marina Residency Suite').first()).toBeVisible({ timeout: 15_000 });
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth,
  );
  expect(overflow).toBe(false);
});
