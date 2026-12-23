import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { expect, test } from '@playwright/test';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });

test('Listing V2: home compact cards, horizontal stay cards, numbered pagination, grouped filters & prefilled callback modal', async ({
  page,
}) => {
  const testGuestName = `Playwright ListingV2 ${Date.now()}`;
  const pool = process.env.DATABASE_URL ? new pg.Pool({ connectionString: process.env.DATABASE_URL }) : null;

  try {
    // 1. Home compact cards show 4 spec icons + rating summary label
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    await expect(page.getByText('Marina Residency Suite').first()).toBeVisible({ timeout: 15_000 });
    await expect(page.locator('#featured').getByTitle('Bedrooms').first()).toBeVisible();
    await expect(page.locator('#featured').getByTitle('Max guests').first()).toBeVisible();

    // 2. /stays renders horizontal cards with specs, amenity chips, +N more, numbered pagination (1 2 3 Next)
    await page.goto('/stays?type=HOURLY');
    await expect(page.getByRole('heading', { name: 'Available Stays' })).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText(/\+\d+ more/).first()).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText(/Bedrooms/).first()).toBeVisible();

    const pagination = page.getByRole('navigation', { name: 'Pagination' });
    await expect(pagination).toBeVisible();
    await expect(pagination.getByRole('button', { name: '1', exact: true })).toBeVisible();
    await expect(pagination.getByRole('button', { name: '2', exact: true })).toBeVisible();
    await expect(pagination.getByRole('button', { name: 'Next', exact: true })).toBeVisible();

    // Navigate to page 2 cleanly
    await pagination.getByRole('button', { name: '2', exact: true }).click();
    await expect(page).toHaveURL(/page=2/);

    // 3. Apply Bedrooms & collapsible grouped amenity filters
    await page.getByLabel('Bedrooms').selectOption('2');
    await expect(page).toHaveURL(/minBedrooms=2/);
    await page.getByRole('button', { name: 'Things to do and relax' }).click();
    await page.getByLabel('Swimming pool').check();
    await expect(page).toHaveURL(/amenities=pool/);
    await expect(page.getByText('Palm Court Villa').first()).toBeVisible({ timeout: 15_000 });

    // 4. Prefilled Request callback modal from stay card
    await page.getByRole('button', { name: 'Request callback' }).first().click();
    const cbDialog = page.getByRole('dialog', { name: /Request a callback/i });
    await expect(cbDialog).toBeVisible();
    await expect(cbDialog.getByLabel('Callback note')).toHaveValue(/Callback enquiry for/);
    await cbDialog.getByLabel('Callback name').fill(testGuestName);
    await cbDialog.getByLabel('Callback phone number').fill('9876543210');
    await cbDialog.getByRole('button', { name: 'Confirm callback request' }).click();
    await expect(cbDialog.getByText(/Callback request received\./)).toBeVisible({ timeout: 15_000 });
    await cbDialog.getByRole('button', { name: 'Done' }).click();

    // 5. Mobile 390px filter button + zero horizontal scroll
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(page.getByRole('button', { name: 'Filters' })).toBeVisible();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(overflow).toBe(false);
  } finally {
    if (pool) {
      await pool.query('DELETE FROM callbacks WHERE name = $1', [testGuestName]);
      await pool.query(`DELETE FROM jobs WHERE payload::text LIKE $1`, [`%${testGuestName}%`]);
      await pool.end();
    }
  }
});
