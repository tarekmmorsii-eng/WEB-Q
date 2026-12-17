import { devices, expect, test, type Locator, type Page } from '@playwright/test';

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

async function expectInDock(page: Page, surface: Locator) {
    const reader = page.locator('main.shelf-reading-main');
    const dock = page.locator('.shelf-dock');
    const rtl = await page.locator('.shelf-workspace').getAttribute('dir') === 'rtl';
    await expect(surface).toBeVisible();
    await expect.poll(async () => {
        const [box, dockBox, readerBox] = await Promise.all([surface.boundingBox(), dock.boundingBox(), reader.boundingBox()]);
        return Boolean(box && dockBox && readerBox &&
            box.x >= dockBox.x - 1 && box.x + box.width <= dockBox.x + dockBox.width + 1 &&
            box.y >= dockBox.y - 1 && box.y + box.height <= dockBox.y + dockBox.height + 1 &&
            (rtl ? box.x + box.width < readerBox.x : box.x > readerBox.x + readerBox.width));
    }).toBe(true);
}

async function expectDesktopShelfOrder(page: Page, direction: 'rtl' | 'ltr') {
    await expect(page.locator('.shelf-workspace')).toHaveAttribute('dir', direction);
    await expect.poll(async () => {
        const [tools, reader, dock] = await Promise.all([
            page.locator('.shelf-sidebar').boundingBox(),
            page.locator('main.shelf-reading-main').boundingBox(),
            page.locator('.shelf-dock').boundingBox(),
        ]);
        if (!tools || !reader || !dock) return false;
        return direction === 'rtl'
            ? dock.x + dock.width < reader.x && reader.x + reader.width < tools.x
            : tools.x + tools.width < reader.x && reader.x + reader.width < dock.x;
    }).toBe(true);
}

test('opens named tools from the shelf without a general Settings or More menu', async ({ page }) => {
    await page.setViewportSize({ width: 1536, height: 696 });
    await page.addInitScript(() => {
        localStorage.setItem('quran_in_app_notifications', JSON.stringify([{
            id: 'shelf-inbox-test', title: 'إشعار للتجربة', message: 'محتوى الإشعار',
            isRead: false, createdAt: Date.now(), type: 'info',
        }]));
    });
    await openMushaf(page);
    const preferences = page.locator('[data-settings-dialog]');
    const expectTool = async (id: string, title: string) => {
        await expect(preferences.locator('#settings-title')).toHaveText(title);
        await expect(preferences.locator('[data-settings-section]')).toHaveCount(1);
        await expect(preferences.locator(`[data-settings-section="${id}"]`)).toBeVisible();
        await expect(preferences.locator('[data-settings-section-button]')).toHaveCount(0);
    };

    await expect(category(page, 'settings')).toHaveText('أدوات الموقع');
    await expect(page.locator('.shelf-header button')).toHaveCount(0);
    const brand = page.locator('.shelf-header .shelf-brand');
    await expect(brand.locator('strong')).toHaveText('مصحف المراجعة');
    const logo = brand.locator('img');
    await expect(logo).toHaveAttribute('src', '/icons/icon-96.webp');
    await expect.poll(() => logo.evaluate(image => (image as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
    await expect(page.locator('[data-open-web-reading-more]')).toHaveCount(0);
    await category(page, 'settings').click();
    await expect(panel(page).getByRole('heading')).toHaveText('أدوات الموقع');
    await expect(action(page, 'settings')).toHaveCount(0);

    await action(page, 'reminders').click();
    await expect(action(page, 'notifications')).toContainText('1');
    await action(page, 'notifications').click();
    const inbox = page.locator('[data-notification-inbox]');
    await expect(inbox.getByText('إشعار للتجربة')).toBeVisible();
    await expect(action(page, 'notifications')).not.toContainText('1');
    await inbox.getByRole('button', { name: 'تفعيل الإشعارات الفورية' }).click();
    await expect(inbox).toHaveCount(0);
    await expectTool('notifications', 'تفعيل الإشعارات الفورية');
    await preferences.locator('[data-push-notifications] button').click();
    await expect(preferences.locator('#settings-push-title')).toBeVisible();
    await preferences.locator('[aria-labelledby="settings-push-title"] button').first().click();

    await action(page, 'help').click();
    await expectTool('help', 'المساعدة والتعليمات');
    await expectInDock(page, preferences.locator('.settings-window'));
    await expect(preferences.getByText('شرح استخدام المصحف (بالصور)', { exact: true })).toHaveCount(0);
    await expect(preferences.getByRole('button', { name: 'جولة افتراضية للشرح' })).toBeVisible();
    await expect(preferences.getByRole('link', { name: 'فيديو شرح المصحف' })).toBeVisible();
    await expect(preferences.getByRole('button', { name: 'إرسال ملاحظة' })).toBeVisible();

    await action(page, 'download').click();
    await expectTool('downloads', 'تثبيت وتحميل المصحف');
    await expect(preferences.locator('[data-settings-section="downloads"] #tour-download-btn')).toBeVisible();
    await expect(preferences.locator('[data-settings-actions]')).toHaveCount(0);
    await action(page, 'about').click();
    await expectTool('about', 'عن التطبيق');
    await expect(preferences.locator('[data-mushaf-sources]')).toBeVisible();
    await action(page, 'appearance').click();
    await expectTool('appearance', 'المظهر واللغة');
    await expect(preferences.getByRole('combobox').first()).toBeVisible();

    await category(page, 'audio').click();
    await action(page, 'sound-settings').click();
    await expectTool('audio', 'إعدادات الصوت');
    await expect(preferences.getByRole('checkbox')).toHaveCount(2);

    await category(page, 'reading').click();
    await action(page, 'reading-settings').click();
    await expectTool('reading', 'القراءة وأدواتها');
    await expect(preferences.locator('[data-settings-reader-shortcuts] summary')).toHaveText('اختصارات');
    await preferences.locator('.settings-close').click();

    await category(page, 'library').click();
    await expect(action(page, 'download')).toHaveCount(0);
    await action(page, 'backup').click();
    await expectTool('backup', 'النسخ الاحتياطي والاستعادة');
    await expect(preferences.locator('[data-personal-backup]')).toBeVisible();
    for (const [id, selector] of [['notes', '[data-notes-library]'], ['words', '[data-words-library]']]) {
        await action(page, id).click();
        const collection = page.locator(selector);
        await expectInDock(page, collection);
        await expect(preferences).toHaveCount(0);
        await collection.locator('.library-close').click();
        await expect(collection).toHaveCount(0);
    }
    await expect(action(page, 'bookmarks')).toHaveText('المرجعيات والسجل');
    await action(page, 'bookmarks').click();
    const index = page.locator('[aria-labelledby="surah-index-title"]');
    await expect(index.getByRole('button', { name: 'المرجعيات والسجل', exact: true })).toBeVisible();
    await expect(index.getByText('مرجعيات الصفحات', { exact: true })).toBeVisible();
    await expect(index.getByText('مرجعيات الآيات', { exact: true })).toBeVisible();
});

test('opening a desktop shelf window briefly highlights the docked panel', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await openMushaf(page);

    const reading = category(page, 'reading');
    if (await reading.getAttribute('aria-expanded') !== 'true') await reading.click();
    const search = page.locator('[data-search-panel]');
    const index = page.locator('[role="dialog"][aria-labelledby="surah-index-title"]');
    await action(page, 'search').click();
    await expectInDock(page, search);
    await expect(search).toHaveCSS('animation-name', 'shelf-dialog-arrival');

    await action(page, 'index').click();
    await expect(search).toHaveCount(0);
    await expectInDock(page, index);
    await expect(index).toHaveCSS('animation-name', 'shelf-dialog-arrival');

    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect(index).toHaveCSS('animation-name', 'none');
    await expect(index).toHaveCSS('outline-style', 'solid');
});

test('desktop feedback keeps the message and screenshot with no phone fields', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 760 });
    await openMushaf(page);
    await page.evaluate(() => localStorage.setItem('mushaf_measurement_choice_v1',
        JSON.stringify({ version: 1, age: 'adult', allowed: false })));

    const endpoint = 'https://script.google.com/macros/s/**';
    await page.route(endpoint, route => route.fulfill({ status: 200, json: { result: 'success' } }));
    await category(page, 'settings').click();
    await action(page, 'help').click();
    await page.locator('[data-settings-section="help"]').getByRole('button', { name: 'إرسال ملاحظة' }).click();

    const feedback = page.getByRole('dialog', { name: 'إرسال ملاحظة', exact: true });
    await expectInDock(page, feedback);
    await expect(feedback.locator('select, datalist, input:not([type="file"])')).toHaveCount(0);
    const message = feedback.getByLabel('تفاصيل الملاحظة');
    const send = feedback.getByRole('button', { name: 'إرسال ملاحظة', exact: true });
    await expect(message).toBeFocused();
    await expect(send).toBeDisabled();
    const attach = feedback.getByRole('button', { name: 'إضافة لقطة شاشة' });
    await expect(attach).toHaveAccessibleDescription('أرفق لقطة شاشة إذا كانت توضح المشكلة.');
    await message.fill('اقتراح لتسهيل مراجعة الصفحة على الكمبيوتر');
    const chooser = page.waitForEvent('filechooser');
    await attach.click();
    await (await chooser).setFiles('public/icons/icon-96.webp');
    await expect(feedback.getByAltText('لقطة شاشة', { exact: true })).toBeVisible();

    const submission = page.waitForRequest(request => request.method() === 'POST' && request.url().startsWith('https://script.google.com/macros/s/'));
    await send.click();
    const payload = JSON.parse((await submission).postData()!);
    expect(payload).toMatchObject({
        type: 'settings_notes',
        message: 'اقتراح لتسهيل مراجعة الصفحة على الكمبيوتر',
        screenshot: { mimeType: 'image/jpeg', base64: expect.any(String) },
    });
    for (const field of ['androidVersion', 'phoneBrand', 'phoneModel']) expect(payload.deviceInfo).not.toHaveProperty(field);
    await expect(feedback.getByText('تم إرسال طلب الملاحظة')).toBeVisible();
});

