import { chromium, devices, expect, test, type Locator, type Page } from '@playwright/test';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { allowWebTajweedFonts } from './web-reader-fonts';

type Clip = { surah: number; ayah: number; duration: number };
type Reader = { id: string; name: string; authorId?: string; clips: Clip[] };
type Playback = { duration: number; currentTime: number };

declare global {
    interface Window {
        recitationShareHost?: { available: boolean; files: File[] };
    }
}

const authorId = '5e64ae10-6d5b-4b7a-8f2e-a87c12d0fb3c';

function wave(seconds: number, amplitude = 1000, rate = 8000) {
    const samples = Math.round(seconds * rate);
    const bytes = Buffer.alloc(44 + samples * 2);
    bytes.write('RIFF');
    bytes.writeUInt32LE(bytes.length - 8, 4);
    bytes.write('WAVEfmt ', 8);
    bytes.writeUInt32LE(16, 16);
    bytes.writeUInt16LE(1, 20);
    bytes.writeUInt16LE(1, 22);
    bytes.writeUInt32LE(rate, 24);
    bytes.writeUInt32LE(rate * 2, 28);
    bytes.writeUInt16LE(2, 32);
    bytes.writeUInt16LE(16, 34);
    bytes.write('data', 36);
    bytes.writeUInt32LE(samples * 2, 40);
    for (let i = 0; i < samples; i++) {
        bytes.writeInt16LE(Math.round(Math.sin(i * 2 * Math.PI * 440 / rate) * amplitude), 44 + i * 2);
    }
    return bytes;
}

function container(signature: string, manifest: unknown, clips: Buffer[]) {
    const json = Buffer.from(JSON.stringify(manifest));
    const header = Buffer.alloc(12);
    header.write(signature);
    header.writeUInt32BE(json.length, 8);
    return Buffer.concat([header, json, ...clips]);
}

function makeRecitationImport(clips: Clip[]) {
    const sounds = clips.map(clip => wave(clip.duration));
    return {
        name: 'reader.mushaf-recitation',
        mimeType: 'application/octet-stream',
        buffer: container('MSHFREC1', {
            authorId, authorName: 'قارئ مستورد', createdAt: 1000,
            recordings: clips.map(({ surah, ayah }, index) => ({
                surah, ayah, type: 'audio/wav', size: sounds[index].length, updatedAt: 1000,
            })),
        }, sounds),
    };
}

function makeBackup(readers: Reader[]) {
    const sounds: Buffer[] = [];
    const recitations = readers.map(({ id, name, authorId, clips }) => ({
        id, name, authorId, updatedAt: 1000,
        recordings: clips.map(({ surah, ayah, duration }) => {
            const sound = wave(duration);
            sounds.push(sound);
            return { surah, ayah, type: 'audio/wav', bytes: sound.length, updatedAt: 1000 };
        }),
    }));
    return {
        name: 'recorded-reader.mushaf-backup',
        mimeType: 'application/octet-stream',
        buffer: container('MSHFBKP2', {
            format: 'mushaf-personal-backup', version: 1, createdAt: 1000, recitations,
            pageBookmarks: [], verseBookmarks: [], ayahRatings: [], surahRatings: [], wordReviews: [], notes: [],
        }, sounds),
    };
}

async function openReader(page: Page, startPage = 4) {
    await page.addInitScript(start => {
        localStorage.setItem('hasSeenTour', 'true');
        localStorage.setItem('quran_language_selected', 'true');
        localStorage.setItem('quran_last_page', String(start));
        localStorage.setItem('quran_app_settings', JSON.stringify({ language: 'ar', theme: 'classic-mushaf' }));
        localStorage.setItem('mushaf_measurement_choice_v1', JSON.stringify({ version: 1, age: 'unknown', allowed: false }));
        const ended: Playback[] = [];
        (window as Window & { recordedPlayback?: Playback[] }).recordedPlayback = ended;
        const observed = new WeakSet<HTMLMediaElement>();
        const play = HTMLMediaElement.prototype.play;
        HTMLMediaElement.prototype.play = function () {
            if (this.src.startsWith('blob:') && !observed.has(this)) {
                observed.add(this);
                // Observe the final position before the player's ended handler disposes the element.
                this.addEventListener('ended', () => {
                    ended.push({ duration: this.duration, currentTime: this.currentTime });
                }, { capture: true, once: true });
            }
            return play.call(this);
        };
    }, startPage);
    // Ensure that the player can read these audio clips without retrieving any online reciter.
    await page.route(/^https?:\/\//, route => ['127.0.0.1', 'localhost'].includes(new URL(route.request().url()).hostname)
        ? route.continue() : route.abort());
    await page.goto('/');
    await expect(page.locator('.swiper-slide-active [data-word-surah]').first()).toBeVisible();
}

