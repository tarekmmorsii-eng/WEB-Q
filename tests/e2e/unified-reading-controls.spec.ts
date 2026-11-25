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
const androidNavigationInset = 48;

const toolbar = (page: Page) => page.locator(toolbarSelector);
const action = (page: Page, name: string) => toolbar(page).locator(`[data-reading-action="${name}"]`);
const hiddenWords = (page: Page, selector = originalPageSelector) => page.locator(`${selector} [data-reveal-key]`);
const mainActions = ['index', 'practice', 'audio', 'more'];
const dockContent = (page: Page) => toolbar(page).locator('.unified-reading-controls-content');

async function expectMainActions(page: Page) {
    await expect.poll(() => toolbar(page).locator('[data-reading-action]').evaluateAll(buttons =>
        buttons.map(button => button.getAttribute('data-reading-action'))), { timeout: 15000 }).toEqual(mainActions);
}

async function expectAndroidDock(page: Page) {
    const viewport = page.viewportSize()!;
    const bar = toolbar(page);
    const dock = await bar.evaluate(element => {
        const style = getComputedStyle(element);
        const viewport = document.querySelector('[data-mushaf-viewport]')!;
        const { x, width, bottom } = element.getBoundingClientRect();
        return {
            x, width, bottom, bottomOffset: style.bottom,
            matchesNavigation: style.backgroundColor === getComputedStyle(viewport, '::after').backgroundColor,
            radii: [style.borderTopLeftRadius, style.borderTopRightRadius, style.borderBottomLeftRadius, style.borderBottomRightRadius],
            contentBottom: element.querySelector('.unified-reading-controls-content')!.getBoundingClientRect().bottom,
        };
    });
    expect(dock.bottomOffset).toBe('0px');
    expect(dock.x).toBeCloseTo(0, 0);
    expect(dock.width).toBeCloseTo(viewport.width, 0);
    expect(dock.bottom).toBeCloseTo(viewport.height, 0);
    expect(dock.matchesNavigation).toBe(true);
    expect(dock.radii).toEqual(['22px', '22px', '0px', '0px']);
    expect(dock.contentBottom).toBeLessThanOrEqual(viewport.height - androidNavigationInset);
}

async function expectAndroidMainDock(page: Page) {
    await expectAndroidDock(page);
    const buttons = await toolbar(page).locator('[data-reading-action]').evaluateAll(elements => elements.map(button => {
        const bounds = button.getBoundingClientRect();
        const icon = button.querySelector('svg')!.getBoundingClientRect();
        return { center: bounds.x + bounds.width / 2, iconCenter: icon.x + icon.width / 2, bottom: bounds.bottom };
    }));
    const viewport = page.viewportSize()!;
    const centers = buttons.map(({ center }) => center).sort((previous, next) => previous - next);
    for (const [index, center] of centers.entries()) {
        if (index > 1) expect(center - centers[index - 1]).toBeCloseTo(centers[1] - centers[0], 0);
    }
    expect(centers[0] + centers.at(-1)!).toBeCloseTo(viewport.width, 0);
    for (const { center, iconCenter, bottom } of buttons) {
        expect(iconCenter).toBeCloseTo(center, 0);
        expect(bottom).toBeLessThanOrEqual(viewport.height - androidNavigationInset);
    }
}

async function simulateAndroidNavigation(page: Page) {
    await page.evaluate(inset => {
        document.documentElement.dataset.androidSystemBars = 'true';
        document.documentElement.style.setProperty('--android-navigation-bar-height', `${inset}px`);
    }, androidNavigationInset);
}

async function panelCloseStyle(page: Page) {
    const close = toolbar(page).locator('#reading-controls-back');
    await expect(close).toHaveAccessibleName('إغلاق');
    await expect(close.locator('svg.lucide-x')).toBeVisible();
    await expect(close).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
    await expect(close).toHaveCSS('border-top-width', '0px');
    return close.evaluate(button => {
        const { width, height, borderRadius, color } = getComputedStyle(button);
        const icon = button.querySelector('svg')!.getBoundingClientRect();
        return { width, height, borderRadius, color, iconWidth: icon.width, iconHeight: icon.height };
    });
}