test('opens the reader from old links to the illustrated guide', async ({ page }) => {
    await openMushaf(page);
    for (const path of ['/guide/', '/?guide=1']) {
        await page.goto(path);
        await expect(page).toHaveURL(new URL('/', page.url()).href);
        await expect(page.locator('.swiper-slide-active [data-word-surah]').first()).toBeVisible();
        await expect(page.locator('#how-to-use-title')).toHaveCount(0);
    }
});

test('keeps the color legend and recitation at bottom right while windows use the left dock', async ({ page }) => {
    await page.setViewportSize({ width: 1536, height: 696 });
    await openMushaf(page);
    const main = page.locator('main.shelf-reading-main');
    const original = (await main.boundingBox())!;
    const slide = main.locator('.swiper-slide-active');
    expect(await slide.evaluate(element => getComputedStyle(element, '::-webkit-scrollbar').width)).toBe('18px');

    await action(page, 'tajweed').click();
    const tools = page.locator('[data-shelf-reader-tools]');
    const legend = tools.locator('[data-web-tajweed-colors]');
    await expect(legend).toHaveAttribute('open', '');
    const rules = legend.locator('li');
    await expect(rules).toHaveCount(8);
    await expect(rules.first()).toBeVisible();
    expect(await rules.evaluateAll(items => {
        const rows = new Map<number, number>();
        for (const item of items) {
            const top = item.getBoundingClientRect().top;
            rows.set(top, (rows.get(top) ?? 0) + 1);
        }
        return [...rows.values()];
    })).toEqual([4, 4]);

    await category(page, 'audio').click();
    await action(page, 'audio-player').click();
    const player = tools.locator('[data-shelf-embedded-player]');
    await expect(player).toBeInViewport();
    await expect(player.locator('select')).toBeVisible();
    await expect(legend.getByRole('button', { name: 'شرح التجويد' })).toHaveCount(0);
    await category(page, 'reading').click();
    await expect.poll(() => panel(page).evaluate(menu => menu.scrollHeight - menu.clientHeight)).toBeLessThanOrEqual(1);
    await expect(action(page, 'index')).toBeInViewport();
    await expect(action(page, 'reading-settings')).toBeInViewport();
    await category(page, 'settings').click();
    await expect.poll(() => panel(page).evaluate(menu => menu.scrollHeight - menu.clientHeight)).toBeLessThanOrEqual(1);
    await expect(action(page, 'about')).toBeInViewport();
    expect((await main.boundingBox())!.height).toBeCloseTo(original.height, 0);
    expect(await player.evaluate(element => element.scrollWidth <= element.clientWidth + 1)).toBe(true);
    const expectAtBottomRight = async () => {
        await expect.poll(async () => {
            const [readerBox, sidebarBox, toolsBox, legendBox, playerBox] = await Promise.all([
                main.boundingBox(), page.locator('.shelf-sidebar').boundingBox(),
                tools.boundingBox(), legend.boundingBox(), player.boundingBox(),
            ]);
            return Boolean(readerBox && sidebarBox && toolsBox && legendBox && playerBox
                && toolsBox.x >= readerBox.x + readerBox.width
                && Math.abs(playerBox.y + playerBox.height - (sidebarBox.y + sidebarBox.height)) <= 1
                && legendBox.y + legendBox.height <= playerBox.y
                && toolsBox.width <= 306);
        }).toBe(true);
    };
    await expectAtBottomRight();

    await player.getByRole('button', { name: 'إعدادات التلاوة' }).click();
    const audioSettings = page.locator('[data-shelf-dialogs] [data-audio-settings-dialog] > [role="dialog"]');
    await expectInDock(page, audioSettings);
    await audioSettings.getByRole('button', { name: 'إغلاق', exact: true }).click();

    await page.locator('.shelf-reading-actions [data-shelf-action="search"]').click();
    const search = page.locator('[data-shelf-dialogs] [data-search-panel]');
    await expectInDock(page, search);
    await expect(search.locator('summary')).toContainText('البحث في القرآن');
    await expect(legend).toHaveAttribute('open', '');
    await expect(player.locator('select')).toBeInViewport();
    await search.locator('summary').click();
    await search.locator('details select').selectOption('2');
    const ayahInput = search.locator('details input[type="number"]');
    await expect(ayahInput).toHaveAttribute('max', '286');
    await ayahInput.fill('24');
    await ayahInput.press('Enter');
    await expect(page.locator('.swiper-slide-active [data-word-surah="2"][data-word-ayah="24"]').first()).toBeInViewport();
    await expect(search).toBeVisible();

    await category(page, 'review').click();
    await expect(action(page, 'tajweed-lessons')).toBeVisible();
    await action(page, 'similar-verses').click();
    await expect(search).toHaveCount(0);
    const guide = page.locator('[data-mutashabihat-guide]');
    await expectInDock(page, guide);
    expect((await guide.boundingBox())!.y).toBeCloseTo((await page.locator('.shelf-dock').boundingBox())!.y, 0);
    await expect(legend.locator('li').first()).toBeInViewport();
    await expect(player.locator('select')).toBeInViewport();
    await guide.locator('.mutashabihat-guide-surah select').selectOption('13');
    await guide.locator('.mutashabihat-guide-tabs button').nth(1).click();
    const go = guide.locator('[id="mut-ayah-12-1"] .mutashabihat-guide-go').first();
    await expect(go).toBeVisible();
    await expect(go).toHaveCSS('white-space', 'nowrap');
    expect(await go.evaluate(button => button.scrollWidth <= button.clientWidth + 1)).toBe(true);
    expect(await guide.evaluate(pane => pane.scrollWidth <= pane.clientWidth + 1)).toBe(true);
    await go.click();
    await expect(page.locator('.swiper-slide-active [data-word-surah="12"][data-word-ayah="1"]').first()).toBeInViewport();
    await expect(guide).toBeVisible();
    await expect(guide.locator('.mutashabihat-guide-surah select')).toHaveValue('13');

    await page.locator('.shelf-page-number').click();
    await expect(guide).toHaveCount(0);
    const index = page.locator('[aria-labelledby="surah-index-title"]');
    await expect(index).toBeVisible();
    await index.getByRole('button', { name: 'إغلاق', exact: true }).click();
    await expect(page.locator('.shelf-context')).toBeVisible();
    await page.setViewportSize({ width: 1024, height: 700 });
    await expectAtBottomRight();
});