async function clickShelfAction(page: Page, category: string, action: string) {
    const mobileMenu = page.locator('[data-mobile-shelf-trigger]');
    if (await mobileMenu.isVisible() && !await page.locator('#mobile-mushaf-shelf').isVisible()) await mobileMenu.click();
    const tab = page.locator(`[data-shelf-category="${category}"]`);
    if (await tab.getAttribute('aria-expanded') !== 'true') await tab.click();
    await page.locator(`[data-shelf-panel] [data-shelf-action="${action}"]`).click();
}

async function playback(page: Page) {
    return page.evaluate(() => (window as Window & { recordedPlayback?: Playback[] }).recordedPlayback ?? []);
}

async function openBackupSettings(page: Page) {
    const settings = page.locator('[data-settings-dialog]');
    await clickShelfAction(page, 'library', 'backup');
    const backup = settings.locator('[data-personal-backup]');
    return { settings, backup };
}

async function openRecordingsLibrary(page: Page) {
    await clickShelfAction(page, 'library', 'recordings-library');
    return page.locator('[data-personal-recitations]');
}

async function importRecitationFromLibrary(page: Page, clips: Clip[]) {
    const library = await openRecordingsLibrary(page);
    await library.locator('#recitation-tab-imported').click();
    await library.getByRole('button', { name: 'استيراد ملف', exact: true }).click();
    await library.getByTestId('recitation-import-file').setInputFiles(makeRecitationImport(clips));
    await library.getByRole('button', { name: 'إضافة التسجيلات', exact: true }).click();
    await expect(library.getByText('أُضيفت التسجيلات إلى قائمة القرّاء.')).toBeVisible();
    await library.getByRole('button', { name: 'رجوع إلى المكتبة', exact: true }).click();
    return library;
}

test('plays an imported recitation inside the Mushaf from its first saved verse', async ({ page }) => {
    await openReader(page);
    const library = await importRecitationFromLibrary(page, [
        { surah: 1, ayah: 3, duration: .42 }, { surah: 1, ayah: 4, duration: .62 },
    ]);
    await library.getByRole('button', { name: 'الفاتحة', exact: true }).click();

    const player = page.locator('#tour-audio-player');
    await expect(player).toHaveAttribute('data-selected-reciter', 'local:' + authorId);
    await expect(player.locator('select option:checked')).toHaveText('قارئ مستورد');
    await expect(page.locator('.swiper-slide-active [data-word-surah="1"]').first()).toBeVisible();
    // Opening a surah sets up the player. Audio begins when the user presses play.
    expect(await playback(page)).toEqual([]);
    await page.locator('[data-shelf-category="review"]').click();
    await page.locator('[data-shelf-panel] [data-shelf-action="hide-practice"]').click();
    const practice = page.locator('[data-web-mutashabihat-quiz]');
    await practice.locator('#tour-btn-TOGGLE_FIRST_WORD').click();
    await practice.locator('[data-practice-option="1"]').click();
    const hidden = page.locator('.swiper-slide-active [data-reveal-key]');
    await expect(hidden.first()).toBeAttached();
    await player.getByRole('button', { name: 'تلاوة الآية', exact: true }).click();
    await expect(hidden).toHaveCount(0);
    await expect.poll(async () => (await playback(page)).length).toBe(2);
    const clips = await playback(page);
    expect(clips[0].duration).toBeCloseTo(.42, 2);
    expect(clips[1].duration).toBeCloseTo(.62, 2);
    expect(clips.every(clip => clip.currentTime > 0)).toBe(true);
    await expect(page.getByText(/غير مسجّلة لهذا القارئ/)).toContainText(/[٥5]/);
});

