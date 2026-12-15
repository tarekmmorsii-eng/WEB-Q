import { expect, test, type Page } from '@playwright/test';

async function openMushaf(page: Page, language = 'ar', theme = 'classic-mushaf', initialPage = 4) {
    await page.addInitScript(({ options, initialPage }) => {
        if (sessionStorage.getItem('shelf-seeded')) return;
        sessionStorage.setItem('shelf-seeded', 'true');
        localStorage.setItem('hasSeenTour', 'true');
        localStorage.setItem('quran_language_selected', 'true');
        localStorage.setItem('quran_last_page', String(initialPage));
        localStorage.setItem('quran_app_settings', JSON.stringify(options));
        localStorage.setItem('mushaf_measurement_choice_v1', JSON.stringify({ version: 1, age: 'unknown', allowed: false }));
    }, { initialPage, options: { language, theme, bottomBar: { showSearch: false, showMemorization: false, showNotifications: false } } });
    await page.route(/^https?:\/\//, route => ['127.0.0.1', 'localhost'].includes(new URL(route.request().url()).hostname)
        ? route.continue() : route.abort());
    await page.goto('/');
    await expect(page.locator('[data-web-shelf] .swiper-slide-active [data-word-surah]').first()).toBeVisible();
}

const category = (page: Page, id: string) => page.locator(`[data-shelf-category="${id}"]`);
const panel = (page: Page) => page.locator('[data-shelf-panel]');
const action = (page: Page, id: string) => panel(page).locator(`[data-shelf-action="${id}"]`);

test('the original Mushaf keeps an even line pitch, anchors bookmarks to verse numbers and scrolls to the last verse', async ({ page }) => {
    await page.setViewportSize({ width: 1536, height: 696 });
    await openMushaf(page, 'ar', 'classic-mushaf', 3);
    const slide = page.locator('main .swiper-slide-active');
    const ayahLines = slide.locator('.qpc-v2-line[data-line-type="ayah"]');
    await expect(ayahLines).toHaveCount(15);

    const type = await ayahLines.evaluateAll(lines => {
        const firstGlyph = lines[0].querySelector('[data-word-ayah] > span')!;
        const wordGaps = lines.flatMap(line => {
            const words = Array.from(line.querySelectorAll(':scope > [data-word-ayah]'), word => word.getBoundingClientRect());
            return words.slice(1).map((word, index) => words[index].left - word.right);
        });
        const lineTops = lines.map(line => line.getBoundingClientRect().top);
        const linePitches = lineTops.slice(1).map((top, index) => top - lineTops[index]);
        return {
            fontSize: parseFloat(getComputedStyle(firstGlyph).fontSize),
            largestWordGap: Math.max(...wordGaps),
            smallestPitch: Math.min(...linePitches),
            largestPitch: Math.max(...linePitches)
        };
    });
    expect(type.fontSize).toBeGreaterThanOrEqual(27);
    expect(type.largestWordGap).toBeLessThanOrEqual(16);
    expect(type.smallestPitch).toBeGreaterThanOrEqual(type.fontSize * 2 + 4);
    expect(type.largestPitch - type.smallestPitch).toBeLessThan(1);

    const verse = slide.locator('[data-open-ayah-options="2:9"]');
    await verse.click();
    const options = page.locator('[data-ayah-options]');
    await options.locator('[data-ayah-bookmark]').click();
    await expect(options).toHaveCount(0);
    const marker = verse.locator('.ayah-separator-container [data-ayah-bookmark-marker] path');
    await expect(marker).toBeVisible();
    const ribbon = (await marker.boundingBox())!;
    const border = (await verse.locator('.ayah-border-group').boundingBox())!;
    expect(Math.abs(ribbon.x + ribbon.width / 2 - (border.x + border.width / 2))).toBeLessThan(2);
    expect(ribbon.y + ribbon.height).toBeGreaterThan(border.y);
    expect(ribbon.y + ribbon.height).toBeLessThan(border.y + border.height * .35);

    const horizontalScroll = await slide.evaluate(element => {
        const carousel = element.closest<HTMLElement>('.swiper')!;
        carousel.scrollLeft -= carousel.clientWidth / 3;
        return carousel.scrollLeft;
    });
    expect(horizontalScroll).toBe(0);

    const lastLine = ayahLines.last();
    await expect(lastLine).not.toBeInViewport();
    const frame = (await slide.boundingBox())!;
    await page.locator('img[src^="/logo_splash"]').waitFor({ state: 'detached' });
    await page.mouse.move(frame.x + frame.width / 2, frame.y + frame.height / 2);
    await expect(async () => {
        await page.mouse.wheel(0, 1000);
        await expect(lastLine).toBeInViewport({ ratio: .98, timeout: 1000 });
    }).toPass({ timeout: 6000 });
    await expect(page.locator('#next-page-btn')).toBeInViewport();
});