async function mockAndroidNavigation(page: Page) {
    await page.addInitScript(inset => {
        const native = window as Window & { androidBridge?: object; Capacitor?: object };
        native.androidBridge = {};
        native.Capacitor = {
            PluginHeaders: [
                { name: 'MushafSystemBars', methods: [{ name: 'setVisible', rtype: 'promise' }] },
                { name: 'MetaMeasurement', methods: [{ name: 'applyChoice', rtype: 'promise' }] },
            ],
            async nativePromise(plugin: string, method: string, options: { visible: boolean }) {
                if (plugin === 'MushafSystemBars' && method === 'setVisible') {
                    document.documentElement.dataset.testNativeBarsVisible = String(options.visible);
                    return { top: 24, bottom: inset };
                }
                if (plugin === 'MetaMeasurement' && method === 'applyChoice') return { available: false, enabled: false };
            },
        };
    }, androidNavigationInset);
}

async function expectAndroidNavigation(page: Page, visible: boolean) {
    await page.clock.runFor(32);
    const root = page.locator('html');
    await expect(root).toHaveAttribute('data-android-system-bars', String(visible));
    await expect(root).toHaveAttribute('data-test-native-bars-visible', String(visible));
}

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
    await expect.poll(() => toolbar(page).evaluate(bar => {
        if (bar.getAttribute('data-controls-visible') === 'true') return true;
        document.querySelector('main')?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
        return false;
    }), { timeout: 15000 }).toBe(true);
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
    await expect(page.getByText('نسخة تجريبية', { exact: true })).toHaveCount(0, { timeout: 15000 });
    await page.evaluate(() => document.fonts.ready);
    await showControls(page);
}

async function selectHideMode(page: Page, mode: string, option: number) {
    await showControls(page);
    await action(page, 'practice').or(action(page, 'change-practice')).tap();
    await expect(toolbar(page).locator('[data-reading-practice-panel]')).toBeVisible();
    await toolbar(page).locator(`#tour-btn-${mode}`).tap();
    await toolbar(page).locator(`#tour-dropdown-${mode} [data-practice-option]`).nth(option).tap();
}

async function openMore(page: Page) {
    await showControls(page);
    await action(page, 'more').dispatchEvent('click');
    await expect(toolbar(page)).toHaveAttribute('data-reading-panel', 'more');
}

async function readingGeometry(page: Page, pageSelector = originalPageSelector) {
    return page.locator(pageSelector).evaluate((mushaf, selector) => {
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
            await expect(action(page, 'change-practice')).toBeVisible();
            await expect(action(page, 'reading-tools')).toBeVisible();
            if (mode === 'HIDE_ALL_AYAHS') {
                await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('quran_app_settings') || '{}').prayerMode)).toBe(true);
                await showControls(page);
                await tapPageMargin(page, 80);
                await expect(toolbar(page)).toHaveAttribute('data-controls-visible', 'false');
            }
            await showControls(page);
            await expect(action(page, 'show-all')).toBeVisible();
            await action(page, 'show-all').tap();
            await expect(hiddenWords(page)).toHaveCount(0);
            await expectMainActions(page);
        });
    }

    await selectHideMode(page, 'HIDE_RANDOM_WORDS', 2);
    await expect(hiddenWords(page)).toHaveCount(0);
    await showControls(page);
    await expect(action(page, 'show-all')).toBeVisible();
    await action(page, 'show-all').tap();
    await expectMainActions(page);
});