test('page bookmark draws a red ribbon on its own page and persists after reload', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 800 });
    await openMushaf(page, 'ar', 'classic-mushaf', 3);
    const slide = page.locator('.swiper-slide-active');
    const bookmark = action(page, 'bookmark');
    await bookmark.click();
    const ribbon = slide.locator('.page-header [data-page-bookmark="3"]');
    await expect(ribbon).toBeInViewport();
    await expect(ribbon).toHaveCSS('color', 'rgb(185, 28, 28)');
    await page.locator('#next-page-btn').click();
    await expect(slide).toHaveAttribute('data-swiper-slide-index', '3');
    await expect(slide.locator('[data-page-bookmark]')).toHaveCount(0);
    await bookmark.click();
    await expect(slide.locator('[data-page-bookmark="4"]')).toBeInViewport();
    await expect.poll(() => page.evaluate(() =>
        JSON.parse(localStorage.getItem('quran_page_bookmarks') || '[]')
            .find(bookmark => bookmark.page === 4)?.surahName)).toBe('البقرة');
    await expect.poll(() => page.evaluate(() => localStorage.getItem('quran_last_page'))).toBe('4');
    await page.reload();
    await expect(slide.locator('[data-page-bookmark="4"]')).toBeInViewport();
    await bookmark.click();
    await expect(slide.locator('[data-page-bookmark]')).toHaveCount(0);
    await page.locator('#prev-page-btn').click();
    await expect(ribbon).toBeInViewport();
});

test('switching a desktop pane prompts before discarding a settings draft', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await openMushaf(page);
    await category(page, 'settings').click();
    await action(page, 'appearance').click();
    const settings = page.locator('[data-settings-dialog]');
    const language = settings.locator('[data-settings-section="appearance"] select').first();
    await language.selectOption('en');
    await expect(settings.locator('[data-settings-actions]')).toBeVisible();
    await page.locator('.shelf-reading-actions [data-shelf-action="search"]').click();
    const confirm = page.locator('[data-settings-confirm]');
    await expect(confirm).toBeVisible();
    await confirm.getByRole('button', { name: 'متابعة التعديل' }).click();
    await expect(language).toHaveValue('en');
    await page.locator('.shelf-reading-actions [data-shelf-action="search"]').click();
    await confirm.getByRole('button', { name: 'تجاهل' }).click();
    await expect(settings).toHaveCount(0);
    await expect(page.locator('[data-search-panel]')).toBeVisible();
});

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
    await expect(options).toBeVisible();
    await options.locator('[data-ayah-dialog-button="close"]').click();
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

