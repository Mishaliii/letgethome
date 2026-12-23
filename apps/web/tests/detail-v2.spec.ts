import { expect, test } from '@playwright/test';

test('Detail V2a: photo lightbox, sticky scroll-spy tabs, room filter chips, rate selection & 390px mobile check', async ({
  page,
}) => {
  await page.goto('/stays/LGH-KOC-001');

  // 1. Breadcrumb & title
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

  // 4. Guest score card, Host card & Facilities modal
  await expect(page.getByText('Guests who stayed here liked')).toBeVisible();
  await expect(page.getByText('Hosted by')).toBeVisible();

  const seeAllFac = page.getByRole('button', { name: /See all .* facilities/i });
  if (await seeAllFac.isVisible()) {
    await seeAllFac.click();
    const facModal = page.getByRole('dialog', { name: 'All property facilities' });
    await expect(facModal).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(facModal).toHaveCount(0);
  }

  // 5. Room filter chips & rate plan selection syncing to StickyQuoteCard
  const queenChip = page.getByRole('button', { name: 'Queen bed' });
  await queenChip.click();
  await expect(queenChip).toHaveAttribute('aria-pressed', 'true');
  await queenChip.click();

  const rateBtn = page.getByRole('button', { name: /Room only/i }).first();
  await rateBtn.click();
  await expect(rateBtn).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByText('Reserve & Checkout')).toBeEnabled();

  // 6. 390px mobile horizontal overflow check
  await page.setViewportSize({ width: 390, height: 844 });
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
  expect(overflow).toBe(false);
});
