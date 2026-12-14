import { defineConfig } from '@playwright/test';

const baseURL = 'http://127.0.0.1:5281';

export default defineConfig({
    testDir: './e2e',
    testMatch: 'web-parity.spec.ts',
    timeout: 60_000,
    workers: 1,
    reporter: 'line',
    use: { baseURL, browserName: 'chromium', serviceWorkers: 'block' },
    webServer: {
        command: 'npm run dev -- --host 127.0.0.1 --port 5281 --strictPort',
        url: baseURL,
        reuseExistingServer: false,
    },
});