test('mobile recitation controls hide while playing and return on a tap outside the words', async ({ browser, baseURL }) => {
    test.setTimeout(55_000);
    const context = await browser.newContext({ ...devices['Pixel 7'], baseURL, viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
    try {
        const page = await context.newPage();
        await openReader(page);
        const library = await importRecitationFromLibrary(page, [{ surah: 2, ayah: 17, duration: 16 }]);
        await library.getByRole('button', { name: 'البقرة', exact: true }).tap();
        const player = page.locator('[data-mobile-recitation-player]');
        await expect(player.locator('#tour-audio-player')).toHaveAttribute('data-selected-reciter', 'local:' + authorId);
        await player.getByRole('button', { name: 'تلاوة الآية', exact: true }).tap();
        const playPause = player.locator('.shelf-playback-controls').getByRole('button', { name: 'تلاوة الآية', exact: true });
        await expect(playPause).toHaveAttribute('aria-pressed', 'true');
        await expect(player).toBeHidden({ timeout: 8000 });

        const active = page.locator('main .swiper-slide-active');
        await active.locator('[data-word-surah]:not([data-open-ayah-options])').first().tap();
        await expect(player).toBeHidden();
        await active.locator('.page-header').tap();
        await expect(player).toBeVisible();
        await expect(playPause).toHaveAttribute('aria-pressed', 'true');
        await expect.poll(async () => (await playback(page)).length, { timeout: 19000 }).toBe(1);
        expect((await playback(page))[0].currentTime).toBeCloseTo(16, 1);
    } finally {
        await context.close();
    }
});

test('keeps all right-hand menus fully visible during recitation with the Tajweed legend open', async ({ page }) => {
    await page.setViewportSize({ width: 1536, height: 650 });
    await openReader(page, 1);
    await allowWebTajweedFonts(page);
    const panel = page.locator('[data-shelf-panel]');
    await panel.locator('[data-shelf-action="tajweed"]').click();
    const legend = page.locator('[data-web-tajweed-colors]');
    await expect(legend).toHaveAttribute('open', '');
    await expect(page.locator('.swiper-slide-active [data-web-tajweed-page="1"]')).toBeVisible();

    const library = await importRecitationFromLibrary(page, [{ surah: 1, ayah: 1, duration: 75 }]);
    await library.getByRole('button', { name: 'الفاتحة', exact: true }).click();
    const player = page.locator('[data-shelf-embedded-player]');
    await player.getByRole('button', { name: 'تلاوة الآية', exact: true }).click();
    const row = player.locator('.shelf-playback-controls');
    await expect(row.getByRole('button', { name: 'تلاوة الآية', exact: true })).toHaveAttribute('aria-pressed', 'true');
    for (const speed of ['1x', '1.25x', '1.5x']) await row.getByText(speed, { exact: true }).click();
    await expect(row.getByText('1.75x', { exact: true })).toBeVisible();

    for (const viewport of [{ width: 1536, height: 650 }, { width: 1024, height: 700 }]) {
        await page.setViewportSize(viewport);
        await expect.poll(() => row.evaluate(controls => {
            const bounds = controls.getBoundingClientRect();
            const buttons = Array.from(controls.querySelectorAll('button'), button => button.getBoundingClientRect());
            const centers = buttons.map(box => box.y + box.height / 2);
            return {
                count: buttons.length,
                singleRow: Math.max(...centers) - Math.min(...centers) <= 1,
                fits: buttons.every(box => box.x >= bounds.x && box.right <= bounds.right + 1),
            };
        })).toEqual({ count: 8, singleRow: true, fits: true });

        for (const section of ['review', 'audio', 'library', 'settings', 'reading']) {
            const entry = page.locator(`[data-shelf-category="${section}"]`);
            if (await entry.getAttribute('aria-expanded') !== 'true') await entry.click();
            await expect(panel).toHaveAttribute('data-shelf-panel', section);
            await expect.poll(() => panel.evaluate(menu => menu.scrollHeight - menu.clientHeight), {
                message: `${section} fits at ${viewport.width}×${viewport.height}`,
            }).toBeLessThanOrEqual(1);
            await expect(panel.locator('[data-shelf-action]').last()).toBeInViewport();
            await expect(row.getByRole('button', { name: 'إغلاق', exact: true })).toBeInViewport();
            await expect(legend).toHaveAttribute('open', '');
        }
    }

    await row.getByRole('button', { name: 'إغلاق', exact: true }).click();
    await expect(player).toHaveCount(0);
    await expect(legend).toBeVisible();
});

test('the desktop recorder leaves the reading controls available and saves a take before switching windows', async ({ baseURL }, testInfo) => {
    const microphonePath = testInfo.outputPath('dock-microphone.wav');
    await mkdir(testInfo.outputDir, { recursive: true });
    await writeFile(microphonePath, wave(2, 12000, 48000));
    const browser = await chromium.launch({
        channel: testInfo.project.use.channel,
        args: [
            '--use-fake-device-for-media-stream',
            '--use-fake-ui-for-media-stream',
            '--use-file-for-fake-audio-capture=' + microphonePath,
        ],
    });

    try {
        const context = await browser.newContext({
            baseURL, serviceWorkers: 'block', permissions: ['microphone'], viewport: { width: 1536, height: 768 },
        });
        const page = await context.newPage();
        await openReader(page, 1);
        await page.locator('[data-shelf-category="audio"]').click();
        const record = page.locator('[data-shelf-panel] [data-shelf-action="record-ayah"]');
        const index = page.locator('.shelf-reading-actions [data-shelf-action="index"]');
        const search = page.locator('.shelf-reading-actions [data-shelf-action="search"]');
        const recorder = page.getByTestId('ayah-recording-dialog');
        const question = recorder.getByTestId('ayah-recording-switch');
        const start = recorder.getByTestId('ayah-recording-start');
        const draft = recorder.getByTestId('ayah-recording-draft-audio');

        await record.click();
        await expect(recorder).toHaveAttribute('aria-modal', 'false');
        await index.click();
        await expect(page.locator('#surah-index-title')).toBeVisible();
        await expect(recorder).toHaveCount(0);

        await record.click();
        await start.click();
        await expect(recorder.getByRole('status').filter({ hasText: 'تم التقاط الصوت' })).toBeVisible();
        await search.click();
        await expect(question).toBeVisible();
        await expect(draft).toBeVisible();
        await question.getByRole('button', { name: 'متابعة التعديل' }).click();
        await expect(question).toHaveCount(0);
        await expect(draft).toBeVisible();
        await search.click();
        await recorder.getByTestId('ayah-recording-save').click();
        await expect(page.locator('[data-search-panel]')).toBeVisible();
        await expect(recorder).toHaveCount(0);

        await record.click();
        await expect(recorder.getByTestId('ayah-recording-saved-audio')).toBeVisible();
    } finally {
        await browser.close();
    }
});

test('plays restored library and personal recordings as selectable sources', async ({ page }) => {
    await openReader(page);
    const { backup } = await openBackupSettings(page);
    await backup.locator('input[type="file"]').setInputFiles(makeBackup([
        { id: 'local:own', name: '', clips: [{ surah: 1, ayah: 2, duration: .58 }] },
        { id: 'local:import:85454c06-6acd-429a-bcb8-1098213c73cb', name: 'قارئ مستعاد', authorId,
            clips: [{ surah: 2, ayah: 6, duration: .76 }] },
    ]));
    await expect(backup.locator('[data-backup-audio-count]')).toBeVisible();
    await backup.getByRole('button', { name: 'استعادة', exact: true }).click();
    await expect(backup.getByRole('status')).toContainText(/أُضيف [٢2] عنصر/);

    const player = page.locator('#tour-audio-player');
    await clickShelfAction(page, 'audio', 'audio-player');
    await expect(player).toBeVisible();
    const reader = player.locator('select');
    await reader.selectOption({ label: 'قارئ مستعاد' });
    await player.locator('[data-reader-surahs-shortcut]').click();
    const source = page.locator('[data-reciter-surahs="imported"]');
    await source.getByRole('button', { name: 'البقرة', exact: true }).click();
    await expect(source).toHaveCount(0);
    await player.getByRole('button', { name: 'تلاوة الآية', exact: true }).click();
    await expect.poll(async () => (await playback(page)).length).toBe(1);
    expect((await playback(page))[0].duration).toBeCloseTo(.76, 2);
    await expect(page.getByText(/غير مسجّلة لهذا القارئ/)).toContainText(/[٧7]/);

    await reader.selectOption('local:own');
    await player.locator('[data-reader-surahs-shortcut]').click();
    await page.locator('[data-reciter-surahs="own"]').getByRole('button', { name: 'الفاتحة', exact: true }).click();
    await player.getByRole('button', { name: 'تلاوة الآية', exact: true }).click();
    await expect.poll(async () => (await playback(page)).length).toBe(2);
    expect((await playback(page))[1].duration).toBeCloseTo(.58, 2);
});

test('exports one recording from the library and plays the imported file in another browser', async ({ page, baseURL }, testInfo) => {
    test.setTimeout(90_000);
    await page.addInitScript(() => {
        const shareHost = { available: false, files: [] as File[] };
        window.recitationShareHost = shareHost;
        Object.defineProperties(navigator, {
            canShare: { value: ({ files }: ShareData) => shareHost.available && Boolean(files?.length) },
            share: { value: async ({ files }: ShareData) => { shareHost.files = files ?? []; } },
        });
    });
    await openReader(page);
    const { settings, backup } = await openBackupSettings(page);
    // Start with two saved recordings and choose only one from the library.
    await backup.locator('input[type="file"]').setInputFiles(makeBackup([
        { id: 'local:own', name: '', clips: [{ surah: 1, ayah: 2, duration: .45 }, { surah: 1, ayah: 4, duration: .63 }] },
    ]));
    await backup.getByRole('button', { name: 'استعادة', exact: true }).click();
    await expect(backup.getByRole('status')).toContainText(/أُضيف [٢2] عنصر/);
    await settings.locator('.settings-close').click();

    const library = await openRecordingsLibrary(page);
    await library.getByRole('button', { name: /مشاركة التسجيل.*[٤4]/ }).click();
    const send = library.getByRole('tabpanel', { name: 'إرسال تسجيلاتي' });
    await expect(send.getByRole('radio', { name: 'ملف للاستيراد في المصحف' })).toBeChecked();
    await expect(send.getByRole('spinbutton', { name: 'من الآية' })).toHaveValue('4');
    await expect(send.getByRole('spinbutton', { name: 'إلى الآية' })).toHaveValue('4');
    const authorName = 'قارئ من المكتبة';
    await send.getByRole('textbox', { name: 'اسم صاحب التسجيل' }).fill(authorName);
    await send.getByRole('button', { name: 'تجهيز الملف' }).click();
    const share = send.getByRole('button', { name: 'مشاركة الملف', exact: true });
    const save = send.getByRole('button', { name: 'حفظ نسخة على الجهاز', exact: true });
    await expect(save).toHaveClass(/dialog-action--primary/);
    await expect(share).toHaveCount(0);
    const downloadEvent = page.waitForEvent('download');
    await save.click();
    const download = await downloadEvent;
    const filename = download.suggestedFilename();
    expect(filename).toMatch(/\.mushaf-recitation$/);
    const downloadPath = testInfo.outputPath(filename);
    await download.saveAs(downloadPath);
    const bytes = await readFile(downloadPath);
    expect(bytes.subarray(0, 8).toString()).toBe('MSHFREC1');
    const audioOffset = 12 + bytes.readUInt32BE(8);
    const manifest = JSON.parse(bytes.subarray(12, audioOffset).toString());
    expect(manifest.authorName).toBe(authorName);
    expect(manifest.recordings).toEqual([expect.objectContaining({ surah: 1, ayah: 4, type: 'audio/wav' })]);
    expect(bytes.subarray(audioOffset)).toEqual(wave(.63));

    // A browser with a share sheet must receive exactly the file offered for local saving.
    await page.evaluate(() => {
        if (!window.recitationShareHost) throw new Error('The test share host was not initialized');
        window.recitationShareHost.available = true;
    });
    await library.locator('#recitation-tab-own').click();
    await library.locator('#recitation-tab-send').click();
    await share.click();
    const shared = await page.evaluate(async () => {
        const files = window.recitationShareHost?.files ?? [];
        return Promise.all(files.map(async file => ({
            name: file.name, type: file.type, bytes: Array.from(new Uint8Array(await file.arrayBuffer())),
        })));
    });
    expect(shared).toHaveLength(1);
    expect(shared[0]).toMatchObject({ name: filename, type: 'application/octet-stream' });
    expect(Buffer.from(shared[0].bytes)).toEqual(bytes);

    const receiver = await chromium.launch({ channel: process.env.RECITATION_DESTINATION_CHANNEL || undefined });
    try {
        const context = await receiver.newContext({ baseURL, serviceWorkers: 'block' });
        const recipient = await context.newPage();
        await openReader(recipient);
        const imported = await openRecordingsLibrary(recipient);
        await imported.locator('#recitation-tab-imported').click();
        await expect(imported.getByText('لم تُضف تلاوات لأي قارئ بعد.')).toBeVisible();
        await imported.getByRole('button', { name: 'استيراد ملف', exact: true }).click();
        await imported.getByTestId('recitation-import-file').setInputFiles(downloadPath);
        await imported.getByRole('button', { name: 'إضافة التسجيلات', exact: true }).click();
        await expect(imported.getByText('أُضيفت التسجيلات إلى قائمة القرّاء.')).toBeVisible();
        await imported.getByRole('button', { name: 'رجوع إلى المكتبة', exact: true }).click();
        await imported.getByRole('button', { name: 'الفاتحة', exact: true }).click();
        const player = recipient.locator('#tour-audio-player');
        await expect(player.locator('select option:checked')).toHaveText(authorName);
        await player.getByRole('button', { name: 'تلاوة الآية', exact: true }).click();
        await expect.poll(async () => (await playback(recipient)).length).toBe(1);
        const [clip] = await playback(recipient);
        expect(clip.duration).toBeCloseTo(.63, 2);
        expect(clip.currentTime).toBeGreaterThan(0);
        await expect(recipient.getByText(/غير مسجّلة لهذا القارئ/)).toContainText(/[٥5]/);
    } finally {
        await receiver.close();
    }
});

test('records consecutive verses, exports their audio, and plays it after restoring into a clean browser context', async ({ baseURL }, testInfo) => {
    test.setTimeout(90_000);
    const microphonePath = testInfo.outputPath('synthetic-microphone.wav');
    await mkdir(testInfo.outputDir, { recursive: true });
    await writeFile(microphonePath, wave(2, 12000, 48000));
    const browser = await chromium.launch({
        args: [
            '--use-fake-device-for-media-stream',
            '--use-fake-ui-for-media-stream',
            '--use-file-for-fake-audio-capture=' + microphonePath,
        ],
    });
    try {
        const source = await browser.newContext({
            baseURL, serviceWorkers: 'block', permissions: ['microphone'], viewport: { width: 430, height: 860 },
        });
        const page = await source.newPage();
        await openReader(page, 1);
        const verseOptions = page.locator('.swiper-slide-active [data-open-ayah-options="1:5"]');
        const menu = page.locator('[data-ayah-options]');
        const recorder = page.getByTestId('ayah-recording-dialog');
        const start = recorder.getByTestId('ayah-recording-start');
        const stop = recorder.getByTestId('ayah-recording-stop');
        const draft = recorder.getByTestId('ayah-recording-draft-audio');
        const showText = recorder.getByTestId('ayah-recording-show-text');
        const session = recorder.getByTestId('ayah-recording-session');

        const recordDraft = async () => {
            await expect(stop).toBeVisible();
            await expect(recorder.getByRole('status').filter({ hasText: 'تم التقاط الصوت' })).toBeVisible();
            await stop.click();
            await expect(draft).toBeVisible();
            return draft.evaluate(async player => {
                const response = await fetch((player as HTMLAudioElement).src);
                const digest = await crypto.subtle.digest('SHA-256', await response.arrayBuffer());
                return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
            });
        };

        await verseOptions.click();
        await menu.getByRole('button', { name: 'سجّل بصوتي' }).click();
        await expect(recorder.getByTestId('ayah-recording-verse-text')).toBeVisible();
        await showText.uncheck();
        await start.click();
        const firstClip = await recordDraft();
        await recorder.getByTestId('ayah-recording-save-and-next').click();
        await expect(recorder).toContainText('1:6');
        await expect(showText).not.toBeChecked();
        await expect(session).toHaveAttribute('data-saved-ayah-count', '1');
        const secondClip = await recordDraft();
        await recorder.getByTestId('ayah-recording-save').click();
        await expect(session).toHaveAttribute('data-saved-ayah-count', '2');
        await expect(recorder.getByTestId('ayah-recording-saved-audio')).toBeVisible();
        await page.keyboard.press('Escape');
        await expect(recorder).toHaveCount(0);
        await expect(menu.locator('[data-has-recording="true"]')).toBeVisible();

        await page.reload();
        await verseOptions.click();
        await menu.locator('[data-has-recording="true"]').click();
        await expect(showText).not.toBeChecked();
        await expect(recorder.getByTestId('ayah-recording-saved-audio')).toBeVisible();
        await recorder.locator('[data-ayah-dialog-button="close"]').click();
        await menu.locator('[data-ayah-dialog-button="close"]').click();
        const { backup } = await openBackupSettings(page);
        await backup.getByRole('checkbox', { name: 'تلاواتي المسجّلة' }).check();
        const downloadEvent = page.waitForEvent('download');
        await backup.getByRole('button', { name: 'حفظ نسخة', exact: true }).click();
        const download = await downloadEvent;
        const file = await download.path();
        const bytes = await readFile(file);
        expect(bytes.subarray(0, 8).toString()).toBe('MSHFBKP2');
        let offset = 12 + bytes.readUInt32BE(8);
        const manifest = JSON.parse(bytes.subarray(12, offset).toString());
        expect(manifest.recitations).toHaveLength(1);
        expect(manifest.recitations[0].id).toBe('local:own');
        const clips = manifest.recitations[0].recordings as { surah: number; ayah: number; bytes: number }[];
        expect(clips.map(({ surah, ayah }) => [surah, ayah])).toEqual([[1, 5], [1, 6]]);
        expect(clips.map(clip => {
            const digest = createHash('sha256').update(bytes.subarray(offset, offset + clip.bytes)).digest('hex');
            offset += clip.bytes;
            return digest;
        })).toEqual([firstClip, secondClip]);
        expect(offset).toBe(bytes.length);

        const fresh = await browser.newContext({ baseURL, serviceWorkers: 'block' });
        try {
            const restored = await fresh.newPage();
            await openReader(restored);
            const destination = await openBackupSettings(restored);
            await destination.backup.locator('input[type="file"]').setInputFiles({
                name: download.suggestedFilename(), mimeType: 'application/octet-stream', buffer: bytes,
            });
            await expect(destination.backup.locator('[data-backup-audio-count]')).toBeVisible();
            await destination.backup.getByRole('button', { name: 'استعادة', exact: true }).click();
            await expect(destination.backup.getByRole('status')).toContainText(/أُضيف [٢2] عنصر/);

            const player = restored.locator('#tour-audio-player');
            await clickShelfAction(restored, 'audio', 'audio-player');
            await player.locator('select').selectOption('local:own');
            await player.locator('[data-reader-surahs-shortcut]').click();
            const surahs = restored.locator('[data-reciter-surahs="own"]');
            await surahs.getByRole('button', { name: 'الفاتحة', exact: true }).click();
            await player.getByRole('button', { name: 'تلاوة الآية', exact: true }).click();
            await expect.poll(async () => (await playback(restored)).length).toBe(2);
            expect((await playback(restored)).every(clip => clip.currentTime > 0)).toBe(true);
            await expect(restored.getByText(/غير مسجّلة لهذا القارئ/)).toContainText(/[٧7]/);
        } finally {
            await fresh.close();
        }
    } finally {
        await browser.close();
    }
});
