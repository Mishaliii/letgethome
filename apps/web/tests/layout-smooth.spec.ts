import { expect, test } from '@playwright/test';

function boxesOverlap(
  a: { x: number; y: number; width: number; height: number },
  b: { x: number; y: number; width: number; height: number },
) {
  return !(a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y);
}

test('Layout & smooth UX: sticky /stays sidebar wheel isolation, drawer, right icon-only chat, metadata, 404 & scroll back', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1366, height: 768 });

  // 1. Metadata, favicon, sticky Home -> Gift cards -> Back exact scroll restoration
  await page.goto('/');
  await expect(page).toHaveTitle(/Let Get Home/);
  const iconRes = await page.request.get('/icon.png');
  expect(iconRes.ok()).toBe(true);

  const chatHome = page.getByRole('button', { name: 'Chat with us' });
  const chatHomeBox = await chatHome.boundingBox();
  expect(chatHomeBox && chatHomeBox.width > 80 && chatHomeBox.x > 1100).toBe(true);

  await page.evaluate(() => window.scrollTo(0, 620));
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(500);
  await page.locator('header nav').getByRole('link', { name: 'Gift cards' }).click();
  await expect(page).toHaveURL('/gift-cards');
  await expect(page).toHaveTitle(/Gift Cards/);

  // Icon-only right-docked on account/gift-cards
  const chatGiftBox = await chatHome.boundingBox();
  expect(chatGiftBox && chatGiftBox.width <= 60 && chatGiftBox.x > 1200).toBe(true);

  await page.goBack();
  await expect(page).toHaveURL('/');
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(450);

  // 2. /stays sticky sidebar wheel isolation + empty-state CTA + hover prefetch -> detail -> Back
  await page.goto('/stays?type=HOURLY&sort=price_asc');
  await expect(page).toHaveTitle(/Search Stays/);
  await expect(page.getByRole('link', { name: 'Book now' }).first()).toBeVisible({ timeout: 15_000 });

  const sidebar = page.getByTestId('stays-filter-sidebar');
  await expect(sidebar).toBeVisible();
  const sidebarPos = await sidebar.evaluate((el) => getComputedStyle(el).position);
  expect(sidebarPos).toBe('sticky');

  // Expand amenity groups inside sidebar until it overflows internally, then verify wheel scrolls sidebar without moving window
  for (const label of ['Things to do and relax', 'Dining', 'Access and safety']) {
    const btn = sidebar.getByRole('button', { name: label });
    if (await btn.isVisible().catch(() => false)) {
      await btn.click();
    }
  }
  await expect.poll(() => sidebar.evaluate((el) => el.scrollHeight > el.clientHeight + 20)).toBe(true);
  const sbBox = await sidebar.boundingBox();
  if (sbBox) {
    const winBefore = await page.evaluate(() => window.scrollY);
    await page.mouse.move(sbBox.x + 40, sbBox.y + 80);
    await page.mouse.wheel(0, 240);
    await expect.poll(() => sidebar.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
    const winAfter = await page.evaluate(() => window.scrollY);
    expect(Math.abs(winAfter - winBefore)).toBeLessThan(20);
  }

  // Hover prefetch + click-to-content + Back scroll restoration
  await page.evaluate(() => window.scrollTo(0, 300));
  const firstBook = page.getByRole('link', { name: 'Book now' }).first();
  await firstBook.hover();
  await page.waitForTimeout(250);
  await firstBook.click();
  await expect(page).toHaveURL(/\/stays\/[^?]+\?type=HOURLY&sort=price_asc/);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible({ timeout: 10_000 });

  // Reserve button & right-docked icon-only chat launcher never overlap
  const detailChatBox = await chatHome.boundingBox();
  const reserveBox = await page.getByRole('button', { name: 'Reserve & Checkout' }).boundingBox();
  expect(detailChatBox && detailChatBox.width <= 60 && detailChatBox.x > 1200).toBe(true);
  expect(detailChatBox && reserveBox && boxesOverlap(detailChatBox, reserveBox)).toBe(false);

  await page.goBack();
  await expect(page).toHaveURL(/\/stays\?type=HOURLY&sort=price_asc/);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(200);

  // Empty state renders helpful action
  await page.goto('/stays?amenities=nonexistent_amenity_xyz');
  await expect(page.getByRole('button', { name: 'Clear all filters' })).toBeVisible({ timeout: 15_000 });

  // 3. Responsive checks at 375px & 768px (mobile filter drawer + zero horizontal overflow)
  for (const width of [375, 768]) {
    await page.setViewportSize({ width, height: 812 });
    await page.goto('/stays?type=HOURLY');
    await expect(page.getByRole('button', { name: 'Filters' })).toBeVisible({ timeout: 15_000 });
    await page.getByRole('button', { name: 'Filters' }).click();
    const drawer = page.getByRole('dialog', { name: 'Filter stays' });
    await expect(drawer).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(drawer).toHaveCount(0);

    for (const url of ['/', '/stays', '/stays/LGH-KOC-001', '/gift-cards']) {
      await page.goto(url);
      await page.waitForLoadState('domcontentloaded');
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
      expect(overflow).toBe(false);
    }
  }

  // 4. 404 route renders cleanly
  await page.goto('/missing-route-check-404');
  await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible();
});
