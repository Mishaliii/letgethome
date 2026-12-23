import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { expect, test } from '@playwright/test';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });

test('Chat widget: stay cards, callback modal from chat & footer, Escape close, Near me fallback + DB cleanup', async ({
  page,
}) => {
  const testGuestName = `Playwright Chat ${Date.now()}`;
  const pool = process.env.DATABASE_URL ? new pg.Pool({ connectionString: process.env.DATABASE_URL }) : null;
  const capturedSessionIds: string[] = [];

  page.on('response', async (res) => {
    if (res.url().includes('/api/v1/chat/sessions') && res.request().method() === 'POST' && res.status() < 300) {
      try {
        const body = (await res.json()) as { sessionId?: string };
        if (body.sessionId) capturedSessionIds.push(body.sessionId);
      } catch {
        // ignore non-json
      }
    }
  });

  try {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');

    // 1. Open floating chat widget & verify Escape closes and restores trigger focus
    const chatTrigger = page.getByRole('button', { name: 'Chat with us' });
    await expect(chatTrigger).toBeVisible({ timeout: 15_000 });
    await chatTrigger.click();

    const chatDialog = page.getByRole('dialog', { name: /Let Get Home Assistant/i });
    await expect(chatDialog).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(chatDialog).toBeHidden();
    await expect(chatTrigger).toBeFocused();

    // 2. Re-open chat, ask for stays in Kochi, and verify stay cards appear
    await chatTrigger.click();
    await expect(chatDialog).toBeVisible();

    await chatDialog.getByLabel('Chat message').fill('Show hourly stays in Kochi');
    await chatDialog.getByRole('button', { name: 'Send message' }).click();
    await expect(chatDialog.getByRole('link', { name: /View details/i }).first()).toBeVisible({
      timeout: 15_000,
    });

    // 3. Trigger Talk to a person -> submit CallbackModal -> verify confirmed reply
    await chatDialog.getByRole('button', { name: 'Talk to a person' }).click();
    const cbDialog = page.getByRole('dialog', { name: /Request a callback/i });
    await expect(cbDialog).toBeVisible();

    await cbDialog.getByLabel('Callback name').fill(testGuestName);
    await cbDialog.getByLabel('Callback phone number').fill('9876543210');
    await cbDialog.getByLabel('Callback city').fill('Kochi');
    await cbDialog.getByRole('button', { name: 'Confirm callback request' }).click();
    await expect(cbDialog.getByText(/Callback request received\./)).toBeVisible({ timeout: 15_000 });
    await cbDialog.getByRole('button', { name: 'Done' }).click();
    await expect(cbDialog).toBeHidden();

    // 4. Mobile 390px overflow check with chat widget open
    await page.setViewportSize({ width: 390, height: 844 });
    const mobileOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(mobileOverflow).toBe(false);

    // Close chat before testing footer & geolocation
    await page.keyboard.press('Escape');
    await expect(chatDialog).toBeHidden();

    // 5. Footer Request a callback trigger opens shared modal & Escape closes
    await page.locator('footer').getByRole('button', { name: 'Request a callback' }).click();
    await expect(cbDialog).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(cbDialog).toBeHidden();

    // 6. Near me denied-geolocation shows permission message and city fallback buttons
    await page.evaluate(() => {
      Object.defineProperty(navigator, 'geolocation', {
        configurable: true,
        value: {
          getCurrentPosition: (_ok: unknown, err: (e: { code: number }) => void) => err({ code: 1 }),
        },
      });
    });
    await page.getByRole('button', { name: /Near me/i }).click();
    await expect(page.getByText(/Location permission denied\./)).toBeVisible();
    await expect(page.getByRole('status').getByRole('button', { name: 'Kochi' })).toBeVisible();
  } finally {
    if (pool) {
      await pool.query('DELETE FROM callbacks WHERE name = $1', [testGuestName]);
      await pool.query(`DELETE FROM jobs WHERE payload::text LIKE $1`, [`%${testGuestName}%`]);
      if (capturedSessionIds.length > 0) {
        await pool.query('DELETE FROM chat_messages WHERE session_id = ANY($1::uuid[])', [
          capturedSessionIds,
        ]);
        await pool.query('DELETE FROM chat_sessions WHERE id = ANY($1::uuid[])', [
          capturedSessionIds,
        ]);
      }
      await pool.end();
    }
  }
});
