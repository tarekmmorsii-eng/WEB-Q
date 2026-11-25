import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';

test.use({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
    reducedMotion: 'reduce',
    serviceWorkers: 'block',
});

const fontUrl = 'https://verses.quran.foundation/fonts/quran/hafs/v4/colrv1/woff2/p4.woff2';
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

test('the Page 4 Tajweed switch retries and preserves touch, meaning, and word audio', async ({ page, request }) => {
    test.setTimeout(90_000);
    const appURL = process.env.TAJWEED_PAGE4_APP_URL;
    test.skip(!appURL, 'Set TAJWEED_PAGE4_APP_URL to a Tajweed page trial build.');
    if (!appURL) return;
    const origin = new URL(appURL).origin;
    const fixturePath = process.env.TAJWEED_PAGE4_FONT_FIXTURE;
    let fontBytes: Buffer;
    if (fixturePath?.endsWith('.html')) {
        const sample = await readFile(fixturePath, 'utf8');
        const embedded = sample.match(/<script type="application\/octet-stream" data-font-tajweed>([A-Za-z0-9+/=]+)<\/script>/)?.[1];
        if (!embedded) throw new Error('The font preview fixture has no embedded Tajweed font');
        fontBytes = Buffer.from(embedded, 'base64');
    } else if (fixturePath) {
        fontBytes = await readFile(fixturePath);
    } else {
        const response = await request.get(fontUrl, { timeout: 15_000 });
        await expect(response).toBeOK();
        fontBytes = await response.body();
    }

    await page.addInitScript(({ wordAudioUrl }) => {
        if (!sessionStorage.getItem('tajweed-page4-seeded')) {
            sessionStorage.setItem('tajweed-page4-seeded', 'true');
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
    let fontAttempts = 0;
    await page.route(fontUrl, route => {
        fontAttempts++;
        const headers = { 'Access-Control-Allow-Origin': '*' };
        if (fontAttempts === 1) return route.fulfill({ status: 503, headers });
        return route.fulfill({ body: fontBytes, contentType: 'font/woff2', headers });
    });

    await page.goto(appURL, { waitUntil: 'domcontentloaded' });
    await expect(word(page)).toBeVisible({ timeout: 30_000 });
    await expect(lines(page)).toHaveCount(15);
    await expect(lines(page).first()).toHaveCSS('font-family', 'p4-v2');
    await expect.poll(() => page.evaluate(() => Boolean((window as Window & { __ma3anyData?: unknown }).__ma3anyData))).toBe(true);
    const verseWords = activePage(page).locator('[data-word-surah="2"][data-word-ayah="22"]');
    const originalText = await verseWords.allTextContents();
    await word(page).evaluate(element => element.setAttribute('data-test-original-word', 'true'));
    await holdWord(page, 1);

    await openMore(page);
    const switchButton = button(page, 'tajweed-page4');
    expect(fontAttempts).toBe(0);
    await switchButton.tap();
    await expect(page.getByText(errorText, { exact: true })).toBeVisible();
    await expect(lines(page).first()).toHaveCSS('font-family', 'p4-v2');
    await openMore(page);
    await switchButton.tap();
    await expect(lines(page).first()).toHaveCSS('font-family', 'p4-tajweed-v4');
    expect(fontAttempts).toBe(2);
    await expect(lines(page)).toHaveCount(15);
    await expect(word(page)).toHaveAttribute('data-test-original-word', 'true');
    expect(await verseWords.allTextContents()).toEqual(originalText);
    await holdWord(page, 2);

    await openMore(page);
    await expect(switchButton).toHaveAttribute('aria-pressed', 'true');
    await switchButton.tap();
    await expect(lines(page).first()).toHaveCSS('font-family', 'p4-v2');
    await expect(word(page)).toHaveAttribute('data-test-original-word', 'true');
    await openMore(page);
    await expect(switchButton).toHaveAttribute('aria-pressed', 'false');
    await switchButton.tap();
    await expect(lines(page).first()).toHaveCSS('font-family', 'p4-tajweed-v4');
    expect(fontAttempts).toBe(2);

    await page.locator('main .swiper').evaluate(element => {
        (element as HTMLElement & { swiper: { slideTo(index: number, speed: number): void } }).swiper.slideTo(4, 0);
    });
    await expect(lines(page).first()).toHaveCSS('font-family', 'p5-v2');
    await openMore(page);
    await expect(switchButton).toHaveCount(0);
});
