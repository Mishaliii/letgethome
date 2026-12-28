import { expect, test } from '@playwright/test';

test('Trust strip uses 6 distinct decorative icons and amenity lists use semantic icons', async ({ page }) => {
  await page.goto('/');
  const trustItems = page.locator('#trust [data-trust-item]');
  await expect(trustItems).toHaveCount(6);

  const svgClasses: string[] = [];
  for (let i = 0; i < 6; i++) {
    const svg = trustItems.nth(i).locator('svg');
    await expect(svg).toHaveAttribute('aria-hidden', 'true');
    const cls = (await svg.getAttribute('class')) ?? '';
    expect(cls).not.toContain('lucide-check');
    svgClasses.push(cls);
  }
  expect(new Set(svgClasses).size).toBe(6);

  await page.goto('/stays?q=Kochi&type=HOURLY');
  await page.getByRole('link', { name: 'Book now' }).first().click();
  await expect(page).toHaveURL(/\/stays\/[0-9a-f-]+/);
  await expect(page.getByRole('heading', { name: 'Select your room' })).toBeVisible({ timeout: 15_000 });

  const facilities = page.locator('#facilities');
  await expect(facilities).toBeVisible({ timeout: 15_000 });
  const amenitySvgs = facilities.locator('svg[aria-hidden="true"]');
  await expect(amenitySvgs.first()).toBeVisible({ timeout: 15_000 });
  await expect(facilities.locator('svg.lucide-check')).toHaveCount(0);
  expect(await amenitySvgs.count()).toBeGreaterThan(0);
});

test('Head links and HTTP responses expose real Let Get Home favicons, apple icon, and manifest', async ({
  page,
  request,
}) => {
  await page.goto('/');

  const iconHrefs = await page.locator('head link[rel="icon"]').evaluateAll((els) =>
    els.map((el) => el.getAttribute('href') ?? ''),
  );
  expect(iconHrefs.some((h) => h.includes('/favicon.ico'))).toBe(true);
  expect(iconHrefs.some((h) => h.includes('/icon.png'))).toBe(true);

  const appleHref = await page.locator('head link[rel="apple-touch-icon"]').first().getAttribute('href');
  expect(appleHref ?? '').toContain('/apple-icon.png');

  const manifestHref = await page.locator('head link[rel="manifest"]').first().getAttribute('href');
  expect(manifestHref).toBe('/manifest.webmanifest');

  for (const assetPath of [
    '/favicon.ico',
    '/icon.png',
    '/apple-icon.png',
    '/icons/icon-192.png',
    '/icons/icon-512.png',
  ]) {
    const res = await request.get(assetPath);
    expect(res.status()).toBe(200);
    expect(res.headers()['content-type'] ?? '').toMatch(/^image\//);
    expect((await res.body()).byteLength).toBeGreaterThan(100);
  }

  const manifestRes = await request.get('/manifest.webmanifest');
  expect(manifestRes.status()).toBe(200);
  const manifest = await manifestRes.json();
  expect(manifest.theme_color).toBe('#C94F00');
  const sizes = (manifest.icons as Array<{ sizes: string }>).map((i) => i.sizes);
  expect(sizes).toContain('192x192');
  expect(sizes).toContain('512x512');
});
