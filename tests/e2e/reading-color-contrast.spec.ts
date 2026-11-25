import { expect, test, type Locator, type Page } from '@playwright/test';
import { THEMES } from '../../constants/themes';

test.use({
    viewport: { width: 390, height: 780 },
    hasTouch: true,
    isMobile: true,
    contextOptions: { reducedMotion: 'reduce' },
    serviceWorkers: 'block',
    actionTimeout: 15000,
});

interface Palette {
    id: string;
    background?: string;
    text?: string;
    accent?: string;
}

const revisedPalettes: Palette[] = [
    { id: 'slate-gray', background: '#354454' },
    { id: 'wheat-paper', accent: '#77340C' },
    { id: 'calm-peach', accent: '#8B300E' },
    { id: 'morning-sun', text: '#344950', accent: '#0A5870' },
];
const highContrast = { id: 'high-contrast', background: '#FFFFFF', text: '#1A1A1A', accent: '#252525' };
const monochromeRatings = [
    { ayah: 17, rating: 'weak', label: 'ضعيف', dash: '2 7' },
    { ayah: 18, rating: 'medium', label: 'متوسط', dash: '12 8' },
    { ayah: 19, rating: 'good', label: 'جيد', dash: null },
] as const;
const reader = (page: Page) => page.locator('.swiper-slide-active .mushaf-page-qpc');
const readerWord = (page: Page) => reader(page).locator('[data-word-surah]').first();
const savedTheme = (page: Page) =>
    page.evaluate(() => JSON.parse(localStorage.getItem('quran_app_settings') || '{}').theme);

function rgb(hex: string) {
    const channels = [1, 3, 5].map(start => parseInt(hex.slice(start, start + 2), 16));
    return `rgb(${channels.join(', ')})`;
}