test('the desktop shelf keeps reading tools alongside the same page and opens real review and backup tools', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await openMushaf(page);
    const main = page.locator('main.shelf-reading-main');
    const firstWord = main.locator('.swiper-slide-active [data-word-surah]').first();
    const startAyah = await firstWord.getAttribute('data-word-ayah');
    await expect(category(page, 'reading')).toHaveAttribute('aria-expanded', 'true');
    await expect(action(page, 'tajweed')).toBeVisible();
    await expect(action(page, 'tafsir')).toBeVisible();
    const activePage = main.locator('.swiper-slide-active');
    await activePage.evaluate(slide => { slide.scrollTop = slide.scrollHeight; });
    await expect(activePage.locator('.qpc-v2-line').last()).toBeInViewport({ ratio: .98 });
    await activePage.evaluate(slide => { slide.scrollTop = 0; });

    // Browser keyboard activation must still work while the Mushaf listens for Space to reveal words.
    const review = category(page, 'review');
    await review.focus();
    await page.keyboard.press('Space');
    await expect(review).toHaveAttribute('aria-expanded', 'true');
    await expect(panel(page)).toHaveAttribute('data-shelf-panel', 'review');
    const shelfBox = (await panel(page).boundingBox())!;
    const readingBox = (await main.boundingBox())!;
    expect(shelfBox.x).toBeGreaterThanOrEqual(readingBox.x + readingBox.width - 1);
    await expect(firstWord).toHaveAttribute('data-word-ayah', startAyah!);

    const quiz = action(page, 'quiz');
    await quiz.click();
    const practice = page.locator('[data-web-mutashabihat-quiz]');
    await expect(practice.locator('[data-practice-tab="similarities"]')).toHaveAttribute('aria-selected', 'true');
    await page.keyboard.press('Escape');
    await expect(quiz).toBeFocused();
    await action(page, 'hide-practice').click();
    await expect(practice.locator('[data-practice-tab="hide"]')).toHaveAttribute('aria-selected', 'true');
    await practice.locator('#tour-btn-HIDE_RANDOM_WORDS').click();
    await practice.locator('[data-practice-option="0"]').click();
    await expect(practice).toHaveCount(0);
    await expect(main.locator('.swiper-slide-active [data-reveal-key]').first()).toBeAttached();
    await action(page, 'show-all').click();

    await category(page, 'library').click();
    await action(page, 'backup').click();
    const settings = page.locator('[data-settings-dialog]');
    const backup = settings.locator('[data-personal-backup]');
    await expect(backup).toHaveAttribute('open', '');
    await expect(backup.getByRole('checkbox', { name: 'تلاواتي المسجّلة' })).toBeVisible();
    await settings.locator('.settings-close').click();

    await expect(category(page, 'library')).toBeVisible();
    await expect(main.locator('.swiper-slide-active [data-word-surah]').first()).toHaveAttribute('data-word-ayah', startAyah!);
    await action(page, 'bookmarks').focus();
    await page.keyboard.press('Escape');
    await expect(category(page, 'library')).toBeFocused();
    await expect(category(page, 'library')).toHaveAttribute('aria-expanded', 'false');
    await expect(firstWord).toHaveAttribute('data-word-ayah', startAyah!);
});

