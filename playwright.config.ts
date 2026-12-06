import { defineConfig, devices } from '@playwright/test';

const localTlsPin = process.env.PLAYWRIGHT_LOCAL_TLS_PIN;
const production = process.env.PLAYWRIGHT_PRODUCTION === 'true';

export default defineConfig({
  testDir: './src/test/e2e',
  fullyParallel: true,
  // Development compiles routes on demand and reads public CMS content.
  timeout: production ? 30_000 : 120_000,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: 'html',
  use: {
    baseURL: process.env.PLAYWRIGHT_BASE_URL || 'http://127.0.0.1:3010',
    trace: 'on-first-retry',
  },
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        channel: process.env.PLAYWRIGHT_CHANNEL || undefined,
        // Trust only the disposable fixture certificate, never all invalid certificates.
        ...(localTlsPin && { launchOptions: { args: [`--ignore-certificate-errors-spki-list=${localTlsPin}`] } }),
      },
    },
    {
      name: 'firefox',
      use: { ...devices['Desktop Firefox'] },
    },
    {
      name: 'webkit',
      use: { ...devices['Desktop Safari'] },
    },
  ],
  webServer: process.env.PLAYWRIGHT_EXTERNAL_SERVER === 'true' ? undefined : {
    command: production
      ? 'node node_modules/next/dist/bin/next start --hostname 127.0.0.1 --port 3010'
      : 'node scripts/dev-server.mjs 3010 .next-security-e2e',
    ...(production && { env: { NEXT_DIST_DIR: '.next' } }),
    url: 'http://127.0.0.1:3010',
    reuseExistingServer: !process.env.CI && !production,
  },
});
