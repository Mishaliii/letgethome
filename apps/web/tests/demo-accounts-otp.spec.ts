import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test } from '@playwright/test';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

test('Playwright backend sets reuseExistingServer=false, double-click Send OTP sends 1 request, .test email validates, and demo admin badge displays', async ({
  page,
}) => {
  // 1. Verify Playwright backend config disables server reuse
  const cfgText = fs.readFileSync(path.resolve(__dirname, '../playwright.config.ts'), 'utf8');
  expect(cfgText).toMatch(/port:\s*4000[\s\S]*?reuseExistingServer:\s*false/);

  // 2. Verify reserved .test email passes client validation on /signin
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('/signin');
  await page.locator('#user-signin-email').fill('user1@demo.letgethome.test');
  await page.locator('#user-signin-password').fill('WrongPass99');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page.getByText('Enter a valid email address.')).toHaveCount(0);

  // 3. Double-clicking Send OTP must fire only 1 POST /api/v1/auth/otp/request and show sent timestamp + spam hint
  let otpRequestCount = 0;
  let capturedClientReqId = '';
  await page.route('**/api/v1/auth/otp/request', async (route) => {
    otpRequestCount += 1;
    const body = route.request().postDataJSON() as { clientRequestId?: string };
    capturedClientReqId = body?.clientRequestId ?? '';
    await new Promise((r) => setTimeout(r, 250));
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        message: 'OTP sent',
        expiresInMinutes: 10,
        retryAfterSeconds: 60,
        cooldownSeconds: 60,
        nextResendAt: new Date(Date.now() + 60_000).toISOString(),
        sentAt: new Date().toISOString(),
        mailerProvider: 'resend',
      }),
    });
  });

  await page.getByRole('button', { name: 'Sign in with email OTP' }).click();
  await page.locator('#user-signin-otp-email').fill('otp-double@example.org');
  const sendBtn = page.getByRole('button', { name: 'Send OTP' });
  await sendBtn.dblclick();

  await expect(page.getByTestId('otp-spam-hint')).toBeVisible({ timeout: 5_000 });
  await expect(page.getByText(/Verification code sent to otp-double@example\.org at /i)).toBeVisible();
  expect(otpRequestCount).toBe(1);
  expect(capturedClientReqId.length).toBeGreaterThan(5);

  // 4. Demo admin badge displays in AdminShell and /admin/team
  await page.context().addCookies([{ name: 'lgh_session', value: '1', url: 'http://127.0.0.1:3000' }]);
  await page.route('**/api/v1/auth/refresh', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        accessToken: 'fake-demo-token',
        user: {
          id: '00000000-0000-0000-0000-000000000099',
          email: 'admin1@demo.letgethome.test',
          name: 'Demo Admin 1',
          role: 'ADMIN',
          isDemo: true,
          mustChangePassword: false,
        },
      }),
    }),
  );
  await page.route('**/api/v1/admin/team', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify([
        {
          id: '00000000-0000-0000-0000-000000000099',
          name: 'Demo Admin 1',
          email: 'admin1@demo.letgethome.test',
          isActive: true,
          isDemo: true,
          mustChangePassword: false,
          emailVerifiedAt: new Date().toISOString(),
          passwordChangedAt: new Date().toISOString(),
          createdAt: new Date().toISOString(),
          activeSessionCount: 1,
        },
      ]),
    }),
  );

  await page.goto('/admin/team');
  await expect(page.getByTestId('demo-admin-badge')).toHaveCount(2, { timeout: 10_000 });
  await expect(page.getByTestId('demo-admin-badge').first()).toHaveText('Demo');
});
