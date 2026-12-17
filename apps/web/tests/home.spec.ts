import { expect, test } from '@playwright/test';

test('Home page renders live stays, logo/badge, callback form, and alt texts on desktop', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');

  await expect(page.getByRole('heading', { name: /FIND YOUR/i })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Hourly', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Daily', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: /Near me/i })).toBeVisible();

  // Real logo loaded
  const logo = page.locator('header img[alt="Let Get Home"]');
  await expect(logo).toBeVisible();
  expect(await logo.evaluate((el: HTMLImageElement) => el.naturalWidth > 0)).toBe(true);

  // Live seeded stays loaded from backend
  await expect(page.getByText('Marina Residency Suite').first()).toBeVisible({ timeout: 15_000 });

  // Every image has non-empty alt
  const missingAlt = await page.locator('img').evaluateAll((imgs) =>
    imgs.filter((img) => !img.getAttribute('alt')?.trim()).length,
  );
  expect(missingAlt).toBe(0);

  // Submit Request a callback
  await page.getByLabel('Your name').fill('Playwright Guest');
  await page.getByLabel('Phone number').fill('9876543210');
  await page.getByRole('button', { name: 'Request callback' }).click();
  await expect(page.getByText('Callback request saved. Our team will reach out.')).toBeVisible();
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