test('desktop fullscreen moves reading and page controls to the header and fits the whole Quran page', async ({ page }) => {
    await page.setViewportSize({ width: 1366, height: 768 });
    await openMushaf(page);
    const reader = page.locator('main.shelf-reading-main');
    const fullscreen = action(page, 'fullscreen');
    const header = page.locator('.shelf-header');
    const slide = reader.locator('.swiper-slide-active');
    const expectCompletePage = async (pageNumber: number, lineCount: number) => {
        await expect(slide).toHaveAttribute('data-swiper-slide-index', String(pageNumber - 1));
        await expect(slide.locator('.qpc-v2-line')).toHaveCount(lineCount);
        await expect(slide.locator('.page-header')).toBeInViewport({ ratio: .99 });
        await expect(slide.locator('.qpc-v2-line').first()).toBeInViewport({ ratio: .99 });
        await expect(slide.locator('.qpc-v2-line').last()).toBeInViewport({ ratio: .99 });
        await expect.poll(() => slide.evaluate(element => {
            element.scrollTop = element.scrollHeight;
            return element.scrollTop;
        })).toBe(0);
    };

    await slide.evaluate(element => { element.scrollTop = 200; });
    expect(await slide.evaluate(element => element.scrollTop)).toBeGreaterThan(0);
    const windowedHeight = await reader.evaluate(element => element.clientHeight);
    await category(page, 'settings').click();
    await fullscreen.click();
    await expect(page.locator('[data-desktop-fullscreen]')).toBeAttached();
    expect(await page.evaluate(() => document.fullscreenElement === document.documentElement)).toBe(true);
    const exit = header.locator('[data-shelf-action="fullscreen"]');
    const download = header.locator('[data-shelf-action="fullscreen"] + .shelf-app-download');
    await expect(download).toBeVisible();
    const [exitBox, downloadBox] = await Promise.all([exit.boundingBox(), download.boundingBox()]);
    expect(exitBox!.x).toBeGreaterThanOrEqual(downloadBox!.x + downloadBox!.width - 1);
    await expect(header.locator('.shelf-reading-title h1')).toHaveText('سورة البقرة');
    await expect(page.locator('.shelf-workspace .shelf-reading-heading, .shelf-reader-pages')).toHaveCount(0);
    expect(await reader.evaluate(element => element.clientHeight)).toBeGreaterThan(windowedHeight + 80);
    await expectCompletePage(4, 15);

    await page.setViewportSize({ width: 1024, height: 600 });
    for (const id of ['index', 'search', 'zoom', 'previous-page', 'next-page']) {
        await expect(header.locator('[data-shelf-action="' + id + '"]')).toBeInViewport({ ratio: .99 });
    }
    await expect(header.locator('.shelf-page-number')).toBeInViewport({ ratio: .99 });
    await expectCompletePage(4, 15);
    await header.locator('#next-page-btn').click();
    await expectCompletePage(5, 15);
    await page.keyboard.press('ArrowRight');
    await expectCompletePage(4, 15);

    const jumpToPage = async (pageNumber: number) => {
        await header.locator('[data-shelf-action="search"]').click();
        const dialog = page.locator('[data-search-dialog]');
        const search = dialog.locator('input[type="number"]').first();
        await search.fill(String(pageNumber));
        await search.press('Enter');
        await expect(slide).toHaveAttribute('data-swiper-slide-index', String(pageNumber - 1));
        await dialog.getByRole('button', { name: 'إغلاق', exact: true }).click();
    };
    await jumpToPage(1);
    await expectCompletePage(1, 8);
    await jumpToPage(604);
    await expectCompletePage(604, 15);
    await expect(slide.locator('[data-word-surah="114"][data-word-ayah="6"]').last()).toBeInViewport({ ratio: 1 });
    await page.keyboard.press('ArrowLeft');
    await expectCompletePage(604, 15);

    await exit.click();
    await expect(page.locator('[data-desktop-fullscreen]')).toHaveCount(0);
    await expect(header.locator('.shelf-fullscreen-controls')).toHaveCount(0);
    await expect(page.locator('.shelf-reader .shelf-reading-heading')).toBeVisible();
    await expect(page.locator('.shelf-reader-pages #prev-page-btn')).toBeVisible();
    await expect(slide).toHaveAttribute('data-swiper-slide-index', '603');
    await expect(slide.locator('.qpc-v2-line').last()).not.toBeInViewport();
    await slide.evaluate(element => { element.scrollTop = element.scrollHeight; });
    await expect(slide.locator('.qpc-v2-line').last()).toBeInViewport({ ratio: .99 });
});

for (const mode of ['fullscreen', 'windowed']) {
    test(mode + ' page turns keep the toolbar and left shortcuts in place across a surah change', async ({ page }) => {
        await page.setViewportSize({ width: 1536, height: 864 });
        await openMushaf(page, 'ar', 'classic-mushaf', 48);
        const heading = page.locator('.shelf-reading-heading');
        const pagination = page.locator('[data-shelf-page-navigation]');
        const verse = page.locator('.shelf-context-ayah');
        const preview = verse.locator('blockquote');
        await expect(verse).toHaveAttribute('data-shelf-context-ayah', '282');
        if (mode === 'fullscreen') {
            await heading.locator('[data-shelf-action="fullscreen"]').click();
            await expect(page.locator('[data-desktop-fullscreen]')).toBeAttached();
        }
        await page.evaluate(() => document.fonts.ready);
        expect(await preview.evaluate(element => {
            element.scrollTop = 100;
            return element.scrollTop;
        })).toBeGreaterThan(0);

        const controls = [
            heading.locator('.shelf-reading-title'),
            heading.locator('[data-shelf-action="index"]'),
            pagination.locator('.shelf-page-number'),
            page.locator('main.shelf-reading-main'),
            verse,
            page.locator('.shelf-context-shortcuts'),
        ];
        const positions = () => Promise.all(controls.map(control => control.boundingBox()));
        const original = await positions();
        await page.keyboard.press('ArrowLeft');
        await expect(verse).toHaveAttribute('data-shelf-context-ayah', '283');
        await expect.poll(() => preview.evaluate(element => element.scrollTop)).toBe(0);
        expect(await positions()).toEqual(original);

        await pagination.locator('#next-page-btn').click();
        await expect(heading.locator('h1')).toHaveText('سورة آل عمران');
        await expect(verse).toHaveAttribute('data-shelf-context-ayah', '1');
        expect(await positions()).toEqual(original);

        await heading.locator('[data-shelf-action="search"]').click();
        const search = page.locator('[data-search-panel]');
        await expect(search).toHaveAttribute('aria-modal', 'false');
        const searchPosition = await search.boundingBox();
        await heading.locator('h1').click();
        await page.keyboard.press('ArrowRight');
        await expect(heading.locator('h1')).toHaveText('سورة البقرة');
        expect(await search.boundingBox()).toEqual(searchPosition);
    });
}

test('the desktop reading toolbar opens fullscreen and keeps enlarged reading inside it', async ({ page }) => {
    await page.setViewportSize({ width: 1121, height: 768 });
    await openMushaf(page);
    const tools = page.locator('.shelf-reader .shelf-reading-actions');
    const enterFullscreen = tools.getByRole('button', { name: 'ملء الشاشة', exact: true });
    const header = page.locator('.shelf-header');
    const fullscreen = page.locator('[data-desktop-fullscreen]');
    const zoom = header.locator('[data-shelf-action="zoom"]');
    const enlarged = page.locator('[data-enlarged-reading]');
    const activeSlide = page.locator('main .swiper-slide-active');
    const isFullscreen = () => page.evaluate(() => document.fullscreenElement === document.documentElement);

    await expect(tools.locator('button').first()).toHaveAttribute('data-shelf-action', 'fullscreen');
    await enterFullscreen.click();
    await expect(fullscreen).toBeAttached();
    await zoom.click();
    await expect(enlarged).toBeVisible();
    expect(await isFullscreen()).toBe(true);
    await enlarged.getByRole('button', { name: 'تكبير الخط', exact: true }).click();
    await expect(enlarged.locator('output')).toHaveText('106%');
    await expect.poll(() => enlarged.locator('.enlarged-reading-scroll').evaluate(element => {
        element.scrollTop = 100;
        return element.scrollTop;
    })).toBeGreaterThan(0);
    await page.keyboard.press('ArrowLeft');
    await expect.poll(() => page.evaluate(() => localStorage.getItem('quran_last_page'))).toBe('5');

    await zoom.click();
    await expect(enlarged).toHaveCount(0);
    expect(await isFullscreen()).toBe(true);
    await expect(activeSlide).toHaveAttribute('data-swiper-slide-index', '4');
    await expect(activeSlide.locator('.qpc-v2-line').last()).toBeInViewport({ ratio: .99 });

    await zoom.click();
    await expect(enlarged).toBeVisible();
    await header.getByRole('button', { name: 'خروج من ملء الشاشة', exact: true }).click();
    await expect(fullscreen).toHaveCount(0);
    await expect(enlarged).toHaveCount(0);

    await tools.getByRole('button', { name: 'قراءة مكبّرة', exact: true }).click();
    await expect(enlarged).toBeVisible();
    await enterFullscreen.click();
    await expect(fullscreen).toBeAttached();
    await expect(enlarged).toHaveCount(0);
    await page.evaluate(() => document.exitFullscreen());
    await expect(fullscreen).toHaveCount(0);
    await expect(enlarged).toBeVisible();
});

