import { expect, test, type Locator, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { build } from 'esbuild';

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

async function clickReaderControl(control: Locator, opened: Locator) {
    await control.click({ timeout: 15_000 });
    await expect(opened).toBeVisible({ timeout: 15_000 });
}

async function clickShelfControl(page: Page, category: string, action: string, opened: Locator) {
    const tab = page.locator(`[data-shelf-category="${category}"]`);
    if (await tab.getAttribute('aria-expanded') !== 'true') await tab.click();
    await clickReaderControl(page.locator(`[data-shelf-panel] [data-shelf-action="${action}"]`), opened);
}

test('shares the official website and keeps the clipboard untouched on cancellation', async ({ page }) => {
    const website = 'https://mushafalmurajaa.com/';
    const playStore = 'https://play.google.com/store/apps/details?id=com.mushafalmurajaa.app';
    const clipboardWrites: string[] = [];
    const deviceShares: ShareData[] = [];
    await page.exposeFunction('recordShareClipboard', (value: string) => { clipboardWrites.push(value); });
    await page.exposeFunction('recordDeviceShare', (data: ShareData) => { deviceShares.push(data); });
    await page.addInitScript(() => {
        Object.defineProperty(navigator, 'clipboard', { value: {
            writeText: (value: string) => window['recordShareClipboard'](value),
        }});
        Object.defineProperty(navigator, 'share', { value: async (data: ShareData) => {
            await window['recordDeviceShare'](data);
            throw new DOMException('Share cancelled', 'AbortError');
        }});
    });
    await openReader(page);
    const dialog = page.getByRole('dialog', { name: 'مشاركة الموقع', exact: true });
    await clickShelfControl(page, 'settings', 'share', dialog);
    await expect(dialog.getByRole('link')).toHaveCount(3);
    await expect(dialog.getByText('Messenger', { exact: true })).toHaveCount(0);

    const link = async (name: string) => new URL((await dialog.getByRole('link', { name }).getAttribute('href'))!);
    const whatsapp = (await link('WhatsApp')).searchParams.get('text')!;
    const telegram = (await link('Telegram')).searchParams;
    const text = telegram.get('text');
    expect(whatsapp).toBe(`${website}\n\n${text}`);
    expect(whatsapp.match(/https?:\/\/\S+/g)).toEqual([website, playStore]);
    expect(text).toContain('أخفِ الآيات لاختبار حفظك');
    expect(telegram.get('url')).toBe(website);
    expect((await link('Facebook')).searchParams.get('u')).toBe(website);

    await dialog.getByRole('button', { name: 'المشاركة عبر الجهاز' }).click();
    await expect.poll(() => deviceShares).toEqual([{ title: 'مصحف المراجعة', text, url: website }]);
    await expect(dialog).toBeVisible();
    expect(clipboardWrites).toEqual([]);

    page.once('dialog', alert => alert.accept());
    await dialog.getByRole('button', { name: 'نسخ رابط الموقع' }).click();
    await expect.poll(() => clipboardWrites).toEqual([website]);
});

test('shows numbered rounds with detailed correction and reviews a persisted mistake', async ({ page }) => {
    await openReader(page);
    const opener = page.locator('[data-open-web-mutashabihat-quiz]');
    const menu = page.locator('[data-web-mutashabihat-quiz]');
    const quiz = page.locator('[data-locate-complete-quiz]');
    await clickReaderControl(opener, menu);
    await menu.locator('[data-web-practice-scope="locate"]').click();
    await quiz.locator('[data-locate-mode="completion"]').click();
    await quiz.locator('[data-locate-scope="surah"]').click();
    await expect.poll(() => quiz.locator('[data-quiz-round] option').count()).toBeGreaterThan(1);
    await quiz.locator('[data-quiz-round]').selectOption('1');
    await quiz.locator('[data-locate-start]').click();
    await expect(quiz.locator('[data-locate-step="complete"]')).toBeVisible();
    await expect(quiz.locator('[data-locate-option-number]')).toHaveCount(3);
    await page.keyboard.press('Escape');
    await expect(opener).toBeFocused();

    await clickReaderControl(opener, menu);
    await menu.locator('[data-web-practice-scope="locate"]').click();
    await quiz.locator('[data-locate-start]').click();
    await quiz.locator('[data-locate-surah]').first().click();
    await quiz.locator('[data-locate-continue]').click();
    await quiz.locator('[data-locate-completion="1"]').click();
    await quiz.locator('[data-locate-submit]').click();
    await expect(quiz.locator('[data-locate-result="completion"]')).toHaveAttribute('data-correct', 'false');
    await expect(quiz.locator('[data-locate-correct-verse] mark')).not.toBeEmpty();
    const correctVerse = await quiz.locator('[data-locate-correct-verse]').textContent();
    await quiz.locator('[data-locate-navigate]').click();
    await expect(quiz).toBeVisible();
    await expect(quiz.locator('[data-locate-correct-verse]')).toHaveText(correctVerse!);

    const surah = await page.evaluate(() => new Promise<string>((resolve, reject) => {
        const database = indexedDB.open('MushafLocateReview', 1);
        database.onerror = () => reject(database.error);
        database.onsuccess = () => {
            const read = database.result.transaction('mistakes').objectStore('mistakes').getAll();
            read.onerror = () => { database.result.close(); reject(read.error); };
            read.onsuccess = () => {
                const correct = read.result[0]?.choices[0].ref.split(':')[0];
                database.result.close();
                if (correct) resolve(correct);
                else reject(new Error('The mistake was not saved'));
            };
        };
    }));
    await page.reload();
    await clickReaderControl(opener, menu);
    await menu.locator('[data-web-practice-scope="review"]').click();
    await quiz.locator('[data-locate-surah="' + surah + '"]').click();
    await quiz.locator('[data-locate-continue]').click();
    await quiz.locator('[data-locate-completion="0"]').click();
    await quiz.locator('[data-locate-submit]').click();
    await expect(quiz.locator('[data-locate-review-state]')).toHaveAttribute('data-locate-review-state', 'reviewed');
    await quiz.locator('[data-locate-next]').click();
    await expect(quiz.locator('[data-locate-score]')).toHaveCount(3);
    await expect(quiz.locator('[data-locate-reviewed-count]')).toHaveText('١');
    await page.reload();
    await clickReaderControl(opener, menu);
    await menu.locator('[data-web-practice-scope="review"]').click();
    await expect(quiz.locator('[data-locate-review-empty]')).toBeVisible();
});

test('opens the extra quiz scopes under the existing website button', async ({ page }) => {
    await openReader(page);
    const opener = page.locator('[data-open-web-mutashabihat-quiz]');
    const menu = page.locator('[data-web-mutashabihat-quiz]');
    await clickReaderControl(opener, menu);
    await expect(page.locator('[data-web-practice-scope]')).toHaveCount(7);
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
    await clickReaderControl(opener, menu);
    await page.locator('[data-web-practice-scope="juz"]').click();
    await practice.locator('[data-quiz-round]').selectOption(round);
    await expect(practice.locator('[data-quiz-round-detail] bdi')).toHaveText(/\//);
});

test('restores app JSON and legacy notes without replacing local data and downloads it again', async ({ page }) => {
    await openReader(page);
    const localBookmark = { page: 4, surahName: 'البقرة', juz: 1, timestamp: 1000 };
    await page.evaluate(bookmark => localStorage.setItem('quran_page_bookmarks', JSON.stringify([bookmark])), localBookmark);
    await page.reload();
    const panel = page.locator('[data-personal-backup]');
    await clickShelfControl(page, 'library', 'backup', panel);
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

test('opens separate preference panels and keeps drafts until save', async ({ page }) => {
    await openReader(page);
    const settings = page.locator('[data-settings-dialog]');
    await clickShelfControl(page, 'settings', 'about', settings.locator('[data-settings-section="about"]'));
    await settings.locator('[data-mushaf-sources] summary').click();
    await expect(settings.locator('[data-mushaf-sources] a').first()).toBeVisible();
    await clickShelfControl(page, 'settings', 'appearance', settings.locator('[data-settings-section="appearance"]'));
    await settings.locator('[data-reading-high-contrast]').click();
    await expect(settings.locator('[data-settings-actions]')).toBeVisible();
    await page.locator('[data-shelf-category="reading"]').click();
    await page.locator('[data-shelf-panel] [data-shelf-action="reading-settings"]').click();
    await expect(settings.locator('[data-settings-confirm]')).toBeVisible();
    await settings.locator('[data-settings-confirm] .settings-save').click();
    await expect(settings.locator('[data-verse-display-options] input[type="checkbox"]')).toHaveCount(3);
    await expect(settings.locator('[data-settings-section="appearance"]')).toHaveCount(0);
    await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('quran_app_settings')!).theme))
        .toBe('high-contrast');
});

test('keeps Turkish download text inside the reference dialog on desktop and narrow screens', async ({ page }) => {
    await openReader(page);
    const settings = page.locator('[data-settings-dialog]');
    await clickShelfControl(page, 'settings', 'appearance', settings);
    await settings.getByRole('combobox').first().selectOption('tr');
    await settings.locator('[data-settings-actions] .settings-save').click();

    const download = page.locator('[data-language-download]');
    await expect(download).toBeVisible();
    await expect(download.getByRole('button', { name: 'İndir', exact: true })).toBeVisible();
    await expect(download.getByRole('heading')).toBeVisible();
    await expect(download.locator('img')).toHaveCount(0);
    for (const width of [1536, 390]) {
        await page.setViewportSize({ width, height: 800 });
        await expect.poll(() => download.evaluate(panel => {
            const title = panel.querySelector('h2')!;
            return { panel: panel.scrollWidth - panel.clientWidth, title: title.scrollWidth - title.clientWidth };
        })).toEqual({ panel: 0, title: 0 });
    }
    await download.getByRole('button', { name: 'Mushafa devam et' }).click();
    await expect(download).toHaveCount(0);
});

test('configures the desktop reader shortcuts and applies them only on save', async ({ page }) => {
    await openReader(page);
    const settings = page.locator('[data-settings-dialog]');
    const aside = page.locator('.shelf-context-shortcuts');
    const help = aside.locator('[data-shelf-action="help"]');
    await expect(help).toHaveCount(0);
    await clickShelfControl(page, 'reading', 'reading-settings', settings);
    const options = settings.locator('[data-settings-reader-shortcuts]');
    await options.locator('summary').click();
    const checkbox = options.locator('[data-more-shortcut="help"]');
    await checkbox.check();
    await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('quran_app_settings')!).moreShortcuts?.help)).toBeUndefined();
    await settings.locator('[data-settings-actions] .settings-save').click();

    await expect(settings).toHaveCount(0);
    await expect(help).toBeVisible();
    await help.click();
    await expect(settings.locator('[data-settings-section="help"]')).toBeVisible();
});

