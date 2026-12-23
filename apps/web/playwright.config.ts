import { defineConfig } from '@playwright/test';

const isDevOriginOnly = process.argv.some((a) => a.includes('dev-origin'));

export default defineConfig({
  testDir: './tests',
  timeout: 90_000,
  use: {
    baseURL: 'http://127.0.0.1:3000',
  },
  projects: [
    {
      name: 'chromium',
      testIgnore: /dev-origin\.spec\.ts/,
    },
    {
      name: 'dev-origin',
      testMatch: /dev-origin\.spec\.ts/,
    },
  ],
  webServer: isDevOriginOnly
    ? undefined
    : [
        {
          command: 'pnpm --filter @letgethome/backend start',
          port: 4000,
          reuseExistingServer: true,
          timeout: 60_000,
        },
        {
          command: 'pnpm --filter @letgethome/web start',
          port: 3000,
          reuseExistingServer: true,
          timeout: 60_000,
        },
      ],
});
