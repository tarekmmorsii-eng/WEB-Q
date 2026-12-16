import { expect, test, type Page } from '@playwright/test';

const tour = (page: Page) => page.locator('dialog[data-web-shelf-tour]');
const activeSlide = (page: Page) => page.locator('main .swiper-slide-active');

test.beforeEach(async ({ page }) => {
    await page.route(/^https?:\/\//, route => ['127.0.0.1', 'localhost'].includes(new URL(route.request().url()).hostname)
        ? route.continue() : route.abort());
});

async function seedReader(page: Page, returning: boolean) {
    await page.addInitScript(returning => {
        localStorage.setItem('quran_language_selected', 'true');
        localStorage.setItem('quran_last_page', '250');
        localStorage.setItem('quran_app_settings', JSON.stringify({ language: 'ar', theme: 'classic-mushaf' }));
        localStorage.setItem('mushaf_measurement_choice_v1', JSON.stringify({ version: 1, age: 'unknown', allowed: false }));
        if (returning) localStorage.setItem('hasSeenTour', 'true');
    }, returning);
    await page.goto('/');
    await expect(activeSlide(page).locator('[data-word-surah]').first()).toBeVisible();
}

test('starts once on a first desktop visit after language selection and consent', async ({ page }) => {
    await page.setViewportSize({ width: 1024, height: 700 });
    await page.goto('/');
    const language = page.locator('[data-shelf-language-selection]');
    await expect(language).toBeVisible({ timeout: 10000 });
    await expect(tour(page)).toHaveCount(0);
    await language.getByRole('button', { name: /العربية/ }).click();
    await language.getByRole('button', { name: 'Start Now' }).click();

    const skipConsent = page.getByRole('button', { name: 'المتابعة دون موافقة' });
    await expect(skipConsent).toBeVisible();
    await expect(tour(page)).toHaveCount(0);
    await skipConsent.click();

    await expect(tour(page)).toBeVisible();
    await expect(tour(page)).toHaveAttribute('data-web-shelf-tour', 'welcome');
    await expect(page.locator('[data-web-shelf] .shelf-header')).toBeVisible();
    await expect(page.locator('[data-tour-welcome], .driver-popover')).toHaveCount(0);
    await tour(page).getByRole('button', { name: 'التالي' }).click();
    await expect(tour(page)).toHaveAttribute('data-web-shelf-tour', 'reading');
    await expect(tour(page).locator('.shelf-tour-spotlight')).toBeVisible();
    await tour(page).getByRole('button', { name: 'تخطي', exact: true }).click();
    await expect(tour(page)).toHaveCount(0);
    expect(await page.evaluate(() => localStorage.getItem('hasSeenTour'))).toBe('true');

    await page.reload();
    await page.locator('[data-shelf-category="review"]').click();
    await expect(page.locator('[data-shelf-panel="review"]')).toBeVisible();
    await expect(tour(page)).toHaveCount(0);
});

test('replays from Help over the actual shelf tools and returns to the same reading place', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 760 });
    await seedReader(page, true);
    await expect(activeSlide(page)).toHaveAttribute('data-swiper-slide-index', '249');
    await expect(tour(page)).toHaveCount(0);

    await page.locator('[data-shelf-category="settings"]').click();
    await page.locator('[data-shelf-panel] [data-shelf-action="help"]').click();
    const help = page.locator('[data-settings-section="help"]');
    const replay = help.getByRole('button', { name: 'جولة افتراضية للشرح' });
    await replay.click();
    await expect(tour(page)).toHaveAttribute('data-web-shelf-tour', 'welcome');
    await expect(help).toBeHidden();
    await page.keyboard.press('ArrowLeft');
    await expect(activeSlide(page)).toHaveAttribute('data-swiper-slide-index', '249');

    for (const [id, category, action, phrase] of [
        ['reading', 'reading', 'tafsir', 'مصحف التجويد'],
        ['verse', 'reading', 'bookmark', 'معناها'],
        ['review', 'review', 'hide-practice', 'اختبار المتشابهات'],
        ['audio', 'audio', 'record-ayah', 'سجّل بصوتي'],
        ['library', 'library', 'backup', 'النسخ الاحتياطي'],
        ['settings', 'settings', 'help', 'المساعدة والتعليمات'],
    ]) {
        await tour(page).getByRole('button', { name: 'التالي' }).click();
        await expect(tour(page)).toHaveAttribute('data-web-shelf-tour', id);
        await expect(tour(page).locator('#shelf-tour-copy')).toContainText(phrase);
        await expect(page.locator(`[data-shelf-panel="${category}"] [data-shelf-action="${action}"]`)).toBeVisible();
        await expect(tour(page).locator('.shelf-tour-spotlight')).toBeVisible();
        const card = (await tour(page).locator('.shelf-tour-card').boundingBox())!;
        expect(card.x).toBeGreaterThanOrEqual(0);
        expect(card.y).toBeGreaterThanOrEqual(0);
        expect(card.x + card.width).toBeLessThanOrEqual(1440);
        expect(card.y + card.height).toBeLessThanOrEqual(760);
        if (id === 'verse') {
            expect(await tour(page).locator('.shelf-tour-spotlight').evaluate(spotlight => {
                const region = spotlight.getBoundingClientRect();
                return Array.from(document.querySelectorAll('.swiper-slide-active [data-open-ayah-options]')).some(marker => {
                    const bounds = marker.getBoundingClientRect();
                    const x = bounds.left + bounds.width / 2;
                    const y = bounds.top + bounds.height / 2;
                    return x >= region.left && x <= region.right && y >= region.top && y <= region.bottom;
                });
            })).toBe(true);
        }
    }

    await tour(page).getByRole('button', { name: 'السابق' }).click();
    await expect(page.locator('[data-shelf-panel="library"]')).toBeVisible();
    await tour(page).getByRole('button', { name: 'التالي' }).click();
    await tour(page).getByRole('button', { name: 'إنهاء' }).click();
    await expect(tour(page)).toHaveCount(0);
    await expect(help).toBeVisible();
    await expect(replay).toBeFocused();
    await expect(activeSlide(page)).toHaveAttribute('data-swiper-slide-index', '249');
    await expect(page.locator('[data-web-tajweed-colors], [data-web-mutashabihat-quiz], [data-personal-backup]')).toHaveCount(0);

    await replay.click();
    await expect(tour(page)).toBeVisible();
    await page.goBack();
    await expect(tour(page)).toHaveCount(0);
    await expect(help).toBeVisible();
});

test('starts the tour on the new mobile shelf after the first-visit welcome', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 780 });
    await seedReader(page, false);
    await expect(page.locator('[data-tour-welcome]')).toBeVisible();
    await expect(tour(page)).toHaveCount(0);
    await page.locator('[data-tour-welcome]').getByRole('button', { name: 'ابدأ الجولة' }).click();
    await expect(tour(page)).toHaveAttribute('data-web-shelf-tour', 'welcome');
    const menu = page.locator('[data-mobile-shelf-trigger]');
    const drawer = page.locator('#mobile-mushaf-shelf');
    await expect(menu).toBeVisible();
    await expect(tour(page).locator('.shelf-tour-spotlight')).toBeVisible();
    await tour(page).getByRole('button', { name: 'التالي' }).click();
    await expect(drawer).toBeVisible();
    await expect(drawer.locator('[data-shelf-panel]')).toHaveAttribute('data-shelf-panel', 'reading');
    await tour(page).getByRole('button', { name: 'تخطي' }).click();
    await expect(drawer).toBeHidden();
    await expect(menu).toBeFocused();
});
