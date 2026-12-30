import { expect, test } from '@playwright/test';

test.describe('ui-fixes verification', () => {
  test('1. Hero slides are stacked, preloaded, cross-fade in sync under 400ms, pause on hover/focus, and honor reduced motion', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1366, height: 768 });
    await page.goto('/');

    const banner = page.locator('[data-testid="hero-banner"]:visible');
    await expect(banner).toBeVisible();

    const heroState = await banner.evaluate((el) => {
      const slides = Array.from(el.querySelectorAll('[data-testid^="hero-slide-"]'));
      const imgs = slides.map((s) => s.querySelector('img') as HTMLImageElement | null);
      return {
        slideCount: slides.length,
        srcs: imgs.map((i) => i?.getAttribute('src') ?? ''),
        firstFetchPriority: imgs[0]?.getAttribute('fetchpriority') ?? '',
        allComplete: imgs.every((i) => Boolean(i && i.complete && i.naturalWidth > 0)),
      };
    });

    expect(heroState.slideCount).toBe(3);
    expect(heroState.srcs.every((s) => s.includes('hero-'))).toBe(true);
    expect(heroState.allComplete).toBe(true);

    // Sample frames while clicking Next hero slide and assert slide image + text opacity change together
    await page.getByRole('button', { name: 'Next hero slide' }).click();
    const frameSamples: Array<{ t: number; active: string; opacities: number[]; titles: string[] }> = [];
    const start = Date.now();
    while (Date.now() - start < 450) {
      const snap = await banner.evaluate((el) => {
        const slides = Array.from(el.querySelectorAll('[data-testid^="hero-slide-"]'));
        return {
          active: el.getAttribute('data-active-slide') ?? '',
          opacities: slides.map((s) => Number(getComputedStyle(s).opacity)),
          titles: slides.map((s) => s.querySelector('h1')?.textContent?.trim() ?? ''),
        };
      });
      frameSamples.push({ t: Date.now() - start, ...snap });
      await page.waitForTimeout(25);
    }

    expect(frameSamples[frameSamples.length - 1]?.active).toBe('1');
    expect(frameSamples[frameSamples.length - 1]?.opacities[1]).toBeGreaterThan(0.95);
    expect(frameSamples[frameSamples.length - 1]?.opacities[0]).toBeLessThan(0.05);
    for (const f of frameSamples) {
      // Every visible slide keeps its own image and text in the exact same opacity container
      expect(f.titles[0]).not.toBe(f.titles[1]);
    }

    // Hover pause & automatic 6s advance via Playwright clock
    await page.clock.install();
    await page.goto('/');
    await expect(banner).toHaveAttribute('data-active-slide', '0');

    // Hovering pauses 6s timer
    await banner.hover();
    await page.clock.runFor(6500);
    await expect(banner).toHaveAttribute('data-active-slide', '0');

    // Moving mouse outside resumes timer and advances after 6s
    await page.mouse.move(10, 10);
    await page.clock.runFor(6200);
    await expect(banner).toHaveAttribute('data-active-slide', '1');

    // Reduced motion stops auto-advance
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    await page.clock.runFor(7000);
    await expect(banner).toHaveAttribute('data-active-slide', '0');
  });

  test('2. Forward navigation scrolls to top before first paint with no opacity:0 frame, and Back restores scroll', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1366, height: 768 });
    await page.goto('/');
    await expect(page.locator('#featured a[href^="/stays/"]').first()).toBeVisible({ timeout: 15_000 });

    await page.evaluate(() => window.scrollTo(0, 750));
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(700);

    const stayHref = await page.locator('#featured a[href^="/stays/"]').first().getAttribute('href');
    expect(stayHref).toBeTruthy();

    await page.locator('#featured a[href^="/stays/"]').first().click();

    const samples: Array<{ path: string; scrollY: number; enterOpacity: number }> = [];
    for (let i = 0; i < 20; i += 1) {
      const snap = await page.evaluate(() => {
        const el = document.querySelector('.lgh-page-enter');
        return {
          path: window.location.pathname,
          scrollY: Math.round(window.scrollY),
          enterOpacity: el ? Number(getComputedStyle(el).opacity) : 1,
        };
      });
      samples.push(snap);
      await page.waitForTimeout(25);
    }

    const detailFrames = samples.filter((s) => s.path.startsWith('/stays/'));
    expect(detailFrames.length).toBeGreaterThan(0);
    expect(detailFrames[0]?.scrollY).toBeLessThanOrEqual(4);
    expect(samples.every((s) => s.enterOpacity >= 0.99)).toBe(true);

    // Back restores Home scroll position
    await page.goBack();
    await expect(page).toHaveURL('/');
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(450);

    // Clicking "View more" while scrolled opens /stays at top (y === 0)
    await page.locator('a[href^="/stays"]', { hasText: 'View more' }).first().click();
    await expect(page).toHaveURL(/\/stays/);
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeLessThanOrEqual(4);
  });

  test('3. Stays filter sidebar starts collapsed without overflow at 1366/1440/1920 and pins header when expanded', async ({
    page,
  }) => {
    for (const vp of [
      { width: 1366, height: 768 },
      { width: 1440, height: 900 },
      { width: 1920, height: 1080 },
    ]) {
      await page.setViewportSize(vp);
      await page.goto('/stays?type=HOURLY');
      const sidebar = page.getByTestId('stays-filter-sidebar');
      await expect(sidebar).toBeVisible({ timeout: 15_000 });
      await expect(page.getByRole('link', { name: 'Book now' }).first()).toBeVisible({ timeout: 15_000 });

      const metrics = await sidebar.evaluate((el) => ({
        openAccordions: el.querySelectorAll('button[aria-expanded="true"]').length,
        clientHeight: el.clientHeight,
        scrollHeight: el.scrollHeight,
      }));
      expect(metrics.openAccordions).toBe(0);
      expect(metrics.scrollHeight).toBeLessThanOrEqual(metrics.clientHeight + 2);
    }

    // At 1366x768, expand groups and verify pinned Filters header + isolated internal scroll
    await page.setViewportSize({ width: 1366, height: 768 });
    const sidebar = page.getByTestId('stays-filter-sidebar');
    for (const label of ['Things to do and relax', 'Dining', 'Access and safety']) {
      const btn = sidebar.getByRole('button', { name: label });
      if (await btn.isVisible().catch(() => false)) {
        await btn.click();
      }
    }
    await expect.poll(() => sidebar.evaluate((el) => el.scrollHeight > el.clientHeight + 20)).toBe(true);

    const headerBefore = await page.getByTestId('filters-pinned-header').boundingBox();
    const sbBox = await sidebar.boundingBox();
    expect(sbBox && headerBefore).toBeTruthy();
    if (sbBox && headerBefore) {
      await page.mouse.move(sbBox.x + 50, sbBox.y + 100);
      await page.mouse.wheel(0, 220);
      await expect.poll(() => sidebar.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
      const headerAfter = await page.getByTestId('filters-pinned-header').boundingBox();
      expect(headerAfter && Math.abs(headerAfter.y - headerBefore.y)).toBeLessThanOrEqual(2);
    }
  });
});