test('uses the app practice tabs and returns to the selected quiz scope', async ({ page }) => {
    await openReader(page);
    const practice = page.locator('[data-web-mutashabihat-quiz]');
    await clickReaderControl(page.locator('[data-open-web-mutashabihat-quiz]'), practice);
    const hide = practice.locator('[data-practice-tab="hide"]');
    const similarities = practice.locator('[data-practice-tab="similarities"]');
    await expect(similarities).toHaveAttribute('aria-selected', 'true');
    await expect(practice.locator('[data-web-practice-scope]')).toHaveCount(7);
    const startingVerse = await page.locator('.swiper-slide-active [data-word-ayah]').first().getAttribute('data-word-ayah');
    await similarities.focus();
    await page.keyboard.press('ArrowLeft');
    await expect(hide).toBeFocused();
    await expect(page.locator('.swiper-slide-active [data-word-ayah]').first()).toHaveAttribute('data-word-ayah', startingVerse!);
    await expect(hide).toHaveAttribute('aria-selected', 'true');
    await practice.locator('.reading-practice-catalogue .reading-practice-card').first().click();
    await expect(practice.locator('[data-practice-option]')).toHaveCount(2);
    await page.keyboard.press('Escape');
    await similarities.click();
    const scope = practice.locator('[data-web-practice-scope="surah"]');
    await scope.click();
    const quiz = page.locator('[data-mutashabihat-quiz]');
    await expect(quiz.locator('.modal-title-icon')).toBeVisible();
    await quiz.locator('header button').first().click();
    await expect(scope).toBeFocused();
});

