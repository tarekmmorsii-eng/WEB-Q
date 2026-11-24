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

async function openSettings(page: Page) {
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
    await dock.locator('[data-reading-action="settings-shortcut"]').tap();
    const settings = page.locator('[data-settings-dialog]');
    await expect(settings).toBeVisible({ timeout: 15000 });
    return settings;
}

for (const { id, dark, monochrome } of themes) {
    test(`${id} harmonizes dialog colors while preserving the Settings, similarities and ayah flows`, async ({ page, baseURL }) => {
        test.setTimeout(120000);
        await openReader(page, baseURL, id);
        const storedGesture = () => page.evaluate(() =>
            JSON.parse(localStorage.getItem('quran_app_settings') || '{}').gesturePinchZoom);
        const settings = await openSettings(page);
        const settingsPanel = settings.locator('.settings-window');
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
        await readingSection.tap();
        await expectReadable(reading.locator('[data-verse-display-options] summary'),
            'Settings Reading options', monochrome);
        const gesture = reading.getByRole('checkbox', { name: 'سحب بإصبعين لتكبير الخط', exact: true });
        const gestureGroup = reading.locator('summary').filter({ hasText: /إيماءات اللمس/ });
        await gestureGroup.tap();
        await expect(gesture).not.toBeChecked();
        await gesture.setChecked(true);
        expect(await storedGesture()).toBe(false);

        await settings.locator('[data-settings-section-button="tools"]').tap();
        await settings.getByRole('button', { name: 'دليل المتشابهات', exact: true }).tap();
        const similaritiesHeading = page.getByRole('heading', { name: 'دليل المتشابهات', exact: true });
        const similarities = page.locator('.dialog-harmonized').filter({ has: similaritiesHeading });
        await expect(similaritiesHeading).toBeVisible({ timeout: 15000 });
        await expect(settings).toBeHidden();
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
        const ayahPanel = ayah.locator(':scope > div').first();
        expect((await renderedColors(ayahPanel)).background).toEqual(surface);
        await expectReadable(ayah.getByText('تقييم الحفظ', { exact: true }), 'Ayah neutral subtitle', monochrome);
        const primary = ayah.locator('.dialog-action--primary');
        await expect(primary).toHaveCount(1);
        await expect(primary).toHaveAccessibleName(/تلاوة الآية/);
        await expectReadable(primary, 'Ayah recitation action', monochrome);
        await expect(ayah.getByRole('button', { name: 'متوسط', exact: true })).toHaveAttribute('aria-pressed', 'true');
        await expect(ayah.locator('button[data-rating][aria-pressed="true"]')).toHaveCount(1);
        await ayah.getByRole('button', { name: 'جيد', exact: true }).tap();
        await expect(ayah).toHaveCount(0);
        await marker.tap();
        await expect(ayah.getByRole('button', { name: 'جيد', exact: true })).toHaveAttribute('aria-pressed', 'true');
    });
}