test('tapping the text or margin toggles the single overlay without shifting the original page', async ({ page, baseURL }) => {
    test.setTimeout(90000);
    await openReader(page, baseURL);
    await expect(page.locator('#mushaf-controls-header')).toHaveCount(0);
    await expect(toolbar(page)).toHaveCSS('position', 'fixed');
    await expectMainActions(page);
    await expect(action(page, 'audio').locator('svg.lucide-play')).toHaveCount(1);
    await simulateAndroidNavigation(page);
    await toolbar(page).dispatchEvent('touchstart');
    await showControls(page);
    await expectAndroidMainDock(page);
    const initial = await readingGeometry(page);

    const ordinaryWord = page.locator(originalPageSelector).locator(`${wordSelector}:not(:has(.ayah-number-wrapper))`).first();
    await ordinaryWord.tap();
    await expect(toolbar(page)).toHaveAttribute('data-controls-visible', 'false');
    expect(await readingGeometry(page)).toEqual(initial);

    await tapPageMargin(page);
    await expect(toolbar(page)).toHaveAttribute('data-controls-visible', 'true');
    expect(await readingGeometry(page)).toEqual(initial);
    await expect.poll(() => page.evaluate(() => localStorage.getItem('quran_last_page'))).toBe('4');

    await action(page, 'practice').tap();
    await expectAndroidDock(page);
    const practiceClose = await panelCloseStyle(page);
    await toolbar(page).locator('#tour-btn-TOGGLE_FIRST_WORD').tap();
    const firstOption = toolbar(page).locator('#tour-dropdown-TOGGLE_FIRST_WORD [data-practice-option]').first();
    await expect(firstOption).toBeVisible();
    await expectAndroidDock(page);
    await firstOption.tap();
    await expect(hiddenWords(page).first()).toBeAttached();
    await expect(toolbar(page)).toHaveAttribute('data-reading-panel', 'active');
    await expectAndroidDock(page);
    expect(await readingGeometry(page)).toEqual(initial);
    await showControls(page);
    await action(page, 'show-all').tap();
    await expect(hiddenWords(page)).toHaveCount(0);
    await expectMainActions(page);

    await openMore(page);
    await expectAndroidDock(page);
    expect(await panelCloseStyle(page)).toEqual(practiceClose);
    await expect(action(page, 'settings')).toBeVisible();
    await expect(action(page, 'theme')).toBeVisible();
    await expect(action(page, 'zoom')).toBeVisible();
    await toolbar(page).locator('#reading-controls-back').tap();
    await expectMainActions(page);
    expect(await readingGeometry(page)).toEqual(initial);

    await openMore(page);
    await action(page, 'zoom').tap();
    await expect(toolbar(page)).toHaveAttribute('data-reading-panel', 'zoom');
    await expectAndroidDock(page);
    expect(await panelCloseStyle(page)).toEqual(practiceClose);
    await action(page, 'original').tap();
    await expectMainActions(page);
    await expect.poll(() => readingGeometry(page)).toEqual(initial);
});

test('long Android menus scroll to their last action above the navigation inset', async ({ page, baseURL }) => {
    test.setTimeout(60000);
    await page.setViewportSize({ width: 390, height: 430 });
    await openReader(page, baseURL);
    await simulateAndroidNavigation(page);
    await openMore(page);
    await expectAndroidDock(page);

    const scroller = dockContent(page);
    await expect(scroller).toHaveCSS('overflow-y', 'auto');
    expect(await scroller.evaluate(element => element.scrollHeight)).toBeGreaterThan(
        await scroller.evaluate(element => element.clientHeight));
    const last = toolbar(page).locator('.unified-reading-more button:enabled').last();
    await last.scrollIntoViewIfNeeded();
    expect(await scroller.evaluate(element => element.scrollTop)).toBeGreaterThan(0);
    const bounds = (await last.boundingBox())!;
    expect(bounds.y + bounds.height).toBeLessThanOrEqual(page.viewportSize()!.height - androidNavigationInset);
    expect(await last.evaluate(button => {
        const { x, y, width, height } = button.getBoundingClientRect();
        return document.elementFromPoint(x + width / 2, y + height / 2)?.closest('button') === button;
    })).toBe(true);
});

test('More opens Settings from either button and closes after toggling prayer mode', async ({ page, baseURL }) => {
    test.setTimeout(60000);
    await openReader(page, baseURL);
    const settings = page.locator('[data-settings-dialog]');
    for (const settingsAction of ['settings-shortcut', 'settings']) {
        await openMore(page);
        await expect(toolbar(page).locator('.unified-reading-panel-heading').getByRole('button', { name: 'الإعدادات' })).toBeVisible();
        await expect(toolbar(page).locator('.unified-reading-more').getByRole('button', { name: 'الإعدادات' })).toBeVisible();
        await action(page, settingsAction).tap();
        await expect(toolbar(page)).not.toHaveAttribute('data-reading-panel', 'more');
        await expect(settings).toBeVisible();
        await expect(settings.locator('[data-settings-actions]')).toBeHidden();
        await settings.getByRole('button', { name: 'إغلاق', exact: true }).tap();
        await expect(settings).toHaveCount(0);
        await showControls(page);
        await expectMainActions(page);
    }

    for (const enabled of [true, false]) {
        await openMore(page);
        await action(page, 'prayer').tap();
        await expect(toolbar(page)).not.toHaveAttribute('data-reading-panel', 'more');
        await expect.poll(() => page.evaluate(() =>
            JSON.parse(localStorage.getItem('quran_app_settings') || '{}').prayerMode)).toBe(enabled);
        await showControls(page);
        await expectMainActions(page);
    }
});

