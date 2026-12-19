import { join } from 'node:path';
import type { Page } from '@playwright/test';

export async function allowWebTajweedFonts(page: Page) {
    await page.route('https://verses.quran.foundation/fonts/quran/hafs/v4/colrv1/woff2/*.woff2', route => {
        const fixtures = process.env.MUSHAF_TEST_TAJWEED_FONTS;
        if (!fixtures) return route.continue();
        const file = new URL(route.request().url()).pathname.split('/').at(-1)!;
        if (!/^p\d+\.woff2$/.test(file)) return route.abort();
        return route.fulfill({
            path: join(fixtures, file), contentType: 'font/woff2', headers: { 'Access-Control-Allow-Origin': '*' },
        });
    });
}