test('on a narrow screen all five sections stay readable and the real audio player fits below the page', async ({ browser, baseURL }) => {
    const context = await browser.newContext({ baseURL, viewport: { width: 360, height: 780 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
    try {
        const page = await context.newPage();
        await openMushaf(page);
        const audio = category(page, 'audio');
        await expect(audio).toHaveAttribute('aria-expanded', 'false');
        for (const id of ['reading', 'review', 'audio', 'library', 'settings']) await expect(category(page, id)).toBeInViewport();
        const readingFrame = page.locator('main.shelf-reading-main');
        const closedHeight = (await readingFrame.boundingBox())!.height;
        await audio.tap();
        await expect(panel(page)).toHaveAttribute('data-shelf-panel', 'audio');
        const navBox = (await page.locator('#navigation-bar').boundingBox())!;
        const panelBox = (await panel(page).boundingBox())!;
        expect(panelBox.y).toBeGreaterThanOrEqual(navBox.y + navBox.height - 1);
        expect((await readingFrame.boundingBox())!.height).toBe(closedHeight);
        await action(page, 'audio-player').tap();
        const player = page.locator('[data-shelf-embedded-player]');
        await expect(player).toBeVisible();
        await expect(player.locator('select')).toBeVisible();
        const main = (await page.locator('main.shelf-reading-main').boundingBox())!;
        const playerBox = (await player.boundingBox())!;
        const footerBox = (await page.locator('[data-shelf-page-navigation]').boundingBox())!;
        expect(main.height).toBeGreaterThan(180);
        expect(playerBox.y).toBeGreaterThan(main.y + main.height - 1);
        expect(playerBox.y + playerBox.height).toBeLessThanOrEqual(footerBox.y + 1);
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
        await player.getByRole('button', { name: 'إغلاق', exact: true }).tap();
        await expect(audio).toHaveAttribute('aria-expanded', 'false');
        await audio.tap();
        await action(page, 'recordings-library').tap();
        await expect(page.locator('[data-personal-recitations]')).toBeVisible();
    } finally {
        await context.close();
    }
});

test('the left-to-right shelf follows the current verse and uses the existing dark theme', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await openMushaf(page, 'en', 'calm-night');
    const workspace = page.locator('.shelf-workspace');
    await expect(workspace).toHaveAttribute('dir', 'ltr');
    await expect(page.locator('[data-web-shelf]')).toHaveAttribute('data-web-shelf-theme', 'calm-night');
    await expect(category(page, 'reading')).toHaveText('Reading');
    const shelfBox = (await panel(page).boundingBox())!;
    const main = page.locator('main.shelf-reading-main');
    const mainBox = (await main.boundingBox())!;
    expect(shelfBox.x + shelfBox.width).toBeLessThanOrEqual(mainBox.x + 1);

    const verse = main.locator('.swiper-slide-active [data-open-ayah-options="2:18"]');
    await verse.click();
    const options = page.locator('[data-ayah-options]');
    await expect(options).toBeVisible();
    await options.locator('[data-ayah-dialog-button="close"]').click();
    await expect(page.locator('.shelf-context [data-shelf-context-ayah]')).toHaveAttribute('data-shelf-context-ayah', '18');
    await page.locator('#next-page-btn').click();
    await expect(page.locator('.shelf-location')).toContainText('Page 5');
    await expect(page.locator('.shelf-context [data-shelf-context-ayah]')).not.toHaveAttribute('data-shelf-context-ayah', '18');
    await expect(category(page, 'reading')).toBeVisible();
});