test('backs up recorded and imported audio independently and restores it without overwriting recordings', async ({ page, browser, baseURL }) => {
    test.setTimeout(120_000);
    const helper = await build({
        stdin: {
            resolveDir: process.cwd(),
            contents: "import { saveOwnRecitation, mergeImportedRecitations, readBackupRecitations } from './services/personalRecitations';"
                + "window.backupAudioTest = { saveOwnRecitation, mergeImportedRecitations, readBackupRecitations };",
        },
        bundle: true, write: false, format: 'iife', define: { 'import.meta.env': '{}' },
    });

    async function prepare(target: Page, samples: [number, number][], imported: [number, number][]) {
        await openReader(target);
        await target.addScriptTag({ content: helper.outputFiles[0].text });
        await target.evaluate(async ({ samples, imported }) => {
            const api = (window as any).backupAudioTest;
            const wave = (marker: number) => {
                const buffer = new ArrayBuffer(44 + 1600);
                const view = new DataView(buffer);
                const text = (offset: number, name: string) => new Uint8Array(buffer).set(new TextEncoder().encode(name), offset);
                text(0, 'RIFF');
                view.setUint32(4, buffer.byteLength - 8, true);
                text(8, 'WAVEfmt ');
                view.setUint32(16, 16, true);
                view.setUint16(20, 1, true);
                view.setUint16(22, 1, true);
                view.setUint32(24, 8000, true);
                view.setUint32(28, 16000, true);
                view.setUint16(32, 2, true);
                view.setUint16(34, 16, true);
                text(36, 'data');
                view.setUint32(40, buffer.byteLength - 44, true);
                view.setInt16(44, marker, true);
                return new Blob([buffer], { type: 'audio/wav' });
            };
            for (const [ayah, marker] of samples) await api.saveOwnRecitation(1, ayah, wave(marker));
            await api.mergeImportedRecitations('5e64ae10-6d5b-4b7a-8f2e-a87c12d0fb3c', 'قارئ تجريبي', 100,
                imported.map(([ayah, marker]) => ({ surah: 1, ayah, audio: wave(marker), updatedAt: 100 })));
        }, { samples, imported });
        const panel = target.locator('[data-personal-backup]');
        await clickShelfControl(target, 'library', 'backup', panel);
        return panel;
    }

    async function exportAudio(panel: Locator) {
        const pending = panel.page().waitForEvent('download');
        await panel.getByRole('button', { name: 'حفظ نسخة', exact: true }).click();
        const download = await pending;
        expect(download.suggestedFilename()).toBe('mushaf-personal-backup.mushaf-backup');
        const binary = await readFile(await download.path());
        expect(binary.subarray(0, 8).toString()).toBe('MSHFBKP2');
        const manifestEnd = 12 + binary.readUInt32BE(8);
        const manifest = JSON.parse(binary.subarray(12, manifestEnd).toString()) as {
            recitations: { id: string; name: string; recordings: { surah: number; ayah: number; bytes: number; type: string }[] }[];
        };
        expect(manifestEnd + manifest.recitations.flatMap(group => group.recordings).reduce((size, clip) => size + clip.bytes, 0))
            .toBe(binary.length);
        return { binary, manifest, manifestEnd };
    }

    const panel = await prepare(page, [[1, 11], [2, 12]], [[3, 23], [4, 24]]);
    const own = panel.getByRole('checkbox', { name: 'تلاواتي المسجّلة' });
    const imported = panel.getByRole('checkbox', { name: 'التلاوات المضافة إلى المكتبة' });
    await expect(own).not.toBeChecked();
    await expect(imported).not.toBeChecked();
    await own.check();
    expect((await exportAudio(panel)).manifest.recitations.map(group => group.name)).toEqual(['']);
    await own.uncheck();
    await imported.check();
    expect((await exportAudio(panel)).manifest.recitations.map(group => group.name)).toEqual(['قارئ تجريبي']);
    await own.check();
    const { binary, manifest, manifestEnd } = await exportAudio(panel);
    expect(manifest.recitations.map(group => group.recordings.map(clip => clip.ayah))).toEqual([[1, 2], [3, 4]]);
    expect(binary.readInt16LE(manifestEnd + 44)).toBe(11);

    const destination = await browser.newContext({ baseURL, serviceWorkers: 'block' });
    try {
        const target = await destination.newPage();
        const restorePanel = await prepare(target, [[1, 90]], [[3, 91]]);
        const input = restorePanel.locator('input[type="file"]');
        const snapshot = async () => target.evaluate(async () => {
            const groups = await (window as any).backupAudioTest.readBackupRecitations({ own: true, imported: true });
            return Promise.all(groups.map(async (group: { name: string; recordings: { ayah: number; audio: Blob }[] }) => ({
                name: group.name,
                clips: await Promise.all(group.recordings.map(async ({ ayah, audio }) => (
                    [ayah, new DataView(await audio.arrayBuffer()).getInt16(44, true)]
                ))),
            })));
        });
        const payload = (bytes: Buffer) => ({
            name: 'mushaf-personal-backup.mushaf-backup', mimeType: 'application/octet-stream', buffer: bytes,
        });

        const broken = Buffer.from(binary);
        broken[manifestEnd] = 0;
        await input.setInputFiles(payload(broken));
        await expect(restorePanel.getByRole('status')).toContainText('تعذّر فتح الملف');
        await expect(restorePanel.locator('#backup-preview')).toHaveCount(0);
        expect(await snapshot()).toEqual([{ name: '', clips: [[1, 90]] }, { name: 'قارئ تجريبي', clips: [[3, 91]] }]);

        for (let i = 0; i < 2; i++) {
            await input.setInputFiles(payload(binary));
            await expect(restorePanel.locator('[data-backup-audio-count]')).toContainText(/[٢2] مسجّلة، [٢2] مضافة/);
            await restorePanel.getByRole('button', { name: 'استعادة', exact: true }).click();
            await expect(restorePanel.getByRole('status')).toContainText(i === 0 ? /أُضيف [٢2] عنصر/ : /أُضيف [٠0] عنصر/);
            expect(await snapshot()).toEqual([
                { name: '', clips: [[1, 90], [2, 12]] },
                { name: 'قارئ تجريبي', clips: [[3, 91], [4, 24]] },
            ]);
        }
    } finally {
        await destination.close();
    }
});
