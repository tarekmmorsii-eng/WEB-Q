import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { expect, test, type Page } from '@playwright/test';

test.use({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
    reducedMotion: 'reduce',
    serviceWorkers: 'block',
});

const fontUrlPattern = /^https:\/\/verses\.quran\.foundation\/fonts\/quran\/hafs\/v4\/colrv1\/woff2\/p(\d+)\.woff2$/;
const tajweedAction = 'tajweed-juz1-font';
const wordAudioUrl = 'https://audio.qurancdn.com/wbw/002_022_021.mp3';
const wordPhrase = 'أَندَادًا';
const meaningText = 'أمثالًا وشركاء';
const errorText = 'تعذّر تحميل خط التجويد. حاول مرة أخرى.';

const activePage = (page: Page) => page.locator('.swiper-slide-active .mushaf-page-qpc');
const lines = (page: Page) => activePage(page).locator('.qpc-v2-line[data-line-type="ayah"]');
const toolbar = (page: Page) => page.locator('#navigation-bar[data-unified-controls="true"]');
const button = (page: Page, action: string) => toolbar(page).locator(`[data-reading-action="${action}"]`);
const word = (page: Page) => activePage(page).locator('[data-word-surah="2"][data-word-ayah="22"]').nth(20);

async function openMore(page: Page) {
    await expect.poll(async () => {
        const controls = toolbar(page);
        if (await controls.getAttribute('data-controls-visible') === 'true') return true;
        await page.locator('main').dispatchEvent('click');
        return false;
    }).toBe(true);
    if (await toolbar(page).getAttribute('data-reading-panel') !== 'more') {
        await button(page, 'more').tap();
    }
    await expect(toolbar(page)).toHaveAttribute('data-reading-panel', 'more');
}

async function holdWord(page: Page, expectedPlayCount: number) {
    const box = await word(page).boundingBox();
    if (!box) throw new Error('Page 4 word 2:22:21 has no touch target');
    const input = await page.context().newCDPSession(page);
    try {
        await input.send('Input.dispatchTouchEvent', {
            type: 'touchStart', touchPoints: [{ x: box.x + box.width / 2, y: box.y + box.height / 2 }],
        });
        const tooltip = page.locator('.word-meaning-tooltip');
        await expect(tooltip.getByText(meaningText, { exact: true })).toBeVisible();
        await expect.poll(() => page.evaluate(() => (window as Window & { testWordAudioCalls?: string[] }).testWordAudioCalls))
            .toEqual(Array(expectedPlayCount).fill(wordAudioUrl));
    } finally {
        await input.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        await input.detach();
    }
    await expect.poll(async () => {
        if (await page.locator('.word-meaning-tooltip').count() === 0) return true;
        await page.locator('main').dispatchEvent('pointerdown');
        return false;
    }).toBe(true);
}

async function goToPage(page: Page, pageNumber: number) {
    await page.locator('main .swiper').evaluate((element, index) => {
        (element as HTMLElement & { swiper: { slideTo(index: number, speed: number): void } }).swiper.slideTo(index, 0);
    }, pageNumber - 1);
    await expect(page.locator('main .swiper-slide-active')).toHaveAttribute('data-swiper-slide-index', String(pageNumber - 1));
}

async function expectPageFont(page: Page, pageNumber: number, tajweed: boolean) {
    const expectedFamily = tajweed ? `p${pageNumber}-tajweed-v4` : `p${pageNumber}-v2`;
    const expectedLines = pageNumber === 1 ? 7 : pageNumber === 2 ? 6 : 15;
    await expect(lines(page)).toHaveCount(expectedLines);
    await expect.poll(() => lines(page).evaluateAll((elements, family) => ({
        families: [...new Set(elements.map(element => getComputedStyle(element).fontFamily))],
        loaded: [...document.fonts].some(font => font.status === 'loaded' && font.family === family),
    }), expectedFamily)).toEqual({ families: [expectedFamily], loaded: true });
}

