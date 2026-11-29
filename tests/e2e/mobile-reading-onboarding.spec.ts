import { expect, test, type Locator, type Page } from '@playwright/test';

test.use({
    viewport: { width: 390, height: 780 },
    hasTouch: true,
    isMobile: true,
    reducedMotion: 'reduce',
    serviceWorkers: 'block',
    actionTimeout: 15000,
});

const tour = (page: Page) => page.locator('[data-reading-onboarding]');
const tourNext = (page: Page) => page.locator('[data-reading-onboarding-next]');
const tourBack = (page: Page) => page.locator('[data-reading-onboarding-back]');
const dock = (page: Page) => page.locator('#navigation-bar[data-unified-controls="true"]');
const readingAction = (page: Page, action: string) => dock(page).locator(`[data-reading-action="${action}"]`);
const index = (page: Page) => page.locator('[data-reading-index]');
const mainActions = ['index', 'practice', 'audio', 'more'];
const sample = '[data-reading-onboarding-sample]';
const moreTopics = [
    ['zoom', 6], ['help', 7], ['prayer', 8], ['notifications', 9], ['download', 10],
] as const;
const pageTopics = [
    ['ayah', 11, `${sample} #tour-ayah-number`],
    ['ayah-menu', 11, '[data-reading-onboarding-ayah-menu]'],
    ['surah', 12, `${sample} #tour-surah-name`],
    ['surah-menu', 12, '[data-reading-onboarding-surah-menu]'],
    ['word', 13, `${sample} #tour-word-long-press`],
    ['word-meaning', 13, '[data-reading-onboarding-word-meaning]'],
    ['word-notes', 13, '[data-reading-onboarding-word-notes]'],
] as const;

async function openApp(page: Page, baseURL?: string) {
    const appURL = process.env.READING_CONTROLS_APP_URL || baseURL || 'http://127.0.0.1:5180';
    const origin = new URL(appURL).origin;
    await page.route(/^https?:\/\//, route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
    await page.goto(appURL, { waitUntil: 'domcontentloaded' });
}

async function expectStage(page: Page, stage: string, step: number) {
    await expect(tour(page)).toBeVisible();
    await expect(tour(page)).toHaveAttribute('data-reading-onboarding', stage);
    await expect(tour(page)).toHaveAttribute('data-reading-onboarding-step', String(step));
    await expect(page.locator('#mushaf-controls-header, .driver-popover')).toHaveCount(0);
}

async function nextStage(page: Page, stage: string, step: number, control = tourNext(page)) {
    await control.tap();
    await expectStage(page, stage, step);
}

async function expectMainDock(page: Page) {
    await expect(dock(page)).toHaveAttribute('data-reading-panel', 'main');
    await expect(dock(page)).toHaveAttribute('data-controls-visible', 'true');
    await expect.poll(() => dock(page).locator('[data-reading-action]').evaluateAll(buttons =>
        buttons.map(button => button.getAttribute('data-reading-action'))), { timeout: 15000 }).toEqual(mainActions);
}

async function openMore(page: Page) {
    await expect.poll(() => dock(page).evaluate(element => {
        if (element.getAttribute('data-controls-visible') === 'true') return true;
        document.querySelector('main')?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
        return false;
    }), { timeout: 15000 }).toBe(true);
    await readingAction(page, 'more').dispatchEvent('click');
}

const settingsSection = (settings: Locator, id: 'reading' | 'help') =>
    settings.locator(`[data-settings-section-button="${id}"]`);

async function expandSettingsSection(settings: Locator, id: 'reading' | 'help') {
    const button = settingsSection(settings, id);
    if (await button.getAttribute('aria-expanded') !== 'true') await button.tap();
    await expect(button).toHaveAttribute('aria-expanded', 'true');
}

async function showSettingsGesture(settings: Locator) {
    await expandSettingsSection(settings, 'reading');
    const section = settings.locator('[data-settings-section="reading"]');
    const control = section.getByRole('checkbox', { name: 'سحب بإصبعين لتكبير الخط', exact: true });
    const group = section.locator('summary').filter({ hasText: /إيماءات اللمس/ });
    if (!await control.isVisible()) await group.tap();
    return control;
}

function savedReadingState(page: Page) {
    return page.evaluate(() => ({
        page: localStorage.getItem('quran_last_page'),
        size: localStorage.getItem('quran_reading_font_size'),
        wordReviews: JSON.parse(localStorage.getItem('mushaf-word-review-v1') || '{}') as Record<string, unknown>,
        settings: JSON.parse(localStorage.getItem('quran_app_settings') || '{}') as Record<string, unknown>,
    }));
}

function ayahNotes(page: Page, seedText?: string) {
    return page.evaluate(text => new Promise((resolve, reject) => {
        const open = indexedDB.open('MushafPersonalNotes', 1);
        open.onupgradeneeded = () => open.result.createObjectStore('notes', { keyPath: 'key' });
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
            const db = open.result;
            const transaction = db.transaction('notes', text ? 'readwrite' : 'readonly');
            const notes = transaction.objectStore('notes');
            if (text) notes.put({ key: '2:17', surah: 2, ayah: 17, text, updatedAt: 1 });
            const snapshot = notes.getAll();
            transaction.oncomplete = () => {
                db.close();
                resolve(snapshot.result);
            };
            transaction.onerror = () => {
                db.close();
                reject(transaction.error);
            };
        };
    }), seedText);
}

