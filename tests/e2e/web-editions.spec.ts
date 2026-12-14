import { expect, test, type Page } from '@playwright/test';

async function openReader(page: Page, location: number) {
    await page.addInitScript(startPage => {
        localStorage.setItem('hasSeenTour', 'true');
        localStorage.setItem('quran_language_selected', 'true');
        localStorage.setItem('quran_last_page', String(startPage));
        localStorage.setItem('quran_app_settings', JSON.stringify({ language: 'ar', theme: 'classic-mushaf' }));
        localStorage.setItem('mushaf_measurement_choice_v1', JSON.stringify({ version: 1, age: 'unknown', allowed: false }));
    }, location);
    await page.route(/^https?:\/\//, route => new URL(route.request().url()).hostname === '127.0.0.1' ? route.continue() : route.abort());
    await page.goto('/');
    await expect(page.locator('.swiper-slide-active [data-word-surah]').first()).toBeVisible();
}

async function chooseEdition(page: Page, edition: 'tajweed' | 'tafsir') {
    const navigation = page.locator('#navigation-bar');
    const opener = page.locator('[data-open-web-reading-more]');
    const more = page.locator('[data-web-reading-more]');
    await expect(async () => {
        if (await more.isVisible()) return;
        if (await navigation.evaluate(node => getComputedStyle(node).pointerEvents === 'none')) {
            await page.locator('main').dispatchEvent('click');
        }
        await opener.click({ timeout: 2200 });
    }).toPass({ timeout: 12_000 });
    await expect(more.locator('[data-web-reading-edition]')).toHaveCount(2);
    await more.locator('[data-web-reading-edition="' + edition + '"]').click();
    await expect(more).toHaveCount(0);
}

test('loads local Tajweed with the reviewed correction on page 60 and keeps it while turning pages', async ({ page }) => {
    await openReader(page, 60);
    await chooseEdition(page, 'tajweed');
    const active = page.locator('.swiper-slide-active [data-web-tajweed-page="60"]');
    await expect(active.locator('[data-line-type="ayah"]').first()).toHaveCSS('font-family', /p60-tajweed-v4/);
    await expect(active.locator('[data-word-surah="3"][data-word-ayah="78"]').first()).toBeAttached();
    const corrected = await active.locator('[data-word-surah="3"][data-word-ayah="78"]').evaluateAll(words =>
        words.some(word => getComputedStyle(word).fontFamily.includes('p60-tajweed-wasla-v2')));
    expect(corrected).toBe(true);
    await expect(page.locator('[data-web-tajweed-colors]')).toBeVisible();
    await page.keyboard.press('ArrowLeft');
    await expect(page.locator('.swiper-slide-active [data-web-tajweed-page="61"]')).toBeVisible();
    await chooseEdition(page, 'tajweed');
    await expect(page.locator('.swiper-slide-active [data-web-tajweed-page]')).toHaveCount(0);
});

test('renders the last page of the colored Mushaf and permits switching to tafsir on that page', async ({ page }) => {
    await openReader(page, 604);
    await chooseEdition(page, 'tajweed');
    await expect(page.locator('.swiper-slide-active [data-web-tajweed-page="604"] [data-line-type="ayah"]').first())
        .toHaveCSS('font-family', /p604-tajweed-v4/);
    await chooseEdition(page, 'tafsir');
    await expect(page.locator('[data-web-tafsir-verse="114:6"]')).toBeVisible();
    await expect(page.locator('[data-web-tafsir-source]')).toContainText('المختصر في تفسير القرآن الكريم');
    await page.locator('[data-web-tafsir-controls] select').selectOption('en');
    await expect(page.locator('[data-web-tafsir-verse="114:6"]')).toHaveAttribute('lang', 'en');
    await expect(page.locator('[data-web-tafsir-verse="114:6"]')).toHaveAttribute('dir', 'ltr');
    await expect(page.locator('[data-web-tafsir-controls] option')).toHaveCount(20);
});

test('reads Tafsir from the beginning and returns to the original reading layout', async ({ page }) => {
    await openReader(page, 1);
    await chooseEdition(page, 'tafsir');
    const tafsir = page.locator('[data-web-tafsir-verse="1:1"]');
    await expect(tafsir.locator('p').first()).not.toBeEmpty();
    await expect(tafsir).toHaveAttribute('dir', 'rtl');
    await expect(page.locator('[data-web-tafsir-source]')).toContainText('CC BY 4.0');
    await chooseEdition(page, 'tafsir');
    await expect(page.locator('[data-enlarged-reading]')).toHaveCount(0);
    await expect(page.locator('.swiper-slide-active [data-word-surah="1"]').first()).toBeVisible();
});
