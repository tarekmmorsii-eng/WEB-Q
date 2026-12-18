import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { allowWebTajweedFonts } from './web-reader-fonts';

const turkishPronunciation = JSON.parse(readFileSync(new URL('../../src/assets/turkish-transliteration.json', import.meta.url), 'utf8')) as string[][];

async function openReader(page: Page, location: number, language = 'ar') {
    await page.addInitScript(({ startPage, language }) => {
        localStorage.setItem('hasSeenTour', 'true');
        localStorage.setItem('quran_language_selected', 'true');
        localStorage.setItem('quran_last_page', String(startPage));
        localStorage.setItem('quran_app_settings', JSON.stringify({ language, theme: 'classic-mushaf' }));
        localStorage.setItem('mushaf_measurement_choice_v1', JSON.stringify({ version: 1, age: 'unknown', allowed: false }));
    }, { startPage: location, language });
    await page.route(/^https?:\/\//, route => new URL(route.request().url()).hostname === '127.0.0.1' ? route.continue() : route.abort());
    await allowWebTajweedFonts(page);
    await page.goto('/');
    await expect(page.locator('.swiper-slide-active [data-word-surah]').first()).toBeVisible();
}

async function clickShelfAction(page: Page, category: string, id: string) {
    const tab = page.locator(`[data-shelf-category="${category}"]`);
    if (await tab.getAttribute('aria-expanded') !== 'true') await tab.click();
    await page.locator(`[data-shelf-panel] [data-shelf-action="${id}"]`).click();
}

async function chooseEdition(page: Page, edition: 'tajweed' | 'tafsir') {
    await clickShelfAction(page, 'reading', edition);
}

test('uses the verified Tajweed page and corrects the wasla without a modified font', async ({ page }) => {
    await openReader(page, 60);
    await chooseEdition(page, 'tajweed');
    const active = page.locator('.swiper-slide-active [data-web-tajweed-page="60"]');
    await expect(active.locator('[data-line-type="ayah"]').first()).toHaveCSS('font-family', /p60-tajweed-v4/);
    const corrected = active.locator('[data-word-surah="3"][data-word-ayah="78"] [data-web-tajweed-correction="wasla"]');
    await expect(corrected).toBeVisible();
    await expect(corrected).toHaveCSS('font-family', /p60-v2/);
    await expect(corrected.locator('.tajweed-wasla-mark')).toHaveCSS('color', 'rgb(159, 165, 165)');
    await expect(page.locator('[data-web-tajweed-colors]')).toBeVisible();
    await page.keyboard.press('ArrowLeft');
    await expect(page.locator('.swiper-slide-active [data-web-tajweed-page="61"]')).toBeVisible();
    await chooseEdition(page, 'tajweed');
    await expect(page.locator('.swiper-slide-active [data-web-tajweed-page]')).toHaveCount(0);
});

test('matches the reviewed stop sign and the following word on Tajweed page 475', async ({ page }) => {
    await openReader(page, 475);
    await chooseEdition(page, 'tajweed');
    const verse = page.locator('.swiper-slide-active [data-web-tajweed-page="475"] [data-word-surah="40"][data-word-ayah="77"]');
    const stop = verse.locator('[data-web-tajweed-correction="stop"]');
    await expect(stop).toHaveText('\ufcc9\ufcca');
    await expect(stop.locator('[data-web-tajweed-stop-mark]')).toHaveCSS('font-family', /p475-v2/);
    const signOffset = await stop.evaluate(word => {
        const mark = word.querySelector('[data-web-tajweed-stop-mark]')!;
        return mark.getBoundingClientRect().left - word.getBoundingClientRect().right;
    });
    expect(Math.abs(signOffset)).toBeLessThan(1);
    await expect(verse.locator('[data-web-tajweed-correction="haq"]')).toHaveText('\ufcca');
});

test('opens Tafsir directly and offers its language and credits in Appearance settings', async ({ page }) => {
    await openReader(page, 604);
    await chooseEdition(page, 'tajweed');
    await expect(page.locator('.swiper-slide-active [data-web-tajweed-page="604"] [data-line-type="ayah"]').first())
        .toHaveCSS('font-family', /p604-tajweed-v4/);
    await page.locator('[data-shelf-panel] [data-shelf-action="tafsir"]').click();
    const tafsir = page.locator('.swiper-slide-active [data-web-tafsir-verse="114:6"]');
    await expect(tafsir).toBeVisible();
    await expect(page.locator('[data-enlarged-reading]')).toHaveCount(0);
    await expect(page.locator('[data-web-tafsir-controls]')).toHaveCount(0);
    await clickShelfAction(page, 'settings', 'appearance');
    const settings = page.locator('[data-settings-dialog]');
    const options = settings.locator('[data-settings-section="appearance"] [data-web-tafsir-controls]');
    await expect(options).toBeVisible();
    await expect(options.locator('[data-web-tafsir-source]')).toContainText('المختصر في تفسير القرآن الكريم');
    await expect(options.locator('[data-web-tafsir-source]')).toContainText('CC BY 4.0');
    await expect(options.locator('option')).toHaveCount(20);
    await options.locator('select').selectOption('en');
    await settings.locator('.settings-close').click();
    await expect(tafsir).toHaveAttribute('lang', 'en');
    await expect(tafsir).toHaveAttribute('dir', 'ltr');
    await expect(page.locator('[data-web-tafsir-controls]')).toHaveCount(0);
});

test('keeps Tafsir and reading magnification independent', async ({ page }) => {
    await openReader(page, 1);
    await chooseEdition(page, 'tafsir');
    const tafsir = page.locator('.swiper-slide-active [data-web-tafsir-verse="1:1"]');
    await expect(tafsir.locator('p').first()).not.toBeEmpty();
    await expect(tafsir).toHaveAttribute('dir', 'rtl');
    await expect(page.locator('[data-enlarged-reading]')).toHaveCount(0);
    await expect(page.locator('[data-web-tafsir-controls]')).toHaveCount(0);
    await page.locator('#enlarged-reading-toggle').click();
    const magnified = page.locator('[data-enlarged-reading]');
    await expect(magnified.locator('[data-web-tafsir-verse="1:1"]')).toBeVisible();
    await expect(page.locator('[data-web-tafsir-controls]')).toHaveCount(0);
    await page.locator('#enlarged-reading-toggle').click();
    await expect(tafsir).toBeVisible();
    await chooseEdition(page, 'tafsir');
    await expect(page.locator('[data-enlarged-reading]')).toHaveCount(0);
    await expect(page.locator('.swiper-slide-active [data-word-surah="1"]').first()).toBeVisible();
});

test('shows Turkish pronunciation with Tafsir in both reading sizes', async ({ page }) => {
    await openReader(page, 1, 'tr');
    const active = page.locator('.swiper-slide-active');
    const pronunciation = '[data-ayah-transliteration="1:2"]';
    const tafsir = '[data-web-tafsir-verse="1:2"]';
    await expect(active.locator(pronunciation)).toHaveCount(0);
    await chooseEdition(page, 'tafsir');
    await expect(active.locator(pronunciation)).toBeVisible();
    await expect(active.locator(pronunciation)).toHaveText(turkishPronunciation[0][1]);
    await expect(active.locator(tafsir)).toHaveAttribute('lang', 'tr');

    await page.locator('#enlarged-reading-toggle').click();
    const magnified = page.locator('[data-enlarged-reading]');
    await expect(magnified.locator(pronunciation)).toBeVisible();
    await expect(magnified.locator(tafsir)).toBeVisible();
    await page.locator('#enlarged-reading-toggle').click();
    await chooseEdition(page, 'tafsir');
    await expect(active.locator(pronunciation)).toHaveCount(0);
});

test('opens the reference Tajweed lessons, changes language, and completes a rule quiz', async ({ page }) => {
    await openReader(page, 2);
    await clickShelfAction(page, 'review', 'tajweed-lessons');
    const lesson = page.locator('.tajweed-learning-sheet');
    await expect(lesson).toBeVisible();
    await expect(lesson.locator('[data-lesson-rule]')).not.toHaveCount(0);
    await lesson.locator('[data-tajweed-lesson-language]').click();
    await lesson.locator('[data-tajweed-language-option="en"]').click();
    await expect(lesson).toHaveAttribute('lang', 'en');
    await lesson.locator('[data-lesson-rule="ikhfa"]').click();
    await expect(lesson.locator('[data-ikhfa-letters] li')).toHaveCount(15);
    await lesson.locator('[data-start-quiz]').click();
    const result = lesson.locator('[data-quiz-result]');
    for (let step = 0; step < 30 && !(await result.isVisible()); step += 1) {
        await lesson.locator('[data-quiz-option]').first().click();
        await expect(lesson.locator('[data-quiz-feedback]')).toBeVisible();
        await lesson.locator('[data-quiz-next]').click();
    }
    await expect(result).toBeVisible();
    await page.goBack();
    await expect(lesson.locator('[data-ikhfa-letters]')).toBeVisible();
    await page.goBack();
    await expect(lesson.locator('[data-lesson-rule="ikhfa"]')).toBeVisible();
});

test('runs a current-page quiz and opens a real witness in the Mushaf', async ({ page }) => {
    await openReader(page, 2);
    await clickShelfAction(page, 'review', 'tajweed-lessons');
    const lesson = page.locator('.tajweed-learning-sheet');
    await lesson.locator('[data-lesson-rule="ikhfa"]').click();
    await lesson.locator('[data-start-surah-witnesses]').click();
    await expect(lesson.locator('[data-open-witness-verse]').first()).toBeVisible();
    await page.goBack();
    await lesson.locator('[data-start-witnesses]').click();
    await expect(lesson.locator('[data-witnesses-page="2"]')).toBeVisible();
    await lesson.locator('[data-start-page-quiz]').click();
    await lesson.locator('[data-quiz-option]').first().click();
    await expect(lesson.locator('[data-quiz-feedback]')).toBeVisible();
    await page.goBack();
    const witness = lesson.locator('[data-open-witness-verse]').first();
    const [surah, ayah] = (await witness.getAttribute('data-open-witness-verse'))!.split(':');
    const focusedWords = (await witness.getAttribute('data-open-witness-words'))!.split(',');
    await witness.click();
    await expect(lesson.locator('[data-witnesses-page="2"]')).toBeVisible();
    for (const position of focusedWords) {
        await expect(page.locator('.swiper-slide-active ' +
            '[data-word-surah="' + surah + '"][data-word-ayah="' + ayah + '"][data-tajweed-witness-word="' + position + '"]')).toBeVisible();
    }
});

test('uses the app Ayah menu and opens its local I’rab and explanation', async ({ page }) => {
    await openReader(page, 1);
    const menu = page.locator('[data-ayah-options]');
    await page.locator('.swiper-slide-active [data-open-ayah-options="1:6"]').click();
    await expect(menu).toBeVisible({ timeout: 15_000 });
    await expect(menu.locator('[data-rating]')).toHaveCount(3);
    await expect(menu.locator('[data-ayah-options-actions] .dialog-action').first()).toBeVisible();
    await menu.getByTestId('ayah-irab-trigger').click();
    await expect(page.locator('[data-ayah-irab]')).toBeVisible();
    await expect(page.locator('[data-ayah-irab]')).not.toContainText('خطأ');
    await page.keyboard.press('Escape');
    await expect(menu).toBeVisible();
    await menu.locator('[data-ayah-tafsir-trigger]').click();
    await expect(menu).toHaveAttribute('data-tafsir-panel', 'true');
    await expect(menu.locator('[data-tafsir-source]').first()).toBeVisible();
});
