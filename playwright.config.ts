import { defineConfig, devices } from '@playwright/test';

const existingPreview = process.env.MUSHAF_TEST_BASE_URL;
const baseURL = existingPreview || 'http://127.0.0.1:5174';

export default defineConfig({
    testDir: './tests/e2e',
    fullyParallel: true,
    forbidOnly: !!process.env.CI,
    retries: process.env.CI ? 2 : 0,
    workers: process.env.CI ? 1 : undefined,
    reporter: 'html',
    use: {
        baseURL,
        trace: 'on-first-retry',
    },
    projects: [
        {
            name: 'chromium',
            use: { ...devices['Desktop Chrome'] },
        },
    ],
    webServer: existingPreview ? undefined : {
        command: 'node node_modules/vite/bin/vite.js --host 127.0.0.1 --port 5174 --strictPort',
        url: baseURL,
        reuseExistingServer: !process.env.CI,
    },
});
