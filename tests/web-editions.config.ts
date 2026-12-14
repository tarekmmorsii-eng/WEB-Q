import { defineConfig } from '@playwright/test';
import { fileURLToPath } from 'node:url';

const baseURL = 'http://127.0.0.1:5284';

export default defineConfig({
    testDir: './e2e',
    testMatch: 'web-editions.spec.ts',
    workers: 1,
    timeout: 60_000,
    expect: { timeout: 15_000 },
    reporter: 'line',
    use: { baseURL, browserName: 'chromium', serviceWorkers: 'block' },
    webServer: {
        command: 'npm run preview -- --host 127.0.0.1 --port 5284 --strictPort',
        cwd: fileURLToPath(new URL('../', import.meta.url)),
        url: baseURL,
        reuseExistingServer: false,
    },
});
