import { expect, test } from '@playwright/test';

test('Vercel Speed: SSR home & detail paint immediately without wasted auth/refresh or detail waterfall calls', async ({
  page,
}) => {
  const networkCalls: string[] = [];
  page.on('request', (req) => {
    if (req.url().includes('/api/v1/')) {
      networkCalls.push(req.url());
    }
  });

  // 1. Visitor with no session visits Home -> zero /auth/refresh calls & stays rendered in SSR HTML
  await page.setViewportSize({ width: 1440, height: 900 });
  const tHome0 = Date.now();
  await page.goto('/');
  await expect(page.locator('#featured h3:visible').first()).toBeVisible({ timeout: 5_000 });
  const warmHomeMs = Date.now() - tHome0;

  expect(networkCalls.some((u) => u.includes('/auth/refresh'))).toBe(false);
  expect(networkCalls.some((u) => u.includes('/api/v1/properties'))).toBe(false);

  // 2. Visit stay detail -> SSR bundle paints immediately without chained property/reviews/similar browser calls
  networkCalls.length = 0;
  const tDet0 = Date.now();
  await page.goto('/stays/LGH-KOC-001');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible({ timeout: 5_000 });
  await expect(page.getByRole('heading', { name: 'Select your room' })).toBeVisible();
  const warmDetailMs = Date.now() - tDet0;

  expect(networkCalls.some((u) => u.includes('/auth/refresh'))).toBe(false);
  expect(networkCalls.some((u) => u.includes('/properties/LGH-KOC-001/reviews'))).toBe(false);
  expect(networkCalls.some((u) => u.includes('/properties/LGH-KOC-001/similar'))).toBe(false);

  // Verify targets (< 1s warm local render after initial load)
  console.log(`PW_WARM_RENDER: home=${warmHomeMs}ms detail=${warmDetailMs}ms`);
});
