import { expect, test, type Locator, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';

async function openReader(page: Page) {
    await page.addInitScript(() => {
        localStorage.setItem('hasSeenTour', 'true');
        localStorage.setItem('quran_language_selected', 'true');
        localStorage.setItem('quran_last_page', '4');
        localStorage.setItem('quran_app_settings', JSON.stringify({ language: 'ar', theme: 'classic-mushaf' }));
        localStorage.setItem('mushaf_measurement_choice_v1', JSON.stringify({ version: 1, age: 'unknown', allowed: false }));
    });
    await page.route(/^https?:\/\//, route => ['127.0.0.1', 'localhost'].includes(new URL(route.request().url()).hostname)
        ? route.continue() : route.abort());
    await page.goto('/');
    await expect(page.locator('.swiper-slide-active [data-word-surah]').first()).toBeVisible();
}

async function clickReaderControl(page: Page, control: Locator) {
    const navigation = page.locator('#navigation-bar');
    await expect(navigation).toBeAttached();
    if (await navigation.evaluate(node => getComputedStyle(node).pointerEvents === 'none')) {
        await page.locator('main').dispatchEvent('click');
    }
    await control.click();
}

test('keeps paired and completion quizzes and reviews a persisted mistake', async ({ page }) => {
    await openReader(page);
    const opener = page.locator('[data-open-web-mutashabihat-quiz]');
    await clickReaderControl(page, opener);
    const quiz = page.locator('[data-web-mutashabihat-quiz]');
    await quiz.locator('[data-web-quiz-mode="completion"]').click();
    await quiz.locator('[data-web-quiz-start]').click();
    await expect(quiz.locator('[data-web-quiz-step="complete"]')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(opener).toBeFocused();

    await clickReaderControl(page, opener);
    await quiz.locator('[data-web-quiz-start]').click();
    await quiz.locator('[data-web-quiz-sura-option]').first().click();
    await quiz.locator('[data-web-quiz-continue]').click();
    await quiz.locator('[data-web-quiz-completion-option="1"]').click();
    await quiz.locator('[data-web-quiz-submit]').click();
    await expect(quiz.locator('[data-web-quiz-complete-correct]')).toHaveAttribute('data-web-quiz-complete-correct', 'false');

    const surah = await page.evaluate(() => new Promise<string>((resolve, reject) => {
        const database = indexedDB.open('MushafLocateReview', 1);
        database.onerror = () => reject(database.error);
        database.onsuccess = () => {
            const read = database.result.transaction('mistakes').objectStore('mistakes').getAll();
            read.onerror = () => reject(read.error);
            read.onsuccess = () => resolve(read.result[0].choices[0].ref.split(':')[0]);
        };
    }));
    await page.reload();
    await clickReaderControl(page, opener);
    await quiz.locator('[data-web-quiz-mode="review"]').click();
    await quiz.locator('[data-web-quiz-start]').click();
    await quiz.locator(`[data-web-quiz-sura-option="${surah}"]`).click();
    await quiz.locator('[data-web-quiz-continue]').click();
    await quiz.locator('[data-web-quiz-completion-option="0"]').click();
    await quiz.locator('[data-web-quiz-submit]').click();
    await quiz.locator('[data-web-quiz-next]').click();
    await expect(quiz.locator('[data-web-quiz-score]')).toHaveAttribute('data-web-quiz-score', '1');
    await page.reload();
    await clickReaderControl(page, opener);
    await quiz.locator('[data-web-quiz-mode="review"]').click();
    await expect(quiz.locator('[data-web-quiz-count]')).toHaveAttribute('data-web-quiz-count', '0');
    await expect(quiz.locator('[data-web-quiz-start]')).toBeDisabled();
});

test('opens the extra quiz scopes under the existing website button', async ({ page }) => {
    await openReader(page);
    await clickReaderControl(page, page.locator('[data-open-web-mutashabihat-quiz]'));
    await page.locator('[data-web-mutashabihat-quiz] summary').click();
    await expect(page.locator('[data-web-practice-scope]')).toHaveCount(5);
    await page.locator('[data-web-practice-scope="juz"]').click();
    const practice = page.locator('[data-mutashabihat-quiz]');
    await expect(practice.locator('[data-quiz-division="juz"] option')).toHaveCount(30);
    const round = await practice.locator('[data-quiz-round]').inputValue();
    await practice.locator('[data-quiz-start]').click();
    await expect(practice.locator('[data-quiz-progress]')).toHaveAttribute('data-quiz-progress', '1');
    const results = practice.locator('[data-quiz-results]');
    for (let question = 0; question < 10 && !await results.isVisible(); question++) {
        const choices = practice.locator('[data-quiz-choice]');
        const surahs = practice.locator('[data-quiz-surah-option]');
        const matches = practice.locator('[data-quiz-match]');
        if (await surahs.count()) {
            await surahs.first().check();
            await practice.locator('[data-quiz-surah-submit]').click();
        } else if (await matches.count()) {
            for (const [index, match] of (await matches.all()).entries()) {
                await match.selectOption(String(index));
            }
            await practice.locator('[data-quiz-match-submit]').click();
        } else {
            await choices.first().click();
        }
        await practice.locator('[data-quiz-next]').click();
    }
    await expect(results).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(practice).toHaveCount(0);
    await expect(page.locator('[data-open-web-mutashabihat-quiz]')).toBeFocused();
    await clickReaderControl(page, page.locator('[data-open-web-mutashabihat-quiz]'));
    await page.locator('[data-web-mutashabihat-quiz] summary').click();
    await page.locator('[data-web-practice-scope="juz"]').click();
    await practice.locator('[data-quiz-round]').selectOption(round);
    await expect(practice.locator('[data-quiz-round-detail] bdi')).toHaveText(/\//);
});

test('restores app JSON and legacy notes without replacing local data and downloads it again', async ({ page }) => {
    await openReader(page);
    const localBookmark = { page: 4, surahName: 'البقرة', juz: 1, timestamp: 1000 };
    await page.evaluate(bookmark => localStorage.setItem('quran_page_bookmarks', JSON.stringify([bookmark])), localBookmark);
    await page.reload();
    await clickReaderControl(page, page.locator('#tour-settings-btn'));
    const panel = page.locator('[data-personal-backup]');
    await panel.locator('summary').click();
    const input = panel.locator('input[type="file"]');
    const payload = (value: unknown) => ({
        name: 'mushaf-backup.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(value)),
    });
    const backup = {
        format: 'mushaf-personal-backup', version: 1, createdAt: 3000,
        pageBookmarks: [{ ...localBookmark, timestamp: 2000 }, { ...localBookmark, page: 5 }],
        verseBookmarks: [{ ...localBookmark, id: '4-2-17', ayahNumber: 17, textPreview: 'مطلع الآية' }],
        ayahRatings: [{ ayahId: '2-17', rating: 'good', timestamp: 2000 }],
        surahRatings: [{ surahNumber: 2, rating: 'medium', timestamp: 2000 }],
        wordReviews: [{ key: '2:17:1', surah: 2, ayah: 17, page: 4, position: 1, word: 'مثلهم', note: '', forgotten: true, pronunciation: false }],
        notes: [{ key: '2:17', surah: 2, ayah: 17, text: 'ملاحظة من التطبيق', updatedAt: 3000 }],
    };
    await input.setInputFiles(payload(backup));
    await expect(panel.locator('#backup-preview')).toBeVisible();
    await panel.locator('section button').first().click();
    await expect(panel.locator('#backup-preview')).toHaveCount(0);
    await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('quran_page_bookmarks')!)))
        .toEqual([localBookmark, backup.pageBookmarks[1]]);
    const legacy = { format: 'mushaf-personal-notes', version: 1, notes: [
        { ...backup.notes[0], text: 'نص مكرر' }, { ...backup.notes[0], key: '2:18', ayah: 18 },
    ] };
    await input.setInputFiles(payload(legacy));
    await expect(panel.locator('#backup-preview')).toBeVisible();
    await panel.locator('section button').first().click();
    await expect(panel.locator('#backup-preview')).toHaveCount(0);
    await input.setInputFiles(payload({ ...backup, version: 9 }));
    await expect(panel.getByRole('status')).not.toBeEmpty();
    await expect(panel.locator('#backup-preview')).toHaveCount(0);
    const downloaded = page.waitForEvent('download');
    await panel.locator('[role="group"] button').first().click();
    const file = await downloaded;
    expect(file.suggestedFilename()).toBe('mushaf-personal-backup.json');
    expect(JSON.parse(await readFile(await file.path(), 'utf8'))).toMatchObject({
        ...backup,
        createdAt: expect.any(Number),
        pageBookmarks: [localBookmark, backup.pageBookmarks[1]],
        notes: [backup.notes[0], legacy.notes[1]],
    });
});
