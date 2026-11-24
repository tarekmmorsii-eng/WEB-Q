import { expect, test, type Page } from '@playwright/test';

test.use({
    viewport: { width: 390, height: 780 },
    hasTouch: true,
    isMobile: true,
    reducedMotion: 'reduce',
    serviceWorkers: 'block',
    actionTimeout: 12000,
});

const toolbarSelector = '#navigation-bar[data-unified-controls="true"]';
const originalPageSelector = '.swiper-slide-active .mushaf-page-qpc';
const wordSelector = '[data-word-surah]';
const playerSelector = '#tour-audio-player';

const toolbar = (page: Page) => page.locator(toolbarSelector);
const action = (page: Page, name: string) => toolbar(page).locator(`[data-reading-action="${name}"]`);
const hiddenWords = (page: Page, selector = originalPageSelector) => page.locator(`${selector} [data-reveal-key]`);

async function tapPageMargin(page: Page, preferredY = 160) {
    const point = await page.locator('main').evaluate((main, preferredY) => {
        const rect = main.getBoundingClientRect();
        const wordRects = Array.from(main.querySelectorAll('.swiper-slide-active [data-word-surah], .reading-page-qpc [data-word-surah]'),
            word => word.getBoundingClientRect());
        const yOffsets = [preferredY, 8, 18, 34, 106, 135, 189, 223, 254, 283];
        for (const offset of yOffsets) {
            const y = Math.max(0, rect.top) + offset;
            for (const x of [rect.left + 2, rect.right - 2, rect.left + 8, rect.right - 8]) {
                const target = document.elementFromPoint(x, y);
                // Chromium can retarget a mobile tap to a nearby interactive word.
                const nearWord = wordRects.some(word => x >= word.left - 25 && x <= word.right + 25 && y >= word.top - 25 && y <= word.bottom + 25);
                if (!nearWord && target && main.contains(target) && !target.closest('button, [role="button"]')) return { x, y };
            }
        }
        throw new Error('No non-interactive margin point was available');
    }, preferredY);
    await page.touchscreen.tap(point.x, point.y);
}

async function showControls(page: Page) {
    const bar = toolbar(page);
    await expect.poll(async () => {
        if (await bar.getAttribute('data-controls-visible') !== 'true') await tapPageMargin(page);
        return bar.getAttribute('data-controls-visible');
    }).toBe('true');
}

async function openReader(page: Page, baseURL?: string) {
    const appURL = process.env.READING_CONTROLS_APP_URL || baseURL || 'http://127.0.0.1:5180';
    const origin = new URL(appURL).origin;
    await page.addInitScript(() => {
        if (sessionStorage.getItem('unified-controls-seeded')) return;
        sessionStorage.setItem('unified-controls-seeded', 'true');
        localStorage.setItem('hasSeenTour', 'true');
        localStorage.setItem('quran_language_selected', 'true');
        localStorage.setItem('quran_last_page', '4');
        localStorage.setItem('prayer_mode_migrated', '1');
        localStorage.setItem('quran_app_settings', JSON.stringify({ language: 'ar', prayerMode: false }));
        localStorage.setItem('mushaf_measurement_choice_v1', JSON.stringify({ version: 1, age: 'unknown', allowed: false }));
    });
    await page.route(/^https?:\/\//, route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
    await page.goto(appURL, { waitUntil: 'domcontentloaded' });
    await expect(page.locator(originalPageSelector).locator(wordSelector).first()).toBeVisible({ timeout: 30000 });
    await expect(page.getByText('نسخة تجريبية', { exact: true })).toHaveCount(0);
    await page.evaluate(() => document.fonts.ready);
    await showControls(page);
}

async function selectHideMode(page: Page, mode: string, option: number) {
    await showControls(page);
    await action(page, 'practice').tap();
    await toolbar(page).locator(`#tour-btn-${mode}`).tap();
    await toolbar(page).locator(`#tour-dropdown-${mode} > div > button`).nth(option).tap();
}

async function originalGeometry(page: Page) {
    return page.locator(originalPageSelector).evaluate((mushaf, selector) => {
        const bounds = (element: Element) => {
            const { x, y, width, height } = element.getBoundingClientRect();
            return [x, y, width, height];
        };
        return {
            mushaf: bounds(mushaf),
            words: Array.from(mushaf.querySelectorAll(selector)).map(word => [word.textContent, ...bounds(word)]),
        };
    }, wordSelector);
}

test('every hiding mode exposes Show All directly in the bottom bar and clears the masks', async ({ page, baseURL }) => {
    test.setTimeout(120000);
    await openReader(page, baseURL);

    const cases = [
        { mode: 'HIDE_ALL_AYAHS', option: 0 },
        { mode: 'HIDE_ALL_AYAHS', option: 1 },
        { mode: 'HIDE_RANDOM_AYAHS', option: 0 },
        { mode: 'HIDE_RANDOM_WORDS', option: 1 },
        { mode: 'TOGGLE_FIRST_WORD', option: 0 },
        { mode: 'TOGGLE_LAST_WORD', option: 0 },
    ];
    for (const { mode, option } of cases) {
        await test.step(`${mode} ${option}`, async () => {
            await selectHideMode(page, mode, option);
            await expect(hiddenWords(page).first()).toBeAttached();
            if (mode === 'HIDE_ALL_AYAHS') {
                await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('quran_app_settings') || '{}').prayerMode)).toBe(true);
                await tapPageMargin(page, 80);
                await expect(toolbar(page)).toHaveAttribute('data-controls-visible', 'false');
                await page.waitForTimeout(380); // Distinguish this tap from the existing double-tap page gesture.
                await showControls(page);
            }
            await expect(action(page, 'show-all')).toBeVisible();
            await action(page, 'show-all').tap();
            await expect(hiddenWords(page)).toHaveCount(0);
            await expect(action(page, 'show-all')).toHaveCount(0);
        });
    }

    await selectHideMode(page, 'HIDE_RANDOM_WORDS', 2);
    await expect(hiddenWords(page)).toHaveCount(0);
    await expect(action(page, 'show-all')).toBeVisible();
    await action(page, 'show-all').tap();
    await expect(action(page, 'show-all')).toHaveCount(0);
});