test('page bookmarks close More and mark the page number without shifting reading geometry', async ({ page, baseURL }) => {
    test.setTimeout(60000);
    await openReader(page, baseURL);
    const markerSelector = 'svg[data-page-bookmark="4"]';
    const pageNumber = (pageSelector: string) => page.locator(`${pageSelector} .page-header`).getByText('٤', { exact: true });
    const savedPages = () => page.evaluate(() => JSON.parse(localStorage.getItem('quran_page_bookmarks') || '[]')
        .map(({ page }: { page: number }) => page));

    const originalNumber = await pageNumber(originalPageSelector).boundingBox();
    const original = await readingGeometry(page);
    await expect(page.locator(originalPageSelector).locator(markerSelector)).toHaveCount(0);
    await openMore(page);
    await action(page, 'bookmark').tap();
    await expect(toolbar(page)).not.toHaveAttribute('data-reading-panel', 'more');
    await expect.poll(savedPages).toEqual([4]);

    const marker = pageNumber(originalPageSelector).locator(markerSelector);
    await expect(marker).toBeVisible();
    const mark = (await marker.boundingBox())!;
    const cell = (await pageNumber(originalPageSelector).locator('..').boundingBox())!;
    await expect(pageNumber(originalPageSelector).locator('..')).toHaveCSS('overflow-y', 'visible');
    expect(mark.width).toBeCloseTo(13, 0);
    expect(mark.height).toBeCloseTo(22, 0);
    expect(mark.x - (originalNumber!.x + originalNumber!.width)).toBeCloseTo(7, 0);
    expect(mark.x + mark.width).toBeLessThanOrEqual(cell.x + cell.width);
    const placement = await marker.evaluate((icon, words) => {
        const header = icon.closest('.page-header')!;
        const shape = icon.querySelector('path')!.getBoundingClientRect();
        const rule = header.getBoundingClientRect().bottom;
        const overlapsWord = Array.from(header.parentElement!.querySelectorAll(words)).some(word => {
            const bounds = word.getBoundingClientRect();
            return shape.left < bounds.right && bounds.left < shape.right &&
                shape.top < bounds.bottom && bounds.top < shape.bottom;
        });
        return { crossesRule: shape.top < rule, belowRule: shape.bottom - rule, overlapsWord };
    }, wordSelector);
    expect(placement.crossesRule).toBe(true);
    expect(placement.belowRule).toBeGreaterThan(0);
    expect(placement.belowRule).toBeLessThan(9);
    expect(placement.overlapsWord).toBe(false);
    const [red, green, blue] = await marker.evaluate(icon =>
        getComputedStyle(icon).fill.match(/\d+/g)!.map(Number));
    expect(red).toBeGreaterThan(Math.max(green, blue) * 2);
    expect(await pageNumber(originalPageSelector).boundingBox()).toEqual(originalNumber);
    expect(await readingGeometry(page)).toEqual(original);
    await showControls(page);
    await expectMainActions(page);

    await openMore(page);
    await action(page, 'zoom').tap();
    await expect(toolbar(page)).toHaveAttribute('data-reading-panel', 'zoom');
    const enlargedPage = '.reading-page-qpc';
    await expect(pageNumber(enlargedPage).locator(markerSelector)).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    const enlargedNumber = await pageNumber(enlargedPage).boundingBox();
    const enlarged = await readingGeometry(page, enlargedPage);
    await toolbar(page).locator('#reading-controls-back').tap();

    await openMore(page);
    await action(page, 'bookmark').tap();
    await expect(toolbar(page)).not.toHaveAttribute('data-reading-panel', 'more');
    await expect(page.locator(enlargedPage).locator(markerSelector)).toHaveCount(0);
    await expect.poll(savedPages).toEqual([]);
    expect(await pageNumber(enlargedPage).boundingBox()).toEqual(enlargedNumber);
    expect(await readingGeometry(page, enlargedPage)).toEqual(enlarged);

    await openMore(page);
    await action(page, 'zoom').tap();
    await action(page, 'original').tap();
    await expect(page.locator(originalPageSelector).locator(markerSelector)).toHaveCount(0);
    expect(await pageNumber(originalPageSelector).boundingBox()).toEqual(originalNumber);
    expect(await readingGeometry(page)).toEqual(original);
});