test('a fresh Arabic reader learns the actual mobile controls and tour completion leaves reading intact', async ({ page, baseURL }) => {
    test.setTimeout(120000);
    const recitationRequests: string[] = [];
    page.on('request', request => {
        if (/everyayah\.com|\.(?:mp3|m4a)(?:[?#]|$)/i.test(request.url())) recitationRequests.push(request.url());
    });

    await openApp(page, baseURL);
    await expect(page.getByRole('heading', { name: 'Choose Your Language' })).toBeVisible({ timeout: 30000 });
    expect(await page.evaluate(() => localStorage.getItem('hasSeenTour'))).toBeNull();
    await page.getByRole('button', { name: /العربية/ }).tap();
    await page.getByRole('button', { name: 'Start Now', exact: true }).tap();
    await page.getByRole('button', { name: 'المتابعة دون موافقة', exact: true }).tap();
    await expect(page.locator('.swiper-slide-active .mushaf-page-qpc [data-word-surah]').first()).toBeVisible({ timeout: 30000 });
    const initial = await savedReadingState(page);
    const welcome = page.locator('[data-tour-welcome]');
    await expect(welcome).toBeVisible();
    await page.evaluate(() => document.documentElement.style.setProperty('--android-navigation-bar-height', '48px'));
    for (const viewport of [{ width: 320, height: 400 }, { width: 640, height: 360 }]) {
        await page.setViewportSize(viewport);
        await expect.poll(() => welcome.evaluate(panel => {
            const overlay = panel.parentElement!;
            const { top, bottom } = panel.getBoundingClientRect();
            const safeBottom = parseFloat(getComputedStyle(overlay).paddingBottom);
            return top >= 15 && bottom <= innerHeight - safeBottom + 1
                && panel.scrollHeight <= panel.clientHeight + 1
                && overlay.scrollHeight <= overlay.clientHeight + 1;
        })).toBe(true);
        for (const item of await welcome.locator('h2, p, button').all()) {
            await expect(item).toBeInViewport({ ratio: 1 });
        }
    }
    await page.evaluate(() => document.documentElement.style.removeProperty('--android-navigation-bar-height'));
    await page.setViewportSize({ width: 390, height: 780 });
    await page.getByRole('button', { name: 'ابدأ الجولة', exact: true }).tap();

    await expectStage(page, 'reveal', 1);
    await expect(dock(page)).toHaveAttribute('data-controls-visible', 'false');
    await page.locator('[data-reading-onboarding-reveal]').tap({ position: { x: 18, y: 360 } });
    await expectStage(page, 'index', 2);
    await expectMainDock(page);
    await expect(page.locator('[data-reading-onboarding-spotlight]')).toBeVisible();

    const highlightedTarget = page.locator('[data-reading-onboarding-target-tap]');
    await highlightedTarget.tap();
    await expectStage(page, 'index-open', 2);
    await expect(index(page).getByText('سورة الفاتحة', { exact: true })).toBeVisible();
    await tourBack(page).tap();
    await expectStage(page, 'index', 2);
    await expect(index(page)).toHaveCount(0);
    await expectMainDock(page);
    await nextStage(page, 'index-open', 2);

    await nextStage(page, 'practice-entry', 3);
    await expectMainDock(page);
    await expect(readingAction(page, 'practice')).toHaveAccessibleName('اختبار الحفظ');
    await nextStage(page, 'practice', 3, highlightedTarget);
    const catalogue = page.locator('[data-reading-practice-panel]');
    await expect(catalogue.locator('#tour-btn-TOGGLE_FIRST_WORD')).toContainText('إخفاء أول كلمة');
    await expect(catalogue.locator('#tour-btn-TOGGLE_LAST_WORD')).toContainText('إخفاء آخر كلمة');
    await nextStage(page, 'practice-masked', 3);
    await expect(dock(page)).toHaveAttribute('data-reading-panel', 'active');
    await expect(readingAction(page, 'show-all')).toBeVisible();
    await expect(page.locator('.swiper-slide-active [data-reveal-key]').first()).toBeAttached();

    await highlightedTarget.tap();
    await expectStage(page, 'audio-entry', 4);
    await expectMainDock(page);
    await expect(readingAction(page, 'audio').locator('svg.lucide-play')).toBeVisible();
    await expect(page.locator('.swiper-slide-active [data-reveal-key]')).toHaveCount(0);
    await highlightedTarget.tap();
    await expectStage(page, 'audio', 4);
    const player = page.locator('#tour-audio-player[data-consolidated-controls]');
    await expect(player).toBeVisible();
    await expect(player.locator('button:has([data-audio-play-disc])')).toHaveAttribute('aria-pressed', 'false');
    expect(recitationRequests).toEqual([]);
    await nextStage(page, 'more-entry', 5);
    await expect(player).toHaveCount(0);
    await expectMainDock(page);

    for (const [topic, step] of moreTopics) {
        await nextStage(page, topic, step, topic === 'zoom' ? highlightedTarget : tourNext(page));
        await expect(dock(page)).toHaveAttribute('data-reading-panel', 'more');
        await expect(readingAction(page, topic)).toBeVisible();
        await expect(page.locator('[data-enlarged-reading]')).toHaveCount(0);
    }
    for (const [topic, step, target] of pageTopics) {
        const control = topic === 'ayah-menu' || topic === 'surah-menu' ? highlightedTarget : tourNext(page);
        await nextStage(page, topic, step, control);
        await expect(page.locator(target)).toBeVisible();
    }
    await expect(page.locator('[data-reading-onboarding-word-notes] textarea')).toBeDisabled();

    await nextStage(page, 'settings', 14);
    await expect(dock(page)).toHaveAttribute('data-reading-panel', 'more');
    await expect(readingAction(page, 'settings-shortcut')).toBeVisible();
    await expect(page.locator('[data-settings-dialog]')).toHaveCount(0);
    await expect.poll(() => savedReadingState(page)).toEqual(initial);
    await expect(tourNext(page)).toHaveAccessibleName('إنهاء الجولة');
    await tourNext(page).tap();

    await expect(tour(page)).toHaveCount(0);
    const settingsScroll = page.locator('[data-settings-scroll]');
    await expect(settingsScroll).toBeVisible();
    await expect(page.locator('[data-settings-section-button][aria-expanded="true"]')).toHaveCount(0);
    await expect.poll(() => settingsScroll.evaluate(element => element.scrollTop)).toBe(0);
    await expect(page.locator('[data-enlarged-reading]')).toHaveCount(0);
    await expect(page.locator('.swiper-slide-active [data-reveal-key]')).toHaveCount(0);
    await expect.poll(() => savedReadingState(page)).toEqual(initial);
    expect(await page.evaluate(() => localStorage.getItem('hasSeenTour'))).toBe('true');
    expect(recitationRequests).toEqual([]);
});

test('the Help tour preserves reading and settings drafts, and finishing returns to the top of Settings', async ({ page, baseURL }) => {
    test.setTimeout(180000);
    await page.addInitScript(() => {
        localStorage.setItem('hasSeenTour', 'true');
        localStorage.setItem('quran_language_selected', 'true');
        localStorage.setItem('quran_last_page', '4');
        localStorage.setItem('quran_reading_font_size', '40');
        localStorage.setItem('prayer_mode_migrated', '1');
        localStorage.setItem('quran_app_settings', JSON.stringify({
            language: 'ar', theme: 'classic-mushaf', prayerMode: false, gesturePinchZoom: false,
        }));
        localStorage.setItem('mushaf_measurement_choice_v1', JSON.stringify({ version: 1, age: 'unknown', allowed: false }));
        localStorage.setItem('mushaf-word-review-v1', JSON.stringify({
            '2:17:1': {
                key: '2:17:1', surah: 2, ayah: 17, position: 1, page: 4, word: 'مَثَلُهُمْ', note: 'ملاحظة للمراجعة',
                forgotten: false, pronunciation: false, updatedAt: 1,
            },
        }));
    });
    await openApp(page, baseURL);
    await expect(page.locator('.swiper-slide-active .mushaf-page-qpc [data-word-surah]').first()).toBeVisible({ timeout: 30000 });
    await expect(page.getByText('نسخة تجريبية', { exact: true })).toHaveCount(0, { timeout: 15000 });
    const initialAyahNotes = await ayahNotes(page, 'ملاحظة محفوظة على الآية');
    await openMore(page);
    await readingAction(page, 'zoom').dispatchEvent('click');
    const pageNumber = page.locator('.reading-page-qpc .page-header').getByText('٤', { exact: true });
    await expect(pageNumber).toBeVisible({ timeout: 30000 });
    await page.evaluate(() => document.fonts.ready);
    await dock(page).evaluate(element => {
        if (element.getAttribute('data-reading-panel') === 'zoom') {
            element.querySelector<HTMLButtonElement>('#reading-controls-back')?.click();
        }
    });
    const scroller = page.locator('.enlarged-reading-scroll');
    const initialScroll = await scroller.evaluate(element => {
        element.scrollTop = element.scrollHeight;
        return element.scrollTop;
    });
    expect(initialScroll).toBeGreaterThan(0);
    await openMore(page);
    await readingAction(page, 'help').tap();
    const settings = page.locator('[data-settings-dialog]');
    const replay = settings.locator('[data-settings-section="help"]')
        .getByRole('button', { name: 'جولة افتراضية للشرح', exact: true });
    await expect(settingsSection(settings, 'help')).toHaveAttribute('aria-expanded', 'true');
    await expect(replay).toBeVisible();
    const gesture = await showSettingsGesture(settings);
    await expect(gesture).not.toBeChecked();
    await gesture.setChecked(true);
    const initial = await savedReadingState(page);
    expect(initial).toMatchObject({
        page: '4', size: '40', settings: { gesturePinchZoom: false },
        wordReviews: { '2:17:1': { note: 'ملاحظة للمراجعة' } },
    });
    await expandSettingsSection(settings, 'help');
    await replay.tap();
    await expectStage(page, 'reveal', 1);
    await expect(settings).toHaveAttribute('data-covered', 'true');
    await expect(settings).toBeHidden();
    await expect(pageNumber).toBeAttached();

    for (const [stage, step] of [
        ['index', 2], ['index-open', 2], ['practice-entry', 3], ['practice', 3], ['practice-masked', 3],
        ['audio-entry', 4], ['audio', 4], ['more-entry', 5], ...moreTopics, ...pageTopics,
    ] as const) {
        await nextStage(page, stage, step);
        if (stage === 'ayah') await expect(page.locator(`${sample} #tour-ayah-number`)).toBeVisible();
    }
    await expect(page.locator('[data-reading-onboarding-word-notes]')).toBeVisible();
    await expect.poll(() => savedReadingState(page)).toEqual(initial);
    await page.locator('[data-reading-onboarding-skip]').tap();
    await expect(tour(page)).toHaveCount(0);
    await expect(settings).toBeVisible();
    await expect(settingsSection(settings, 'help')).toHaveAttribute('aria-expanded', 'true');
    await expect(await showSettingsGesture(settings)).toBeChecked();
    await expect(pageNumber).toBeAttached({ timeout: 30000 });
    await expect.poll(() => scroller.evaluate(element => element.scrollTop)).toBe(initialScroll);
    await expect(page.locator('.reading-page-qpc [data-reveal-key]')).toHaveCount(0);
    await expect.poll(() => savedReadingState(page)).toEqual(initial);
    expect(await ayahNotes(page)).toEqual(initialAyahNotes);

    const settingsScroll = settings.locator('[data-settings-scroll]');
    await page.setViewportSize({ width: 390, height: 490 });
    await expandSettingsSection(settings, 'help');
    await replay.scrollIntoViewIfNeeded();
    expect(await settingsScroll.evaluate(element => element.scrollTop)).toBeGreaterThan(0);
    await replay.tap();
    await expectStage(page, 'reveal', 1);
    for (const [stage, step] of [
        ['index', 2], ['index-open', 2], ['practice-entry', 3], ['practice', 3], ['practice-masked', 3],
        ['audio-entry', 4], ['audio', 4], ['more-entry', 5], ...moreTopics, ...pageTopics, ['settings', 14],
    ] as const) {
        await nextStage(page, stage, step);
    }
    await tourNext(page).tap();
    await expect(tour(page)).toHaveCount(0);
    await expect(settingsScroll).toBeVisible();
    await expect(settings.locator('[data-settings-section-button][aria-expanded="true"]')).toHaveCount(0);
    await expect.poll(() => settingsScroll.evaluate(element => element.scrollTop)).toBe(0);
    await expect(await showSettingsGesture(settings)).toBeChecked();
    await expect.poll(() => savedReadingState(page)).toEqual(initial);
});
