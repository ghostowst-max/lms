import { defineConfig, devices } from '@playwright/test';

const ci = !!process.env['CI'];

export default defineConfig({
  testDir: './e2e',
  workers: 1,
  retries: ci ? 1 : 0,
  reporter: ci ? [['github'], ['html', { open: 'never' }]] : 'list',
  expect: { timeout: 15_000 },
  use: { baseURL: 'http://localhost:3000', trace: 'retain-on-failure' },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: [
    {
      // Le limiteur de debit est desactive pour les parcours de test (il est teste cote API).
      command: `pnpm --filter @lms/api ${ci ? 'start' : 'dev'}`,
      url: 'http://localhost:4000/docs',
      env: { THROTTLE_OFF: '1' },
      reuseExistingServer: !ci,
      timeout: 120_000,
    },
    {
      command: `pnpm --filter @lms/web ${ci ? 'start' : 'dev'}`,
      url: 'http://localhost:3000/fr/login',
      reuseExistingServer: !ci,
      timeout: 180_000,
    },
  ],
});