test('main and playing recitation share the Android navigation timer while audio setup stays open', async ({ page, baseURL }) => {
    test.setTimeout(90000);
    await mockAndroidNavigation(page);
    await openReader(page, baseURL);

    // Let startup finish using real timers before testing the subsequent interactions.
    await expect(toolbar(page)).toHaveAttribute('data-controls-visible', 'false', { timeout: 10000 });
    await page.clock.install();
    await page.clock.pauseAt(Date.now() + 1500);
    const main = page.locator('main');
    await showControls(page);
    await expectAndroidNavigation(page, true);
    await expectAndroidMainDock(page);
    await page.clock.runFor(3750);
    await expect(toolbar(page)).toBeVisible();
    await page.clock.runFor(260);
    await expect(toolbar(page)).toBeHidden();
    await expectAndroidNavigation(page, false);

    await showControls(page);
    await action(page, 'audio').dispatchEvent('click');
    const player = page.locator(playerSelector);
    await expect(player).toHaveAttribute('data-audio-visible', 'true');
    await expectAndroidNavigation(page, true);
    await page.clock.runFor(7000);
    await expect(player).toBeVisible();
    await expectAndroidNavigation(page, true);

    await main.dispatchEvent('click');
    await expect(player).toBeHidden();
    await expectAndroidNavigation(page, false);
    await main.dispatchEvent('click');
    await expect(player).toBeVisible();
    await expectAndroidNavigation(page, true);
    await page.clock.runFor(7000);
    await expect(player).toBeVisible();

    // A cold audio request can outlast the toolbar. Its response must not drive the UI timeout.
    await page.route('https://everyayah.com/data/**', () => {});
    const pendingAudio = page.waitForRequest('https://everyayah.com/data/**');
    await player.locator('button:has([data-audio-play-disc])').dispatchEvent('click');
    await pendingAudio;
    await page.clock.runFor(3800);
    await expect(player).toBeVisible();
    await expectAndroidNavigation(page, true);
    await page.clock.runFor(220);
    await expect(player).toBeHidden();
    await expectAndroidNavigation(page, false);
});

test('changing zoom reveals its current size and reducing below 100% restores the original page', async ({ page, baseURL }) => {
    test.setTimeout(90000);
    await openReader(page, baseURL);
    await expect(toolbar(page)).toHaveAttribute('data-controls-visible', 'false', { timeout: 10000 });
    const initial = await readingGeometry(page);
    await page.clock.install();
    await page.clock.pauseAt(Date.now() + 1500);

    const enlarged = page.locator('[data-enlarged-reading]');
    const session = await page.context().newCDPSession(page);
    const touchPoints = (gap: number) => [{ x: 180 - gap / 2, y: 400, id: 1 }, { x: 180 + gap / 2, y: 400, id: 2 }];
    const pinch = async (gap: number, beforeRelease?: () => Promise<void>) => {
        await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: touchPoints(100) });
        await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: touchPoints(gap) });
        if (beforeRelease) await beforeRelease();
        await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        await page.clock.runFor(32);
    };
    const expectZoom = async (percent: number) => {
        await expect(toolbar(page)).toHaveAttribute('data-reading-panel', 'zoom');
        await expect(toolbar(page).getByText(`حجم الخط · ${percent}%`, { exact: true })).toBeVisible();
    };

    await pinch(130);
    await expect(enlarged).toBeVisible();
    await expectZoom(131);
    await page.clock.runFor(3800);
    await expectZoom(131);
    await page.clock.runFor(240);
    await expect(toolbar(page)).toHaveAttribute('data-controls-visible', 'false');

    await pinch(110);
    await expectZoom(144);
    await pinch(70);
    await expectZoom(100);
    await expect(enlarged).toBeVisible();
    await pinch(80, async () => { await expect(enlarged).toBeVisible(); });
    await expect(enlarged).toHaveCount(0);
    await expectMainActions(page);
    await page.clock.runFor(800);
    expect(await readingGeometry(page)).toEqual(initial);
    expect(await page.evaluate(() => window.visualViewport?.scale)).toBe(1);

    await openMore(page);
    await action(page, 'zoom').dispatchEvent('click');
    await expectZoom(100);
    await page.clock.runFor(3500);
    await action(page, 'zoom-in').dispatchEvent('click');
    await expectZoom(106);
    await page.clock.runFor(650);
    await expectZoom(106);
    await pinch(97);
    await expectZoom(103);
    await action(page, 'zoom-out').dispatchEvent('click');
    await expectZoom(100);
    await action(page, 'zoom-out').dispatchEvent('click');
    await expect(enlarged).toHaveCount(0);
    await expectMainActions(page);
    await session.detach();
});