test('the Tajweed switch retries, preserves word interactions, and reaches the final page', async ({ page, request }) => {
    test.setTimeout(180_000);
    const appURL = process.env.TAJWEED_JUZ1_APP_URL;
    test.skip(!appURL, 'Set TAJWEED_JUZ1_APP_URL to a tajweed-juz1-font-trial build.');
    if (!appURL) return;
    const origin = new URL(appURL).origin;
    const fixtureDirectory = process.env.TAJWEED_JUZ1_FONT_FIXTURE_DIR;

    await page.addInitScript(({ wordAudioUrl }) => {
        if (!sessionStorage.getItem('tajweed-juz1-seeded')) {
            sessionStorage.setItem('tajweed-juz1-seeded', 'true');
            localStorage.setItem('hasSeenTour', 'true');
            localStorage.setItem('quran_language_selected', 'true');
            localStorage.setItem('quran_last_page', '4');
            localStorage.setItem('prayer_mode_migrated', '1');
            localStorage.setItem('quran_app_settings', JSON.stringify({
                language: 'ar', prayerMode: false, showWordMeanings: true, enableWordLongPressAudio: true,
            }));
            localStorage.setItem('mushaf_measurement_choice_v1', JSON.stringify({ version: 1, age: 'unknown', allowed: false }));
        }
        const audioCalls: string[] = [];
        (window as Window & { testWordAudioCalls?: string[] }).testWordAudioCalls = audioCalls;
        const BrowserAudio = window.Audio;
        window.Audio = function TestAudio(src?: string) {
            const audio = new BrowserAudio(src);
            if (src === wordAudioUrl) {
                audio.preload = 'none';
                audio.play = async () => { audioCalls.push(src); };
            }
            return audio;
        } as typeof window.Audio;
    }, { wordAudioUrl });

    await page.route(/^https?:\/\//, route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
    await page.route('**/data/new_ma3any_pos.json', route => route.fulfill({
        json: { '2:22': { 21: { phrase: wordPhrase, meaning: meaningText } } },
    }));
    const fontAttempts = new Map<number, number>();
    await page.route(fontUrlPattern, async route => {
        const url = route.request().url();
        const pageNumber = Number(url.match(fontUrlPattern)?.[1]);
        const attempts = (fontAttempts.get(pageNumber) ?? 0) + 1;
        fontAttempts.set(pageNumber, attempts);
        const headers = { 'Access-Control-Allow-Origin': '*' };
        if (pageNumber === 4 && attempts === 1) return route.fulfill({ status: 503, headers });
        if (pageNumber < 1 || pageNumber > 604) return route.abort();
        if (fixtureDirectory) {
            const body = await readFile(join(fixtureDirectory, `p${pageNumber}.woff2`));
            return route.fulfill({ body, contentType: 'font/woff2', headers });
        }
        const response = await request.get(url, { timeout: 15_000 });
        await expect(response).toBeOK();
        return route.fulfill({ body: await response.body(), contentType: 'font/woff2', headers });
    });

    await page.goto(appURL, { waitUntil: 'domcontentloaded' });
    await expect(word(page)).toBeVisible({ timeout: 30_000 });
    await expectPageFont(page, 4, false);
    await expect.poll(() => page.evaluate(() => Boolean((window as Window & { __ma3anyData?: unknown }).__ma3anyData))).toBe(true);
    const verseWords = activePage(page).locator('[data-word-surah="2"][data-word-ayah="22"]');
    const originalText = await verseWords.allTextContents();
    await word(page).evaluate(element => element.setAttribute('data-test-original-word', 'true'));
    await holdWord(page, 1);

    await openMore(page);
    const switchButton = button(page, tajweedAction);
    expect(fontAttempts.size).toBe(0);
    await switchButton.tap();
    await expect(page.getByText(errorText, { exact: true })).toBeVisible();
    await expectPageFont(page, 4, false);
    await openMore(page);
    await switchButton.tap();
    await expectPageFont(page, 4, true);
    expect(fontAttempts.get(4)).toBe(2);
    await expect(word(page)).toHaveAttribute('data-test-original-word', 'true');
    expect(await verseWords.allTextContents()).toEqual(originalText);
    await holdWord(page, 2);

    await openMore(page);
    await expect(switchButton).toHaveAttribute('aria-pressed', 'true');
    await switchButton.tap();
    await expectPageFont(page, 4, false);
    await expect(word(page)).toHaveAttribute('data-test-original-word', 'true');
    await openMore(page);
    await expect(switchButton).toHaveAttribute('aria-pressed', 'false');
    await switchButton.tap();
    await expectPageFont(page, 4, true);
    expect(fontAttempts.get(4)).toBe(2);

    for (let pageNumber = 1; pageNumber <= 21; pageNumber++) {
        await goToPage(page, pageNumber);
        await expectPageFont(page, pageNumber, true);
        if (pageNumber <= 2) {
            await expect(activePage(page).locator('[data-line-type="surah_name"]')).toBeVisible();
            await expect(activePage(page).locator('[data-line-type="basmallah"]')).toHaveCount(pageNumber === 2 ? 1 : 0);
        }
    }
    await openMore(page);
    await expect(switchButton).toHaveAttribute('aria-pressed', 'true');
    for (const pageNumber of [22, 60, 107, 307, 475, 604]) {
        await goToPage(page, pageNumber);
        await expectPageFont(page, pageNumber, true);
        await openMore(page);
        await expect(switchButton).toHaveAttribute('aria-pressed', 'true');
        expect(fontAttempts.has(pageNumber)).toBe(true);
    }

    await goToPage(page, 21);
    await expectPageFont(page, 21, true);
    await openMore(page);
    await expect(switchButton).toHaveAttribute('aria-pressed', 'true');
});