test('desktop fullscreen stays windowed after a rejection and can be retried', async ({ page }) => {
    await page.setViewportSize({ width: 1366, height: 768 });
    await page.addInitScript(() => {
        const requestFullscreen = Element.prototype.requestFullscreen;
        let rejectNextRequest = true;
        Element.prototype.requestFullscreen = function (options) {
            if (rejectNextRequest) {
                rejectNextRequest = false;
                return Promise.reject(new DOMException('Fullscreen request denied', 'NotAllowedError'));
            }
            return requestFullscreen.call(this, options);
        };
    });
    await openMushaf(page);

    const fullscreen = page.locator('[data-desktop-fullscreen]');
    const heading = page.locator('.shelf-reader .shelf-reading-heading');
    const header = page.locator('.shelf-header');
    await heading.locator('[data-shelf-action="fullscreen"]').click();
    await expect(page.getByText('استخدم «ملء الشاشة» من قائمة المتصفح، أو اضغط F11 على ويندوز.')).toBeVisible();
    await expect(fullscreen).toHaveCount(0);
    expect(await page.evaluate(() => document.fullscreenElement)).toBeNull();

    await category(page, 'settings').click();
    await action(page, 'fullscreen').click();
    await expect(fullscreen).toBeAttached();
    await expect.poll(() => page.evaluate(() => document.fullscreenElement === document.documentElement)).toBe(true);
    await header.locator('[data-shelf-action="fullscreen"]').click();
    await expect(fullscreen).toHaveCount(0);
});

test('desktop reader fits the entire page when the browser window enters fullscreen', async ({ page }) => {
    await page.setViewportSize({ width: 1366, height: 768 });
    await page.addInitScript(() => {
        const query = '(display-mode: fullscreen)';
        const matchMedia = window.matchMedia.bind(window);
        const display = matchMedia(query);
        let fullscreen = false;
        Object.defineProperty(display, 'matches', { get: () => fullscreen });
        window.matchMedia = media => media === query ? display : matchMedia(media);
        window.addEventListener('test-browser-fullscreen', () => {
            fullscreen = !fullscreen;
            display.dispatchEvent(new Event('change'));
        });
    });
    await openMushaf(page);

    const fullscreen = page.locator('[data-desktop-fullscreen]');
    const header = page.locator('.shelf-header');
    const activeSlide = page.locator('main .swiper-slide-active');
    const enlarged = page.locator('[data-enlarged-reading]');
    const toggleBrowserFullscreen = () => page.evaluate(() => window.dispatchEvent(new Event('test-browser-fullscreen')));
    await toggleBrowserFullscreen();
    await expect(fullscreen).toBeAttached();
    expect(await page.evaluate(() => document.fullscreenElement)).toBeNull();
    await expect(activeSlide.locator('.qpc-v2-line').last()).toBeInViewport({ ratio: .99 });
    await header.locator('[data-shelf-action="zoom"]').click();
    await expect(enlarged).toBeVisible();

    await toggleBrowserFullscreen();
    await expect(fullscreen).toHaveCount(0);
    await expect(enlarged).toHaveCount(0);
    await expect(activeSlide).toHaveAttribute('data-swiper-slide-index', '3');
});

test('desktop arrow keys page through the RTL Mushaf beside a docked search and preserve input editing', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await openMushaf(page);
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
    const heading = page.locator('.shelf-reading-heading');
    const search = page.locator('[data-search-panel]');
    const expectPage = (number: number) => expect.poll(() => page.evaluate(() => localStorage.getItem('quran_last_page'))).toBe(String(number));

    await page.keyboard.press('ArrowLeft');
    await expectPage(5);
    await page.keyboard.press('ArrowRight');
    await expectPage(4);

    await heading.locator('[data-shelf-action="search"]').click();
    await expect(search).toHaveAttribute('aria-modal', 'false');
    await search.locator('summary').click();
    const field = search.locator('input[type="text"]');
    await field.fill('قرآن');
    await field.evaluate((input: HTMLInputElement) => input.setSelectionRange(2, 2));
    await field.press('ArrowLeft');
    expect(await field.evaluate((input: HTMLInputElement) => input.selectionStart)).not.toBe(2);
    await expectPage(4);

    await heading.locator('h1').click();
    await page.keyboard.press('ArrowLeft');
    await expectPage(5);
    await page.keyboard.press('ArrowRight');
    await expectPage(4);
    await expect(search).toBeVisible();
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
    await expectInDock(page, practice);
    await expect(practice.locator('[data-practice-tab="similarities"]')).toHaveAttribute('aria-selected', 'true');
    await action(page, 'hide-practice').click();
    await expect(practice.locator('[data-practice-tab="hide"]')).toHaveAttribute('aria-selected', 'true');
    await quiz.click();
    await expect(practice.locator('[data-practice-tab="similarities"]')).toHaveAttribute('aria-selected', 'true');
    await page.keyboard.press('Escape');
    await expect(quiz).toBeFocused();
    await action(page, 'hide-practice').click();
    await expect(practice.locator('[data-practice-tab="hide"]')).toHaveAttribute('aria-selected', 'true');
    await practice.locator('#tour-btn-TOGGLE_FIRST_WORD').click();
    await practice.locator('[data-practice-option="1"]').click();
    await expect(practice.locator('[data-practice-option="1"]')).toHaveAttribute('aria-pressed', 'true');
    const hidden = activePage.locator('[data-reveal-key]');
    await expect(hidden.first()).toBeAttached();
    const mask = await hidden.evaluateAll(words => words.map(word => word.getAttribute('data-reveal-key')));
    const dock = page.locator('.shelf-dock');
    const dockBox = (await dock.boundingBox())!;
    const expectStableReader = async () => {
        expect(await main.boundingBox()).toEqual(readingBox);
        expect(await dock.boundingBox()).toEqual(dockBox);
    };
    await expectStableReader();
    await activePage.locator('[data-word-surah]:not([data-reveal-key], [data-open-ayah-options])').first().click();
    const practiceMeaning = page.locator('[data-shelf-word-meaning]');
    await expect(practiceMeaning).toBeVisible();
    await expect(practice).toBeVisible();
    expect(await hidden.evaluateAll(words => words.map(word => word.getAttribute('data-reveal-key')))).toEqual(mask);
    await practiceMeaning.getByRole('button', { name: 'إغلاق', exact: true }).click();
    await expect(practiceMeaning).toHaveCount(0);
    await page.setViewportSize({ width: 1121, height: 900 });
    await expect(activePage.locator('.ayah-shadow-overlay').first()).toBeAttached();
    await expect.poll(() => activePage.evaluate(slide => {
        let overlap = 0;
        for (const line of slide.querySelectorAll('.qpc-v2-line')) {
            const masks = Array.from(line.querySelectorAll('.ayah-shadow-overlay'), mask => mask.getBoundingClientRect());
            for (const word of line.querySelectorAll('[data-word-surah]:not([data-reveal-key], [data-open-ayah-options])')) {
                const bounds = word.getBoundingClientRect();
                for (const mask of masks) {
                    overlap = Math.max(overlap, Math.min(bounds.right, mask.right) - Math.max(bounds.left, mask.left));
                }
            }
        }
        return overlap;
    })).toBeLessThan(6);
    expect(await hidden.evaluateAll(words => words.map(word => word.getAttribute('data-reveal-key')))).toEqual(mask);
    await page.setViewportSize({ width: 1440, height: 900 });

    await action(page, 'similar-verses').click();
    await expect(practice).toHaveCount(0);
    await expect(hidden).toHaveCount(0);
    await expect(activePage.locator('.ayah-shadow-overlay')).toHaveCount(0);
    const guide = page.locator('[data-mutashabihat-guide]');
    await expectInDock(page, guide);
    const guideHeader = await guide.locator('.modal-standard-header').evaluate(header => getComputedStyle(header).backgroundColor);
    const guideBox = (await guide.boundingBox())!;
    expect(guideBox.width).toBeCloseTo(dockBox.width, 0);
    await expectStableReader();

    await action(page, 'hide-practice').click();
    await practice.locator('#tour-btn-TOGGLE_FIRST_WORD').click();
    await practice.locator('[data-practice-option="1"]').click();
    await expect(hidden.first()).toBeAttached();
    await category(page, 'audio').click();
    await expect(hidden.first()).toBeAttached();
    await action(page, 'audio-player').click();
    await expect(page.locator('[data-shelf-embedded-player]')).toBeVisible();
    await expect(hidden).toHaveCount(0);
    await expect(practice).toBeVisible();
    await expectStableReader();

    await category(page, 'library').click();
    await action(page, 'backup').click();
    const settings = page.locator('[data-settings-dialog]');
    await expect(practice).toHaveCount(0);
    await expectInDock(page, settings.locator('.settings-window'));
    await expect(settings.locator('.settings-header')).toHaveCSS('background-color', guideHeader);
    await expectStableReader();
    const backup = settings.locator('[data-personal-backup]');
    await expect(settings.locator('#settings-title')).toHaveText('النسخ الاحتياطي والاستعادة');
    await expect(backup.getByRole('checkbox', { name: 'تلاواتي المسجّلة' })).toBeVisible();
    await settings.locator('.settings-close').click();
    await expectStableReader();

    await expect(category(page, 'library')).toBeVisible();
    await expect(main.locator('.swiper-slide-active [data-word-surah]').first()).toHaveAttribute('data-word-ayah', startAyah!);
    await action(page, 'bookmarks').focus();
    await page.keyboard.press('Escape');
    await expect(category(page, 'library')).toBeFocused();
    await expect(category(page, 'library')).toHaveAttribute('aria-expanded', 'false');
    await expect(firstWord).toHaveAttribute('data-word-ayah', startAyah!);
    await expectStableReader();
});