async function openReader(page: Page, baseURL: string | undefined, theme: string) {
    await page.addInitScript(initialTheme => {
        localStorage.setItem('hasSeenTour', 'true');
        localStorage.setItem('quran_language_selected', 'true');
        localStorage.setItem('quran_last_page', '4');
        localStorage.setItem('prayer_mode_migrated', '1');
        if (!localStorage.getItem('quran_app_settings')) {
            localStorage.setItem('quran_app_settings', JSON.stringify({
                language: 'ar', theme: initialTheme, prayerMode: false,
            }));
        }
        localStorage.setItem('mushaf_measurement_choice_v1', JSON.stringify({ version: 1, age: 'unknown', allowed: false }));
    }, theme);
    const appURL = process.env.READING_CONTROLS_APP_URL || baseURL || 'http://127.0.0.1:5180';
    const origin = new URL(appURL).origin;
    await page.route(/^https?:\/\//, route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
    await page.goto(appURL, { waitUntil: 'domcontentloaded' });
    await expect(readerWord(page)).toBeVisible({ timeout: 30000 });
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

async function expectPickerFits(picker: Locator, minimumSwatchHeight?: number) {
    await expect(picker.locator('..')).toHaveClass(/\bapp-modal--notes-aligned\b/);
    await expect.poll(() => picker.evaluate(panel => {
        const { y, height } = panel.getBoundingClientRect();
        const available = innerHeight - 32;
        const referenceTop = 16 + Math.max(0, Math.min((available - 344) / 2, available - height));
        return Math.abs(y - referenceTop);
    })).toBeLessThan(1);
    await expect.poll(() => picker.evaluate(panel => {
        const overlay = panel.closest('.app-modal')!;
        return [panel, overlay].map(element => ({
            horizontalOverflow: element.scrollWidth - element.clientWidth,
            verticalOverflow: element.scrollHeight - element.clientHeight,
        }));
    }), { timeout: 15000, message: 'The color picker and backdrop fit without scrollbar overflow' }).toEqual([
        { horizontalOverflow: 0, verticalOverflow: 0 },
        { horizontalOverflow: 0, verticalOverflow: 0 },
    ]);
    const content = picker.locator('button, [data-theme-preview]');
    for (const element of await content.all()) {
        await expect(element).toBeInViewport({ ratio: 1 });
    }
    const shortcuts = picker.locator('.color-picker-shortcut');
    await expect(shortcuts).toHaveText(['نهاري', 'ليلي', 'وضوح أعلى']);
    const modes = await shortcuts.evaluateAll(elements => elements.map(element => {
        const { x, y, width } = element.getBoundingClientRect();
        return { x, y, width };
    }));
    for (const [index, mode] of modes.entries()) {
        expect(mode.y).toBeCloseTo(modes[0].y, 0);
        expect(mode.width).toBeCloseTo(modes[0].width, 0);
        if (index > 0) expect(mode.x + mode.width).toBeLessThanOrEqual(modes[index - 1].x + 1);
    }

    if (minimumSwatchHeight !== undefined) {
        const swatches = await picker.locator('.color-picker-swatch').evaluateAll(elements => elements.map(element => {
            const { y, width, height } = element.getBoundingClientRect();
            return { y, width, height };
        }));
        const rowCounts = new Map<number, number>();
        for (const { y, width, height } of swatches) {
            expect(width).toBeGreaterThanOrEqual(44);
            expect(height).toBeGreaterThanOrEqual(minimumSwatchHeight);
            const rowTop = Math.round(y);
            rowCounts.set(rowTop, (rowCounts.get(rowTop) ?? 0) + 1);
        }
        expect([...rowCounts.values()]).toEqual([5, 5, 4]);
    }
}

async function expectAppliedPalette(page: Page, { id, background, text, accent }: Palette) {
    await expect(readerWord(page)).toBeVisible({ timeout: 30000 });
    await expect.poll(() => savedTheme(page)).toBe(id);
    if (background) {
        await expect(page.locator('body')).toHaveCSS('background-color', rgb(background));
        await expect(reader(page)).toHaveCSS('background-color', rgb(background));
    }
    if (text) await expect(reader(page)).toHaveCSS('color', rgb(text));
    if (accent) await expect(reader(page).locator('.page-header')).toHaveCSS('color', rgb(accent));
}

test('saved reading themes retain their IDs and render the corrected palette colors', async ({ page, baseURL }) => {
    test.setTimeout(120000);
    const [first, ...remaining] = revisedPalettes;
    await openReader(page, baseURL, first.id);
    await expectAppliedPalette(page, first);
    for (const palette of remaining) {
        await page.evaluate(theme => {
            const settings = JSON.parse(localStorage.getItem('quran_app_settings') || '{}');
            localStorage.setItem('quran_app_settings', JSON.stringify({ ...settings, theme }));
        }, palette.id);
        await page.reload({ waitUntil: 'domcontentloaded' });
        await expectAppliedPalette(page, palette);
    }
});

test('the color picker preview fits short phones and only Apply saves the selected theme', async ({ page, baseURL }) => {
    test.setTimeout(120000);
    const phone = { width: 384, height: 832 };
    const classic = { id: 'classic-mushaf', background: '#FDFBF7', text: '#1E293B', accent: '#B45309' };
    const slate = { id: 'slate-gray', background: '#354454', text: '#FFFFFF', accent: '#FDE047' };
    const morning = { id: 'morning-sun', background: '#FDF6E3', text: '#344950', accent: '#0A5870' };
    await page.setViewportSize(phone);
    await openReader(page, baseURL, classic.id);

    await reader(page).locator('.ayah-separator-container[data-surah="2"][data-ayah="17"]').tap();
    const ayahOptions = page.locator('.app-modal--notes-aligned > .modal-size-small');
    await ayahOptions.getByRole('button', { name: 'ملاحظاتي', exact: true }).tap();
    const notes = page.locator('[data-ayah-tools="notes"]');
    await expect(notes.getByRole('textbox')).toBeEnabled();
    const notesTop = (await notes.locator('section').boundingBox())!.y;
    const expectAtNotesTop = (panel: Locator) => expect.poll(async () =>
        Math.abs(((await panel.boundingBox())?.y ?? Infinity) - notesTop),
    { message: 'Opening top edge matches the resting Ayah Notes window' }).toBeLessThanOrEqual(1);
    await notes.getByRole('button', { name: 'إغلاق', exact: true }).tap();
    await expectAtNotesTop(ayahOptions);
    await ayahOptions.getByRole('button', { name: 'إغلاق', exact: true }).tap();

    const settings = await openSettings(page);
    await settings.locator('[data-settings-section-button="tools"]').tap();
    await settings.getByRole('button', { name: 'حاسبة الآيات', exact: true }).tap();
    const calculator = page.locator('[data-verse-calculator]');
    await expectAtNotesTop(calculator);
    await calculator.getByRole('button', { name: 'إغلاق', exact: true }).tap();

    const appearance = settings.locator('[data-settings-section-button="appearance"]');
    await appearance.tap();
    const picker = page.locator('[data-color-picker]');
    const trigger = settings.getByRole('button', { name: /اختر نمط الألوان/ });
    const close = picker.getByRole('button', { name: 'إغلاق', exact: true });
    const apply = picker.locator('[data-apply-color-theme]');
    const choice = (id: string) => picker.locator(`[data-theme-choice="${id}"]`);
    const actions = settings.locator('[data-settings-actions]');
    const expectPreview = async ({ background, text, accent }: typeof classic) => {
        await expect(picker.locator('[data-theme-preview]')).toHaveCSS('background-color', rgb(background));
        await expect(picker.locator('[data-theme-preview-verse]')).toHaveCSS('color', rgb(text));
        await expect(picker.locator('[data-theme-preview-marker]')).toHaveCSS('color', rgb(accent));
    };

    await trigger.tap();
    await expect(picker).toBeVisible();
    await expect(picker.locator('[data-theme-choice]')).toHaveCount(THEMES.length);
    await expect(apply).toHaveAccessibleName('تطبيق');
    await expectPreview(classic);
    await expectPickerFits(picker, 50);
    await expectAtNotesTop(picker);
    const naturalHeight = (await picker.boundingBox())!.height;
    await page.setViewportSize({ width: 384, height: 932 });
    await expectPickerFits(picker, 50);
    expect((await picker.boundingBox())!.height).toBeCloseTo(naturalHeight, 0);
    await page.setViewportSize({ width: 640, height: 360 });
    await expectPickerFits(picker);
    await page.setViewportSize({ width: 320, height: 400 });
    await expectPickerFits(picker, 44);
    await picker.getByRole('button', { name: 'وضوح أعلى', exact: true }).tap();
    await expect(choice(highContrast.id)).toHaveAttribute('aria-pressed', 'true');
    await expectPreview(highContrast);
    await choice(slate.id).tap();
    await expect(choice(slate.id)).toHaveAttribute('aria-pressed', 'true');
    await expectPreview(slate);
    await expectPickerFits(picker, 44);
    expect(await savedTheme(page)).toBe(classic.id);
    await expect(reader(page)).toHaveCSS('background-color', rgb(classic.background));
    await close.tap();
    await expect(picker).toHaveCount(0);
    await expect(actions).toHaveCount(0);
    expect(await savedTheme(page)).toBe(classic.id);

    await page.setViewportSize(phone);
    await trigger.tap();
    await expectPreview(classic);
    await choice(slate.id).tap();
    await apply.tap();
    await expect(picker).toHaveCount(0);
    await expectAppliedPalette(page, slate);
    await expect(appearance).toHaveAttribute('aria-expanded', 'true');
    await expect(actions).toHaveCount(0);

    const reading = settings.locator('[data-settings-section-button="reading"]');
    const gestures = settings.locator('[data-settings-section="reading"] summary').filter({ hasText: /إيماءات اللمس/ });
    const pinch = settings.getByRole('checkbox', { name: 'سحب بإصبعين لتكبير الخط', exact: true });
    const storedGesture = () => page.evaluate(() => JSON.parse(localStorage.getItem('quran_app_settings') || '{}').gesturePinchZoom);
    await reading.tap();
    await gestures.tap();
    const originalGesture = await storedGesture();
    const draftGesture = !(await pinch.isChecked());
    await pinch.setChecked(draftGesture);
    await expect(actions).toBeVisible();

    await appearance.tap();
    await trigger.tap();
    await choice(morning.id).tap();
    await apply.tap();
    await expectAppliedPalette(page, morning);
    expect(await storedGesture()).toBe(originalGesture);
    await expect(actions).toBeVisible();
    await reading.tap();
    await gestures.tap();
    expect(await pinch.isChecked()).toBe(draftGesture);
    await actions.getByRole('button', { name: 'حفظ', exact: true }).tap();
    await expect(settings).toHaveCount(0);
    await expect.poll(storedGesture).toBe(draftGesture);
    await expectAppliedPalette(page, morning);
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expectAppliedPalette(page, morning);
});

test('Appearance previews high contrast and Save applies it to the reader across reloads', async ({ page, baseURL }) => {
    test.setTimeout(90000);
    await page.addInitScript(ratings => {
        localStorage.setItem('quran_memorization_ratings', JSON.stringify(ratings.map(({ ayah, rating }) =>
            ({ ayahId: `2-${ayah}`, rating, timestamp: 1 }))));
    }, monochromeRatings);
    await openReader(page, baseURL, 'classic-mushaf');
    const settings = await openSettings(page);
    await settings.locator('[data-settings-section-button="appearance"]').tap();
    const appearance = settings.locator('[data-settings-section="appearance"]');
    const choice = appearance.locator('[data-reading-high-contrast]');
    await expect(choice).toHaveAccessibleName('وضوح أعلى');
    await expect(choice).toHaveAttribute('aria-pressed', 'false');
    await choice.tap();
    await expect(choice).toHaveAttribute('aria-pressed', 'true');
    await expect(appearance.locator('.settings-theme-sample')).toHaveCSS('background-color', rgb(highContrast.background));
    expect(await savedTheme(page)).toBe('classic-mushaf');

    await settings.locator('[data-settings-actions]').getByRole('button', { name: 'حفظ', exact: true }).tap();
    await expect(settings).toHaveCount(0);
    await expectAppliedPalette(page, highContrast);
    await expect(readerWord(page)).toHaveCSS('color', rgb(highContrast.text));
    for (const { ayah, label, dash } of monochromeRatings) {
        const marker = reader(page).locator(`.ayah-separator-container[data-surah="2"][data-ayah="${ayah}"]`);
        await expect(marker.getByRole('img')).toHaveAccessibleName(new RegExp(label));
        await expect(marker.locator('.ayah-text')).toHaveAttribute('fill', highContrast.accent);
        const ring = marker.locator('.ayah-rating-circle');
        await expect(ring).toHaveAttribute('fill', 'none');
        await expect(ring).toHaveAttribute('stroke', highContrast.accent);
        if (dash) await expect(ring).toHaveAttribute('stroke-dasharray', dash);
        else await expect(ring).not.toHaveAttribute('stroke-dasharray', /.+/);
    }
    await expect(reader(page).locator('.ayah-separator-container[data-surah="2"][data-ayah="20"] .ayah-text'))
        .toHaveAttribute('fill', highContrast.accent);

    await page.reload({ waitUntil: 'domcontentloaded' });
    await expectAppliedPalette(page, highContrast);
    await expect(readerWord(page)).toHaveCSS('color', rgb(highContrast.text));
});