test('tapping the text or margin toggles the single overlay without shifting the original page', async ({ page, baseURL }) => {
    test.setTimeout(60000);
    await openReader(page, baseURL);
    await expect(page.locator('#mushaf-controls-header')).toHaveCount(0);
    await expect(toolbar(page)).toHaveCSS('position', 'fixed');
    await expect(action(page, 'practice')).toBeVisible();
    await page.evaluate(() => document.documentElement.style.setProperty('--android-navigation-bar-height', '48px'));
    await expect(toolbar(page)).toHaveCSS('bottom', '48px');
    const initial = await originalGeometry(page);

    const ordinaryWord = page.locator(originalPageSelector).locator(`${wordSelector}:not(:has(.ayah-number-wrapper))`).first();
    await ordinaryWord.tap();
    await expect(toolbar(page)).toHaveAttribute('data-controls-visible', 'false');
    expect(await originalGeometry(page)).toEqual(initial);

    await tapPageMargin(page);
    await expect(toolbar(page)).toHaveAttribute('data-controls-visible', 'true');
    expect(await originalGeometry(page)).toEqual(initial);
    await expect.poll(() => page.evaluate(() => localStorage.getItem('quran_last_page'))).toBe('4');

    await action(page, 'more').tap();
    await expect(action(page, 'settings')).toBeVisible();
    await toolbar(page).locator('#reading-controls-back').tap();
    await expect(action(page, 'practice')).toBeVisible();
    expect(await originalGeometry(page)).toEqual(initial);
});

test('audio replaces the toolbar and clears hiding while keeping the enlarged view', async ({ page, baseURL }) => {
    test.setTimeout(60000);
    await openReader(page, baseURL);
    await action(page, 'zoom').tap();
    const enlargedPage = '.reading-page-qpc';
    await expect(page.locator(enlargedPage).locator(wordSelector).first()).toBeVisible();
    await action(page, 'zoom-in').tap();
    await expect.poll(() => page.evaluate(() => localStorage.getItem('quran_reading_font_size'))).toBe('34');
    await toolbar(page).locator('#reading-controls-back').tap();

    await selectHideMode(page, 'TOGGLE_FIRST_WORD', 0);
    await expect(hiddenWords(page, enlargedPage).first()).toBeAttached();
    await expect(action(page, 'show-all')).toBeVisible();
    await action(page, 'audio').tap();
    const player = page.locator(playerSelector);
    await expect(player).toBeVisible();
    await expect(hiddenWords(page, enlargedPage)).toHaveCount(0);
    await expect(toolbar(page)).toHaveCount(0);
    await expect(player.locator('[data-reading-action]')).toHaveCount(0);
    await expect(page.locator(enlargedPage)).toBeVisible();

    await player.getByRole('button', { name: 'إغلاق', exact: true }).tap();
    await expect(player).toHaveCount(0);
    await showControls(page);
    await expect(action(page, 'practice')).toBeVisible();
    await expect(action(page, 'show-all')).toHaveCount(0);
    await expect.poll(() => page.evaluate(() => localStorage.getItem('quran_reading_font_size'))).toBe('34');
});