test('a mouse click stacks the word card above an open window and an outside click dismisses it', async ({ page, browser, baseURL }) => {
    await page.setViewportSize({ width: 1536, height: 768 });
    await page.addInitScript(() => {
        const state = window as Window & { testedWordAudio: string[] };
        state.testedWordAudio = [];
        const play = HTMLMediaElement.prototype.play;
        HTMLMediaElement.prototype.play = function () {
            if (!this.src.includes('/wbw/')) return play.call(this);
            state.testedWordAudio.push(this.src);
            return Promise.resolve();
        };
    });
    await openMushaf(page, 'ar', 'classic-mushaf', 1);
    await page.locator('.shelf-reading-actions [data-shelf-action="search"]').click();
    const search = page.locator('[data-search-panel]');
    const pageSearch = search.locator('input[type="number"]').first();
    await pageSearch.fill('22');
    const searchTop = (await search.boundingBox())!.y;
    const reader = page.locator('main.shelf-reading-main');
    const readerBox = await reader.boundingBox();

    const firstWord = page.locator('#tour-word-long-press');
    const wordCard = page.locator('[data-shelf-word-meaning]');
    const arabicMeaning = () => page.evaluate(() => (window as any).__ma3anyData?.['1:2']?.[1]?.meaning);
    await expect.poll(arabicMeaning).toBeTruthy();
    await firstWord.click();
    await expectInDock(page, wordCard);
    await expect(wordCard.locator('[data-shelf-word-body]')).toHaveCSS('animation-name', 'shelf-dialog-arrival');
    const meaningText = wordCard.getByText(await arabicMeaning(), { exact: true });
    await expect(meaningText).toBeVisible();
    await expect.poll(() => page.evaluate(() => (window as any).testedWordAudio)).toEqual([
        'https://audio.qurancdn.com/wbw/001_002_001.mp3',
    ]);
    await expectInDock(page, search);
    const meaningBox = (await wordCard.boundingBox())!;
    expect(meaningBox.y).toBeCloseTo(searchTop, 0);
    expect((await search.boundingBox())!.y).toBeGreaterThanOrEqual(meaningBox.y + meaningBox.height);
    expect(await reader.boundingBox()).toEqual(readerBox);
    await expect(pageSearch).toHaveValue('22');
    await meaningText.click();
    await expect(wordCard).toBeVisible();

    await search.locator('summary').click();
    await expect(wordCard).toHaveCount(0);
    await expect(search.locator('details')).toHaveAttribute('open', '');
    await expect(pageSearch).toHaveValue('22');
    expect((await search.boundingBox())!.y).toBeCloseTo(searchTop, 0);

    await firstWord.click();
    const wordHeading = wordCard.locator('[data-shelf-word-header] > span');
    const firstHeading = (await wordHeading.textContent())!;
    await page.locator('.swiper-slide-active [data-word-surah="1"][data-word-ayah="2"]:not([data-open-ayah-options])').nth(1).click();
    await expect(wordHeading).toBeVisible();
    await expect(wordHeading).not.toHaveText(firstHeading);
    await category(page, 'review').click();
    await expect(wordCard).toHaveCount(0);
    await expect(search).toBeVisible();
    await action(page, 'hide-practice').click();
    await expect(search).toHaveCount(0);

    const phone = await browser.newContext({ baseURL, viewport: { width: 390, height: 780 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
    try {
        const touchPage = await phone.newPage();
        await openMushaf(touchPage, 'ar', 'classic-mushaf', 1);
        const touchWord = touchPage.locator('#tour-word-long-press');
        const touchCard = touchPage.locator('[data-shelf-word-meaning]');
        await touchWord.tap();
        await expect(touchCard).toHaveCount(0);
        const box = (await touchWord.boundingBox())!;
        const touch = await phone.newCDPSession(touchPage);
        await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: box.x + box.width / 2, y: box.y + box.height / 2 }] });
        await expect(touchCard).toBeVisible();
        await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    } finally {
        await phone.close();
    }
});

