import { expect, test, type Locator, type Page } from '@playwright/test';

test.use({
    viewport: { width: 390, height: 780 },
    hasTouch: true,
    isMobile: true,
    contextOptions: { reducedMotion: 'reduce' },
    serviceWorkers: 'block',
    actionTimeout: 15000,
});

const sectionIds = ['tools', 'appearance', 'notifications', 'audio', 'reading', 'help', 'about'] as const;
type Section = typeof sectionIds[number];
const sectionButton = (settings: Locator, section: Section) => settings.locator(`[data-settings-section-button="${section}"]`);
const sectionContent = (settings: Locator, section: Section) => settings.locator(`[data-settings-section="${section}"]`);
const pinchControl = (settings: Locator) =>
    sectionContent(settings, 'reading').getByRole('checkbox', { name: 'سحب بإصبعين لتكبير الخط', exact: true });

async function openReader(page: Page, baseURL?: string) {
    await page.addInitScript(() => {
        localStorage.setItem('hasSeenTour', 'true');
        localStorage.setItem('quran_language_selected', 'true');
        localStorage.setItem('quran_last_page', '4');
        localStorage.setItem('prayer_mode_migrated', '1');
        if (!localStorage.getItem('quran_app_settings')) {
            localStorage.setItem('quran_app_settings', JSON.stringify({
                language: 'ar', theme: 'classic-mushaf', prayerMode: false, gesturePinchZoom: false,
            }));
        }
        localStorage.setItem('mushaf_measurement_choice_v1', JSON.stringify({ version: 1, age: 'unknown', allowed: false }));
    });
    const appURL = process.env.READING_CONTROLS_APP_URL || baseURL || 'http://127.0.0.1:5180';
    const origin = new URL(appURL).origin;
    await page.route(/^https?:\/\//, route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
    await page.goto(appURL, { waitUntil: 'domcontentloaded' });
    await expect(page.locator('.swiper-slide-active .mushaf-page-qpc [data-word-surah]').first()).toBeVisible({ timeout: 30000 });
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

async function expandSection(settings: Locator, section: Section) {
    const button = sectionButton(settings, section);
    await button.tap();
    await expect(button).toHaveAttribute('aria-expanded', 'true');
    await expect(sectionContent(settings, section)).toBeVisible();
}

async function showPinchControl(settings: Locator) {
    const control = pinchControl(settings);
    const gestureGroup = sectionContent(settings, 'reading').locator('summary').filter({ hasText: /إيماءات اللمس/ });
    if (!await control.isVisible()) await gestureGroup.tap();
    await expect(control).toBeVisible();
    return control;
}

test('mobile Settings opens at its compact menu and expands one section in place', async ({ page, baseURL }) => {
    test.setTimeout(90000);
    await openReader(page, baseURL);
    const settings = await openSettings(page);
    const scroll = settings.locator('[data-settings-scroll]');
    await expect(scroll).toHaveJSProperty('scrollTop', 0, { timeout: 15000 });
    await expect.poll(() => settings.locator('[data-settings-section-button]').evaluateAll(buttons =>
        buttons.map(button => button.getAttribute('data-settings-section-button'))), { timeout: 15000 }).toEqual([...sectionIds]);
    await expect(settings.locator('[data-settings-section-button] strong')).toHaveText([
        'أدوات المراجعة',
        'المظهر واللغة',
        'التذكير والإشعارات',
        'الصوت والتنزيل',
        'القراءة وأدواتها',
        'المساعدة التعليمية',
        'عن التطبيق',
    ]);
    await expect(settings.locator('[data-settings-section-button][aria-expanded="true"]')).toHaveCount(0);
    await expect(settings.getByRole('button', { name: 'الفهرس', exact: true })).toHaveCount(0);
    await expect(settings.getByRole('button', { name: 'وضع الصلاة', exact: true })).toHaveCount(0);
    await expect(settings.locator('[data-settings-actions]')).toBeHidden();

    let previous: Section | undefined;
    for (const section of sectionIds) {
        await expandSection(settings, section);
        await expect(settings.locator('[data-settings-section-button][aria-expanded="true"]')).toHaveCount(1);
        if (previous) {
            await expect(sectionButton(settings, previous)).toHaveAttribute('aria-expanded', 'false');
            await expect(sectionContent(settings, previous)).toBeHidden();
        }
        previous = section;
    }
    await sectionButton(settings, 'about').tap();
    await expect(sectionButton(settings, 'about')).toHaveAttribute('aria-expanded', 'false');
    await expect(sectionContent(settings, 'about')).toBeHidden();
});

test('a Reading draft survives accordion changes and can be saved from Help', async ({ page, baseURL }) => {
    test.setTimeout(90000);
    await openReader(page, baseURL);
    const savedPinchGesture = () => page.evaluate(() => JSON.parse(localStorage.getItem('quran_app_settings') || '{}').gesturePinchZoom);
    const settings = await openSettings(page);
    const actions = settings.locator('[data-settings-actions]');

    await expandSection(settings, 'reading');
    const gesture = await showPinchControl(settings);
    await expect(gesture).not.toBeChecked();
    await gesture.setChecked(true);
    await expect(actions).toBeVisible();
    expect(await savedPinchGesture()).toBe(false);

    await expandSection(settings, 'help');
    await expect(sectionContent(settings, 'reading')).toBeHidden();
    await expect(sectionContent(settings, 'help').getByRole('button', { name: 'جولة افتراضية للشرح', exact: true })).toBeVisible();
    await expect(actions).toBeVisible();

    await expandSection(settings, 'reading');
    await expect(await showPinchControl(settings)).toBeChecked();
    await expandSection(settings, 'help');
    const save = actions.getByRole('button', { name: /^حفظ(?: التغييرات)?$/ });
    await expect(save).toBeVisible();
    await save.tap();
    await expect(settings).toHaveCount(0);
    await expect.poll(savedPinchGesture).toBe(true);

    const reopened = await openSettings(page);
    await expect(reopened.locator('[data-settings-actions]')).toBeHidden();
    await expandSection(reopened, 'reading');
    await expect(await showPinchControl(reopened)).toBeChecked();
});

test('platform Back collapses the active section and protects a draft until discard is confirmed', async ({ page, baseURL }) => {
    test.setTimeout(90000);
    await openReader(page, baseURL);
    const settings = await openSettings(page);
    const actions = settings.locator('[data-settings-actions]');
    const confirmation = page.locator('[data-settings-confirm]');
    const platformBack = () => page.evaluate(() => {
        window.dispatchEvent(new CustomEvent('backButtonCloseModal', { detail: { modalType: 'settings' } }));
    });
    await expandSection(settings, 'reading');
    const gesture = await showPinchControl(settings);
    await gesture.setChecked(true);
    await expect(actions).toBeVisible();

    await platformBack();
    await expect(sectionButton(settings, 'reading')).toHaveAttribute('aria-expanded', 'false');
    await expect(actions).toBeVisible();
    await expect(confirmation).toBeHidden();

    await platformBack();
    await expect(confirmation).toBeVisible();
    await expect(confirmation).toHaveClass(/\bmodal-size-small\b/);
    const confirmationClose = confirmation.getByRole('button', { name: 'إغلاق', exact: true });
    await expect(confirmationClose).toHaveCount(1);
    await expect(confirmationClose).toHaveClass(/\bmodal-standard-close\b/);
    await confirmationClose.tap();
    await expect(confirmation).toBeHidden();
    await expect(actions).toBeVisible();

    await platformBack();
    await expect(confirmation).toBeVisible();
    await confirmation.getByRole('button', { name: 'متابعة التعديل', exact: true }).tap();
    await expect(confirmation).toBeHidden();
    await expandSection(settings, 'reading');
    await expect(await showPinchControl(settings)).toBeChecked();

    await settings.getByRole('button', { name: 'إغلاق', exact: true }).tap();
    await expect(confirmation).toBeVisible();
    await confirmation.getByRole('button', { name: 'تجاهل', exact: true }).tap();
    await expect(settings).toHaveCount(0);
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('quran_app_settings') || '{}').gesturePinchZoom)).toBe(false);
});
