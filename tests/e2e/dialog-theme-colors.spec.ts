import { expect, test, type Locator, type Page } from '@playwright/test';

test.use({
    viewport: { width: 390, height: 780 },
    hasTouch: true,
    isMobile: true,
    contextOptions: { reducedMotion: 'reduce' },
    serviceWorkers: 'block',
    actionTimeout: 15000,
});

const themes = [
    { id: 'wheat-paper', dark: false, monochrome: false },
    { id: 'slate-gray', dark: true, monochrome: false },
    { id: 'high-contrast', dark: false, monochrome: true },
] as const;

type RGB = [number, number, number];

function luminance(color: RGB) {
    const [red, green, blue] = color.map(byte => {
        const channel = byte / 255;
        return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

function grayscale([red, green, blue]: RGB) {
    return red === green && green === blue;
}

async function renderedColors(locator: Locator) {
    await expect(locator).toBeVisible();
    return locator.evaluate(element => {
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = 1;
        const context = canvas.getContext('2d');
        if (!context) throw new Error('Could not resolve dialog colors');
        const layers: CSSStyleDeclaration[] = [];
        for (let node: Element | null = element; node; node = node.parentElement) {
            layers.unshift(getComputedStyle(node));
        }
        const rgb = (): RGB => {
            const [red, green, blue] = context.getImageData(0, 0, 1, 1).data;
            return [red, green, blue];
        };
        context.fillStyle = '#fff';
        context.fillRect(0, 0, 1, 1);
        let opacity = 1;
        for (const layer of layers) {
            opacity *= Number(layer.opacity);
            context.globalAlpha = opacity;
            context.fillStyle = layer.backgroundColor;
            context.fillRect(0, 0, 1, 1);
        }
        const background = rgb();
        context.fillStyle = getComputedStyle(element).color;
        context.fillRect(0, 0, 1, 1);
        return { background, foreground: rgb() };
    });
}

async function expectReadable(locator: Locator, description: string, monochrome: boolean) {
    const { background, foreground } = await renderedColors(locator);
    const light = luminance(background);
    const ink = luminance(foreground);
    const contrast = (Math.max(light, ink) + 0.05) / (Math.min(light, ink) + 0.05);
    expect(contrast, description).toBeGreaterThanOrEqual(4.5);
    if (monochrome) {
        expect(grayscale(background), `${description} background`).toBe(true);
        expect(grayscale(foreground), `${description} text`).toBe(true);
    }
}

async function openReader(page: Page, baseURL: string | undefined, theme: string) {
    await page.addInitScript(initialTheme => {
        localStorage.setItem('hasSeenTour', 'true');
        localStorage.setItem('quran_language_selected', 'true');
        localStorage.setItem('quran_last_page', '4');
        localStorage.setItem('prayer_mode_migrated', '1');
        localStorage.setItem('quran_app_settings', JSON.stringify({
            language: 'ar', theme: initialTheme, prayerMode: false, gesturePinchZoom: false,
        }));
        localStorage.setItem('quran_memorization_ratings', JSON.stringify([
            { ayahId: '2-17', rating: 'medium', timestamp: 1 },
        ]));
        localStorage.setItem('mushaf_measurement_choice_v1', JSON.stringify({ version: 1, age: 'unknown', allowed: false }));
    }, theme);
    const appURL = process.env.READING_CONTROLS_APP_URL || baseURL || 'http://127.0.0.1:5180';
    const origin = new URL(appURL).origin;
    await page.route(/^https?:\/\//, route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
    await page.goto(appURL, { waitUntil: 'domcontentloaded' });
    await expect(page.locator('.swiper-slide-active .mushaf-page-qpc [data-word-surah]').first())
        .toBeVisible({ timeout: 30000 });
}

async function openReadingMore(page: Page) {
    const dock = page.locator('#navigation-bar[data-unified-controls="true"]');
    await expect.poll(() => dock.evaluate(element => {
        if (element.getAttribute('data-reading-panel') === 'more') return true;
        if (element.getAttribute('data-controls-visible') === 'true') {
            element.querySelector<HTMLButtonElement>('[data-reading-action="more"]')?.click();
        } else {
            document.querySelector('main')?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
        }
        return false;
    }), { timeout: 15000 }).toBe(true);
    return dock;
}

async function openSettings(page: Page) {
    const dock = await openReadingMore(page);
    await dock.locator('[data-reading-action="settings-shortcut"]').tap();
    const settings = page.locator('[data-settings-dialog]');
    await expect(settings).toBeVisible({ timeout: 15000 });
    return settings;
}

async function expectModalTitleIcon(modal: Locator, iconName: string) {
    const icon = modal.locator('.modal-title-icon');
    await expect(icon).toHaveAttribute('aria-hidden', 'true');
    await expect(icon.locator(`:scope > svg.lucide-${iconName}`)).toBeVisible();
    await expect(modal.locator('.modal-title-logo')).toHaveCount(0);
    await expect(icon.locator('..').locator('img[src*="logo"]')).toHaveCount(0);
}

async function openSettingsChild(page: Page, settings: Locator, section: string, actionName: string, headingName: string | RegExp, iconName: string) {
    const sectionButton = settings.locator(`[data-settings-section-button="${section}"]`);
    if (await sectionButton.getAttribute('aria-expanded') === 'false') await sectionButton.tap();
    const action = settings.locator(`[data-settings-section="${section}"]`)
        .getByRole('button', { name: actionName, exact: true });
    await expect(action.locator(`svg.settings-action-icon.lucide-${iconName}`)).toBeVisible();
    await action.tap();
    const heading = page.getByRole('heading', { name: headingName, exact: true });
    const modal = page.locator('.app-modal.dialog-harmonized').filter({ has: heading });
    await expect(modal).toBeVisible({ timeout: 15000 });
    await expect(settings).toBeHidden();
    await expectModalTitleIcon(modal, iconName);
    return { modal, heading };
}

async function expectSettingsChildColors(modal: Locator, heading: Locator, surface: RGB, monochrome: boolean, label: string) {
    const panel = modal.locator(':scope > div').filter({ has: heading });
    await expect(panel).toHaveClass(/\bmodal-size-large\b/);
    await expect.poll(async () => (await renderedColors(panel)).background, { message: `${label} panel background` }).toEqual(surface);
    await expectReadable(heading, `${label} heading`, monochrome);
}

async function closeSettingsChild(modal: Locator, settings: Locator) {
    const close = modal.getByRole('button', { name: 'إغلاق', exact: true });
    await expect(close).toHaveClass(/\bmodal-standard-close\b/);
    await close.tap();
    await expect(modal).toHaveCount(0);
    await expect(settings).toBeVisible();
}

test('the verse bookmark persists and the notes icon matches Settings', async ({ page, baseURL }) => {
    test.setTimeout(90000);
    await openReader(page, baseURL, 'wheat-paper');
    const marker = page.locator('.swiper-slide-active .ayah-separator-container[data-surah="2"][data-ayah="17"]');
    const bookmark = page.locator('[data-ayah-bookmark]');
    const savedBookmark = () => page.evaluate(() => {
        const saved = JSON.parse(localStorage.getItem('quran_verse_bookmarks') || '[]');
        return saved.find((item: { id: string }) => item.id === '4-2-17') || null;
    });

    await marker.tap();
    await expect(bookmark).toHaveAccessibleName('إضافة مرجعية');
    await expect(bookmark).toBeInViewport({ ratio: 1 });
    await bookmark.tap();
    await expect(bookmark).toHaveCount(0);
    await expect.poll(savedBookmark).toMatchObject({ id: '4-2-17', page: 4, ayahNumber: 17 });

    await marker.tap();
    await expect(bookmark).toHaveAccessibleName('إزالة المرجعية');
    await expect(bookmark).toBeInViewport({ ratio: 1 });
    await bookmark.tap();
    await expect(bookmark).toHaveCount(0);
    await expect.poll(savedBookmark).toBeNull();

    const settings = await openSettings(page);
    await settings.locator('[data-settings-section-button="tools"]').tap();
    const settingsNote = settings.getByRole('button', { name: 'ملاحظاتي', exact: true });
    const noteGlyph = (scope: Locator) => scope.locator('svg.lucide-sticky-note').innerHTML();
    const glyph = await noteGlyph(settingsNote);
    await settingsNote.tap();
    const library = page.locator('[data-notes-library]');
    await expectModalTitleIcon(library, 'sticky-note');
    expect(await noteGlyph(library.locator('.modal-title-icon'))).toBe(glyph);
    await library.getByRole('button', { name: 'إغلاق', exact: true }).tap();
    await settings.getByRole('button', { name: 'إغلاق', exact: true }).tap();

    await marker.tap();
    const ayahNote = page.getByRole('button', { name: 'ملاحظاتي', exact: true });
    expect(await noteGlyph(ayahNote)).toBe(glyph);
    await ayahNote.tap();
    const note = page.locator('[data-ayah-tools="notes"]');
    await expectModalTitleIcon(note, 'sticky-note');
    expect(await noteGlyph(note.locator('.modal-title-icon'))).toBe(glyph);
});

for (const { id, dark, monochrome } of themes) {
    test(`${id} harmonizes dialog colors while preserving the Settings, similarities and ayah flows`, async ({ page, baseURL }) => {
        test.setTimeout(120000);
        await openReader(page, baseURL, id);
        const storedGesture = () => page.evaluate(() =>
            JSON.parse(localStorage.getItem('quran_app_settings') || '{}').gesturePinchZoom);
        const settings = await openSettings(page);
        const settingsPanel = settings.locator('.settings-window');
        await expect(settingsPanel).toHaveClass(/\bmodal-size-large\b/);
        await expect.poll(() => settingsPanel.evaluate(element => Boolean(element.closest('.dialog-harmonized')))).toBe(true);
        const { background: canvas } = await renderedColors(settingsPanel);
        const { background: surface } = await renderedColors(settings.locator('[data-settings-section-button="appearance"]'));
        expect(luminance(canvas) < 0.25).toBe(dark);
        expect(luminance(surface) < 0.25).toBe(dark);
        if (monochrome) expect(grayscale(canvas)).toBe(true);
        if (id === 'wheat-paper') {
            const accent = settings.locator('.settings-heading-icon');
            expect((await renderedColors(accent)).foreground).toEqual([119, 52, 12]);
            await expectReadable(accent, 'Wheat Paper Settings accent', false);
        }

        const reading = settings.locator('[data-settings-section="reading"]');
        const readingSection = settings.locator('[data-settings-section-button="reading"]');
        const { background: collapsed } = await renderedColors(readingSection);
        await readingSection.tap();
        await expect(readingSection).toHaveAttribute('aria-expanded', 'true');
        const { background: expandedHeader } = await renderedColors(readingSection);
        const { background: expandedBody } = await renderedColors(reading);
        const tintStrength = (color: RGB) => Math.max(...color.map((channel, index) => Math.abs(channel - collapsed[index])));
        expect(tintStrength(expandedBody)).toBeGreaterThan(0);
        expect(tintStrength(expandedBody)).toBeLessThan(tintStrength(expandedHeader));
        if (monochrome) expect(grayscale(expandedBody)).toBe(true);
        await expectReadable(readingSection.locator('.settings-section-copy strong'), 'Expanded section title', monochrome);
        await expectReadable(readingSection.locator('.settings-section-copy small'), 'Expanded section description', monochrome);
        await expectReadable(reading.locator('[data-verse-display-options] summary'),
            'Settings Reading options', monochrome);
        const gesture = reading.getByRole('checkbox', { name: 'سحب بإصبعين لتكبير الخط', exact: true });
        const gestureGroup = reading.locator('summary').filter({ hasText: /إيماءات اللمس/ });
        await gestureGroup.tap();
        await expect(gesture).not.toBeChecked();
        await gesture.setChecked(true);
        expect(await storedGesture()).toBe(false);

        const { modal: similarities, heading: similaritiesHeading } = await openSettingsChild(
            page, settings, 'tools', 'دليل المتشابهات', 'دليل المتشابهات', 'book-open',
        );
        const similaritiesPanel = similarities.locator('.app-modal-panel');
        expect((await renderedColors(similaritiesPanel)).background).toEqual(surface);
        await expectReadable(similaritiesHeading, 'Similar verses heading', monochrome);
        const outside = similarities.getByRole('button', { name: /خارج السورة/ });
        await outside.tap();
        await expect(outside).toHaveAttribute('aria-pressed', 'true');
        await expectReadable(outside, 'Selected similarities tab', monochrome);
        const search = similarities.getByPlaceholder(/بحث في السورة/);
        await search.fill('البقرة');
        await expect(search).toHaveValue('البقرة');
        await similarities.getByRole('button', { name: 'إغلاق', exact: true }).tap();
        await expect(similaritiesHeading).toHaveCount(0);
        await expect(settings).toBeVisible();
        await expect(readingSection).toHaveAttribute('aria-expanded', 'false');
        expect((await renderedColors(readingSection)).background).toEqual(collapsed);

        await readingSection.tap();
        await gestureGroup.tap();
        await expect(gesture).toBeChecked();
        const save = settings.locator('[data-settings-actions]').getByRole('button', { name: 'حفظ', exact: true });
        await expectReadable(save, 'Settings Save action', monochrome);
        await save.tap();
        await expect(settings).toHaveCount(0);
        await expect.poll(storedGesture).toBe(true);

        const marker = page.locator('.swiper-slide-active .ayah-separator-container[data-surah="2"][data-ayah="17"]');
        const ayah = page.locator('.app-modal.dialog-harmonized')
            .filter({ has: page.locator('button[data-rating="medium"]') });
        await marker.tap();
        await expect(ayah).toBeVisible({ timeout: 15000 });
        await expectModalTitleIcon(ayah, 'list-checks');
        const ayahPanel = ayah.locator(':scope > div').first();
        await expect(ayahPanel).toHaveClass(/\bmodal-size-small\b/);
        expect((await renderedColors(ayahPanel)).background).toEqual(surface);
        await expectReadable(ayah.getByText('تقييم الحفظ', { exact: true }), 'Ayah neutral subtitle', monochrome);
        const primary = ayah.locator('.dialog-action--primary');
        await expect(primary).toHaveCount(1);
        await expect(primary).toHaveAccessibleName(/تلاوة الآية/);
        await expect(primary.locator('svg.lucide-play')).toBeVisible();
        await expectReadable(primary, 'Ayah recitation action', monochrome);
        await expect(ayah.getByRole('button', { name: 'متوسط', exact: true })).toHaveAttribute('aria-pressed', 'true');
        await expect(ayah.locator('button[data-rating][aria-pressed="true"]')).toHaveCount(1);
        await ayah.getByRole('button', { name: 'جيد', exact: true }).tap();
        await expect(ayah).toHaveCount(0);
        await marker.tap();
        await expect(ayah.getByRole('button', { name: 'جيد', exact: true })).toHaveAttribute('aria-pressed', 'true');
    });

    test(`${id} harmonizes reminders, incoming notifications and download dialogs opened from Settings`, async ({ page, baseURL }) => {
        test.setTimeout(120000);
        await page.addInitScript(() => {
            localStorage.setItem('quran_in_app_notifications', JSON.stringify([{
                id: 'sample-review-notification', type: 'info', isRead: true, createdAt: Date.now(),
                title: 'موعد المراجعة', message: 'حان وقت مراجعة الورد',
            }]));
        });
        await openReader(page, baseURL, id);
        const settings = await openSettings(page);
        const { background: surface } = await renderedColors(settings.locator('[data-settings-section-button="appearance"]'));

        await test.step('Reminders list and form', async () => {
            const { modal, heading } = await openSettingsChild(page, settings, 'notifications', 'التذكيرات', 'إدارة التذكيرات', 'alarm-clock');
            await expectSettingsChildColors(modal, heading, surface, monochrome, 'Reminders');
            const defaultReminder = modal.getByRole('heading', { name: 'الكهف', exact: true });
            await expectReadable(defaultReminder, 'Reminder entry title', monochrome);
            const add = modal.getByRole('button', { name: 'إضافة تذكير', exact: true }).filter({ hasText: 'إضافة تذكير' });
            await expectReadable(add, 'Add reminder action', monochrome);
            await add.tap();
            const surah = modal.getByRole('button', { name: 'سورة', exact: true });
            await surah.tap();
            await expect(surah).toHaveAttribute('aria-pressed', 'true');
            await expectReadable(surah, 'Selected reminder category', monochrome);
            await modal.getByRole('button', { name: 'عام', exact: true }).tap();
            const name = modal.getByPlaceholder('مثال: قراءة الورد اليومي');
            await name.fill('ورد المراجعة');
            await expect(name).toHaveValue('ورد المراجعة');
            await expectReadable(name, 'Reminder name input', monochrome);
            await modal.getByRole('button', { name: 'إلغاء', exact: true }).tap();
            await expect(defaultReminder).toBeVisible();
            await closeSettingsChild(modal, settings);
        });

        await test.step('Incoming notification center', async () => {
            const { modal, heading } = await openSettingsChild(page, settings, 'notifications', 'مركز الإشعارات', /^الإشعارات(?:\s|$)/, 'inbox');
            await expectSettingsChildColors(modal, heading, surface, monochrome, 'Notifications');
            await expectReadable(modal.getByText('حان وقت مراجعة الورد', { exact: true }), 'Notification message', monochrome);
            const deleteNotification = modal.getByRole('button', { name: 'حذف', exact: true });
            await expectReadable(deleteNotification.locator('[data-delete-icon]'), 'Notification Delete icon', monochrome);
            await deleteNotification.tap();
            await expectReadable(modal.getByText('ستظهر إشعاراتك هنا', { exact: true }), 'Notifications empty-state description', monochrome);
            await closeSettingsChild(modal, settings);
        });

        await test.step('Recitation and word audio downloads', async () => {
            const { modal, heading } = await openSettingsChild(page, settings, 'audio', 'تحميل الصوتيات (اختياري)', 'إدارة التحميلات', 'volume-2');
            await expectSettingsChildColors(modal, heading, surface, monochrome, 'Audio downloads');
            await expectReadable(modal.getByText('حفظ الملفات للعمل بدون إنترنت', { exact: true }), 'Audio downloads description', monochrome);
            await expectReadable(modal.getByRole('combobox', { name: 'اختر القارئ' }), 'Reciter selector', monochrome);
            const recitations = modal.getByRole('button', { name: 'التلاوات الكاملة', exact: true });
            const words = modal.getByRole('button', { name: 'صوت الكلمات', exact: true });
            await expect(recitations).toHaveAttribute('aria-pressed', 'true');
            await words.tap();
            await expect(words).toHaveAttribute('aria-pressed', 'true');
            await expect(recitations).toHaveAttribute('aria-pressed', 'false');
            await expectReadable(words, 'Selected word audio downloads', monochrome);
            await expect(modal.getByText('الفاتحة', { exact: true })).toBeVisible();
            await closeSettingsChild(modal, settings);
        });

        await test.step('Translation downloads', async () => {
            const title = 'تحميل الترجمة ومعاني الكلمات';
            const { modal, heading } = await openSettingsChild(page, settings, 'audio', title, title, 'globe');
            await expectSettingsChildColors(modal, heading, surface, monochrome, 'Translation and word meanings');
            await expectReadable(modal.getByText(/^أساسي - مدمج/), 'Bundled Arabic word meanings description', monochrome);
            await closeSettingsChild(modal, settings);
        });
    });
}

test('search and the reading index share the large preset and both surah rating entry points use the small preset', async ({ page, baseURL }) => {
    test.setTimeout(120000);
    await openReader(page, baseURL, 'wheat-paper');

    const dock = await openReadingMore(page);
    await dock.locator('[data-reading-action="search"]').tap();
    const search = page.locator('[data-search-panel]');
    await expect(search).toHaveClass(/\bmodal-size-large\b/);
    await expect.poll(async () => (await search.boundingBox())?.y).toBeCloseTo(16, 0);
    const searchBounds = (await search.boundingBox())!;
    await search.getByRole('button', { name: 'إغلاق', exact: true }).tap();
    await expect(search).toHaveCount(0);

    await expect.poll(() => dock.evaluate(element => {
        if (element.getAttribute('data-controls-visible') === 'true') return true;
        document.querySelector('main')?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
        return false;
    }), { timeout: 15000 }).toBe(true);
    const indexAction = dock.locator('[data-reading-action="index"]');
    await expect(indexAction.locator('svg.lucide-book-open-text')).toBeVisible();
    await indexAction.tap();
    const index = page.locator('[data-reading-index]');
    await expect(index.getByRole('heading', { name: 'الفهرس' })).toBeVisible();
    await expect(index).toHaveClass(/\bmodal-size-large\b/);
    await expect.poll(async () => {
        const bounds = await index.boundingBox();
        if (!bounds) return Infinity;
        return Math.max(...(['x', 'y', 'width', 'height'] as const).map(key => Math.abs(bounds[key] - searchBounds[key])));
    }).toBeLessThan(1);
    await expectModalTitleIcon(index, 'book-open-text');
    await index.getByRole('button', { name: /سورة الفاتحة/ }).tap();
    await expect(index).toHaveCount(0);

    const ratingHeading = page.getByRole('heading', { name: 'تقييم السورة الفاتحة', exact: true });
    const rating = page.locator('.app-modal.dialog-harmonized').filter({ has: ratingHeading });
    await page.locator('.swiper-slide-active [data-mushaf-tour="surah-name"]').tap();
    await expect(rating).toBeVisible();
    await expect(rating.locator('.modal-size-small')).toBeVisible();
    await expectModalTitleIcon(rating, 'chart-column');
    await rating.getByRole('button', { name: 'إغلاق', exact: true }).tap();
    await expect(rating).toHaveCount(0);

    const settings = await openSettings(page);
    const { modal: stats } = await openSettingsChild(
        page, settings, 'tools', 'قوة الحفظ', 'إحصائيات قوة الحفظ', 'chart-column',
    );
    await stats.getByRole('button', { name: /^تقييم السورة\./ }).first().tap();
    await expect(rating).toBeVisible();
    await expectModalTitleIcon(rating, 'chart-column');
    await rating.getByRole('button', { name: 'إغلاق', exact: true }).tap();
    await closeSettingsChild(stats, settings);
});