test('mobile keeps the five shelf sections in a drawer with working reader tools', async ({ browser, baseURL }) => {
    const context = await browser.newContext({ ...devices['Pixel 7'], baseURL, viewport: { width: 360, height: 640 }, serviceWorkers: 'block' });
    try {
        const page = await context.newPage();
        await openMushaf(page);
        const menu = page.locator('[data-mobile-shelf-trigger]');
        const drawer = page.locator('#mobile-mushaf-shelf');
        const closeDrawer = drawer.locator('.mobile-shelf-drawer-heading .shelf-dismiss');
        const readingFrame = page.locator('main.shelf-reading-main');
        const closedHeight = (await readingFrame.boundingBox())!.height;
        await expect(menu).toBeInViewport();
        await expect(drawer).toBeHidden();
        await expect(category(page, 'reading')).toBeHidden();
        await menu.tap();
        await expect(drawer).toBeVisible();
        await expect(drawer.locator('img')).toHaveAttribute('src', '/icons/icon-96.webp');
        for (const id of ['reading', 'review', 'audio', 'library', 'settings']) await expect(category(page, id)).toBeInViewport();
        await category(page, 'settings').tap();
        await expect(action(page, 'help')).toBeInViewport();
        await action(page, 'help').tap();
        await expect(drawer).toBeHidden();
        const settings = page.locator('[data-settings-dialog]');
        await expect(settings.locator('#settings-title')).toHaveText('المساعدة والتعليمات');
        await expect(settings.locator('[data-settings-section]')).toHaveCount(1);
        await expect(settings.locator('#tour-tutorials-btn')).toHaveCount(0);
        await settings.getByRole('button', { name: 'إرسال ملاحظة' }).tap();
        const feedback = page.getByRole('dialog', { name: 'إرسال ملاحظة', exact: true });
        await expect(feedback.getByLabel('إصدار أندرويد')).toBeVisible();
        await expect(feedback.getByLabel('موديل الهاتف أو رقم الطراز')).toBeVisible();
        await feedback.getByRole('button', { name: 'إغلاق الملاحظات' }).tap();
        await settings.locator('.settings-close').tap();
        await menu.tap();
        await category(page, 'audio').tap();
        await expect(panel(page)).toHaveAttribute('data-shelf-panel', 'audio');
        expect((await readingFrame.boundingBox())!.height).toBe(closedHeight);
        await action(page, 'audio-player').tap();
        await expect(drawer).toBeHidden();
        await expect(drawer.locator('[data-shelf-embedded-player]')).toHaveCount(0);
        const player = page.locator('[data-mobile-recitation-player]');
        await expect(player).toBeVisible();
        await expect(player.locator('select')).toBeVisible();
        const [frame, playerBox, pages] = await Promise.all([
            readingFrame.boundingBox(), player.boundingBox(), page.locator('[data-shelf-page-navigation]').boundingBox(),
        ]);
        expect(playerBox!.y).toBeGreaterThan(frame!.y + frame!.height);
        expect(pages!.y).toBeGreaterThan(playerBox!.y + playerBox!.height);
        await expect(readingFrame.locator('.swiper-slide-active [data-word-surah]').last()).toBeInViewport({ ratio: 1 });
        await player.getByRole('button', { name: 'إغلاق', exact: true }).tap();
        await expect(player).toHaveCount(0);
        await menu.tap();
        await category(page, 'reading').tap();
        await action(page, 'tajweed').tap();
        const legend = page.locator('[data-shelf-reader-tools] [data-web-tajweed-colors]');
        await expect(legend).toHaveAttribute('open', '');
        await expect(legend.locator('li').last()).toBeInViewport();
        expect((await readingFrame.boundingBox())!.height).toBe(closedHeight);
        await closeDrawer.tap();
        await expect(drawer).toBeHidden();
        await expect(menu).toBeFocused();
        await menu.tap();
        await category(page, 'audio').tap();
        await action(page, 'recordings-library').tap();
        const library = page.locator('[data-shelf-dialogs] [data-personal-recitations]');
        await expect(library).toBeVisible();
        await expect.poll(async () => {
            const box = await library.boundingBox();
            return Boolean(box && box.width <= 360 && box.y + box.height >= 610);
        }).toBe(true);
        await library.getByRole('button', { name: 'إغلاق', exact: true }).tap();
        await menu.tap();
        await category(page, 'library').tap();
        await action(page, 'backup').tap();
        await expect(page.locator('[data-personal-backup]')).toBeVisible();
        await settings.locator('.settings-close').tap();
        await menu.tap();
        await category(page, 'review').tap();
        await action(page, 'hide-practice').tap();
        await expect(drawer).toBeHidden();
        await expect(page.locator('[data-web-mutashabihat-quiz]')).toBeVisible();
        await page.goBack();
        await expect(menu).toBeFocused();

        await menu.tap();
        await category(page, 'reading').tap();
        await action(page, 'search').tap();
        const search = page.locator('[data-search-panel]');
        const pageInput = search.locator('input[type="number"]').first();
        await pageInput.fill('604');
        await pageInput.press('Enter');
        await expect(search).toHaveCount(0);
        const slide = readingFrame.locator('.swiper-slide-active[data-swiper-slide-index="603"]');
        await expect(slide.locator('.qpc-v2-line')).toHaveCount(15);
        await expect(slide.locator('[data-word-surah="114"][data-word-ayah="6"]').last()).toBeInViewport({ ratio: 1 });
        expect(await slide.evaluate(el => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(1);
        await page.setViewportSize({ width: 844, height: 390 });
        await expect(menu).toBeVisible();
        await expect(slide.locator('[data-word-surah="114"][data-word-ayah="6"]').last()).toBeInViewport({ ratio: 1 });
        expect(await page.evaluate(() => document.documentElement.scrollHeight - innerHeight)).toBeLessThanOrEqual(1);
    } finally {
        await context.close();
    }
});

test('mobile swipe up keeps reading tools in the shelf', async ({ browser, baseURL }) => {
    const context = await browser.newContext({ ...devices['Pixel 7'], baseURL, viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
    try {
        const page = await context.newPage();
        await openMushaf(page);
        const menu = page.locator('[data-mobile-shelf-trigger]');
        const settings = page.locator('[data-settings-dialog]');
        await page.locator('main.shelf-reading-main').evaluate(reader => {
            const start = new Touch({ identifier: 1, target: reader, clientX: 180, clientY: 550 });
            const end = new Touch({ identifier: 1, target: reader, clientX: 180, clientY: 300 });
            reader.dispatchEvent(new TouchEvent('touchstart', { bubbles: true, touches: [start] }));
            reader.dispatchEvent(new TouchEvent('touchend', { bubbles: true, changedTouches: [end] }));
        });
        // Allow the settings dialog's lazy import to finish if the gesture opens it.
        await page.waitForTimeout(500);
        await expect(settings).toHaveCount(0);
        await menu.tap();
        await action(page, 'reading-settings').tap();
        const readingSettings = settings.locator('[data-settings-section="reading"]');
        await expect(readingSettings).toBeVisible();
        await expect(readingSettings.locator('[data-settings-reader-shortcuts]')).toHaveCount(0);
        await readingSettings.getByText('إيماءات اللمس (للموبايل والتابلت)', { exact: true }).tap();
        await expect(readingSettings.getByRole('checkbox', { name: 'سحب للأعلى (الإعدادات)' })).toHaveCount(0);
    } finally {
        await context.close();
    }
});

test('mobile closes the hiding test after applying its choice and shows the masked page', async ({ browser, baseURL }) => {
    const context = await browser.newContext({ ...devices['Pixel 7'], baseURL, viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
    try {
        const page = await context.newPage();
        await openMushaf(page);
        const menu = page.locator('[data-mobile-shelf-trigger]');
        const practice = page.locator('[data-web-mutashabihat-quiz]');
        const hidden = page.locator('main .swiper-slide-active [data-reveal-key]');

        for (const mode of ['HIDE_RANDOM_WORDS', 'HIDE_RANDOM_AYAHS', 'TOGGLE_FIRST_WORD', 'TOGGLE_LAST_WORD', 'HIDE_ALL_AYAHS']) {
            await menu.tap();
            await category(page, 'review').tap();
            await action(page, 'hide-practice').tap();
            await practice.locator(`#tour-btn-${mode}`).tap();
            await practice.locator('[data-practice-option="0"]').tap();
            await expect(practice).toHaveCount(0);
            await expect(hidden.first()).toBeAttached();
            await expect(menu).toBeFocused();
        }
        await menu.tap();
        await action(page, 'hide-practice').tap();
        await practice.locator('[data-reading-action="show-all"]').tap();
        await expect(practice).toHaveCount(0);
        await expect(hidden).toHaveCount(0);
    } finally {
        await context.close();
    }
});

for (const [language, direction] of [['ar', 'rtl'], ['tr', 'ltr'], ['ur', 'rtl']] as const) {
    test(`mobile drawer and category rail follow the ${language} interface direction`, async ({ browser, baseURL }) => {
        const context = await browser.newContext({ ...devices['Pixel 7'], baseURL, viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
        try {
            const page = await context.newPage();
            await openMushaf(page, language);
            const menu = page.locator('[data-mobile-shelf-trigger]');
            const drawer = page.locator('#mobile-mushaf-shelf');
            const menuBox = (await menu.boundingBox())!;
            await menu.tap();
            await expect(drawer).toHaveAttribute('dir', direction);
            const [box, rail, tools] = (await Promise.all([
                drawer.boundingBox(), drawer.locator('nav').boundingBox(), panel(page).boundingBox(),
            ])).map(box => box!);
            if (direction === 'rtl') {
                expect(menuBox.x).toBeGreaterThan(300);
                expect(box.x + box.width).toBeCloseTo(390, 0);
                expect(rail.x).toBeGreaterThan(tools.x + tools.width);
            } else {
                expect(menuBox.x).toBeLessThan(15);
                expect(box.x).toBeCloseTo(0, 0);
                expect(rail.x + rail.width).toBeLessThan(tools.x);
            }
            const drawerHeading = drawer.locator('.mobile-shelf-drawer-heading');
            await drawerHeading.locator('img').tap();
            await expect(drawer).toBeHidden();
            await expect(menu).toBeFocused();
            await menu.tap();
            await drawerHeading.locator('#mobile-shelf-title').tap();
            await expect(drawer).toBeHidden();
            await expect(menu).toBeFocused();
            await menu.tap();
            await page.keyboard.press('Escape');
            await expect(drawer).toBeHidden();
            await expect(menu).toBeFocused();
        } finally {
            await context.close();
        }
    });
}

test('desktop shelves and docked windows swap sides when the interface language changes', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await openMushaf(page, 'ar', 'classic-mushaf', 14);
    await expectDesktopShelfOrder(page, 'rtl');
    await category(page, 'settings').click();

    const settings = page.locator('[data-settings-dialog]');
    const changeLanguage = async (language: 'ar' | 'en') => {
        await action(page, 'appearance').click();
        await expectInDock(page, settings.locator('.settings-window'));
        await settings.locator('.settings-language-select').selectOption(language);
        await settings.locator('.settings-save').click();
        await expect(settings).toHaveCount(0);
    };

    await changeLanguage('en');
    const download = page.locator('[data-language-download]');
    await download.getByRole('button', { name: 'Continue to the Mushaf', exact: true }).click();
    await expectDesktopShelfOrder(page, 'ltr');
    await expect(page.locator('main .swiper-slide-active')).toHaveAttribute('data-swiper-slide-index', '13');
    await expect(page.locator('main .swiper')).toHaveAttribute('dir', 'rtl');
    const readingHeading = page.locator('.shelf-reading-heading');
    await readingHeading.locator('[data-shelf-action="search"]').click();
    const search = page.locator('[data-search-panel]');
    await expectInDock(page, search);
    await search.getByRole('button', { name: 'Close', exact: true }).click();

    await readingHeading.locator('[data-shelf-action="fullscreen"]').click();
    const fullscreen = page.locator('[data-desktop-fullscreen]');
    const activeSlide = page.locator('main .swiper-slide-active');
    await expect(fullscreen).toBeAttached();
    await expect.poll(() => page.evaluate(() => document.fullscreenElement === document.documentElement)).toBe(true);
    await expectDesktopShelfOrder(page, 'ltr');
    await page.keyboard.press('ArrowLeft');
    await expect(activeSlide).toHaveAttribute('data-swiper-slide-index', '14');
    await page.keyboard.press('ArrowRight');
    await expect(activeSlide).toHaveAttribute('data-swiper-slide-index', '13');
    await changeLanguage('ar');
    await expect(fullscreen).toBeAttached();
    await expectDesktopShelfOrder(page, 'rtl');
    await expect(activeSlide).toHaveAttribute('data-swiper-slide-index', '13');
});

test('the left-to-right shelf follows the current verse and uses the existing dark theme', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await openMushaf(page, 'en', 'calm-night');
    await expectDesktopShelfOrder(page, 'ltr');
    await expect(page.locator('[data-web-shelf]')).toHaveAttribute('data-web-shelf-theme', 'calm-night');
    await expect(category(page, 'reading')).toHaveText('Reading');
    const main = page.locator('main.shelf-reading-main');

    const verse = main.locator('.swiper-slide-active [data-open-ayah-options="2:18"]');
    await verse.click();
    const options = page.locator('[data-ayah-options]');
    await expectInDock(page, options);
    await options.locator('[data-ayah-dialog-button="close"]').click();
    await expect(page.locator('.shelf-context [data-shelf-context-ayah]')).toHaveAttribute('data-shelf-context-ayah', '18');
    await page.locator('#next-page-btn').click();
    await expect(page.locator('.shelf-location')).toContainText('Page 5');
    await expect(page.locator('.shelf-context [data-shelf-context-ayah]')).not.toHaveAttribute('data-shelf-context-ayah', '18');
    await page.keyboard.press('ArrowRight');
    await expect(page.locator('.shelf-location')).toContainText('Page 4');
    await page.keyboard.press('ArrowLeft');
    await expect(page.locator('.shelf-location')).toContainText('Page 5');
    await expect(category(page, 'reading')).toBeVisible();
});