test('audio replaces the toolbar and clears hiding while keeping the enlarged view', async ({ page, baseURL }) => {
    test.setTimeout(60000);
    await openReader(page, baseURL);
    await openMore(page);
    await action(page, 'zoom').dispatchEvent('click');
    await action(page, 'zoom-in').dispatchEvent('click');
    await expect.poll(() => page.evaluate(() => localStorage.getItem('quran_reading_font_size'))).toBe('34');
    const enlargedPage = '.reading-page-qpc';
    await expect(page.locator(enlargedPage).locator(wordSelector).first()).toBeVisible();
    if (await toolbar(page).getAttribute('data-reading-panel') === 'zoom') {
        await toolbar(page).locator('#reading-controls-back').dispatchEvent('click');
    }

    await selectHideMode(page, 'TOGGLE_FIRST_WORD', 0);
    await expect(hiddenWords(page, enlargedPage).first()).toBeAttached();
    await expect(action(page, 'show-all')).toBeVisible();
    await action(page, 'change-practice').tap();
    await expect(toolbar(page).locator('[data-reading-practice-panel]')).toBeVisible();
    await toolbar(page).locator('#reading-controls-back').tap();
    await expect(action(page, 'show-all')).toBeVisible();
    await action(page, 'reading-tools').tap();
    await expectMainActions(page);
    await expect(hiddenWords(page, enlargedPage).first()).toBeAttached();
    await page.evaluate(() => {
        document.documentElement.dataset.androidSystemBars = 'true';
        document.documentElement.style.setProperty('--android-navigation-bar-height', '48px');
    });
    await action(page, 'audio').tap();
    const player = page.locator(playerSelector);
    await expect(player).toBeVisible();
    await expect(player).toHaveAttribute('data-audio-visible', 'true');
    await expect(player).toHaveCSS('bottom', '0px');
    const dock = (await player.boundingBox())!;
    expect(dock.width).toBeCloseTo(page.viewportSize()!.width, 0);
    expect(dock.y + dock.height).toBeCloseTo(page.viewportSize()!.height, 0);
    await expect(hiddenWords(page, enlargedPage)).toHaveCount(0);
    await expect(toolbar(page)).toHaveCount(0);
    await expect(player.locator('[data-reading-action]')).toHaveCount(0);
    await expect(page.locator(enlargedPage)).toBeVisible();

    await page.locator('main').dispatchEvent('click');
    await expect(player).toHaveAttribute('data-audio-visible', 'false');
    await expect(player).toBeHidden();
    await page.locator('main').dispatchEvent('click');
    await expect(player).toHaveAttribute('data-audio-visible', 'true');
    await expect(player).toBeVisible();

    await player.getByRole('button', { name: 'إغلاق', exact: true }).tap();
    await expect(player).toHaveCount(0);
    await showControls(page);
    await expectMainActions(page);
    await expect.poll(() => page.evaluate(() => localStorage.getItem('quran_reading_font_size'))).toBe('34');
});
