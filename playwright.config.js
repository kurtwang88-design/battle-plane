import { defineConfig, devices } from '@playwright/test';

// BP_BASE=https://<owner>.github.io/battle-plane/ npx playwright test → test the live site instead.
const live = process.env.BP_BASE;
const phone = (w, h) => ({ ...devices['iPhone 13'], browserName: 'webkit', viewport: { width: w, height: h }, screen: { width: w, height: h } });
export default defineConfig({
  testDir: './tests',
  timeout: 90_000,
  fullyParallel: true,
  reporter: [['list']],
  use: { baseURL: live || 'http://localhost:8134/battle-plane/', trace: 'off' },
  projects: [
    { name: '12-mini', use: phone(375, 812), metadata: { top: 50 } },
    { name: '13-pro', use: phone(390, 844), metadata: { top: 47 } },
  ],
  webServer: live ? undefined : { command: 'node tools/serve.mjs', env: { PORT: '8134' }, url: 'http://localhost:8134/battle-plane/', reuseExistingServer: true },
});
