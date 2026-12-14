import { expect, test, type Locator, type Page } from '@playwright/test';

type Clip = { surah: number; ayah: number; duration: number };
type Reader = { id: string; name: string; authorId?: string; clips: Clip[] };
type Playback = { duration: number; currentTime: number };

const authorId = '5e64ae10-6d5b-4b7a-8f2e-a87c12d0fb3c';

function wave(seconds: number) {
    const rate = 8000;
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
        bytes.writeInt16LE(Math.round(Math.sin(i * Math.PI / 10) * 1000), 44 + i * 2);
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

async function openReader(page: Page) {
    await page.addInitScript(() => {
        localStorage.setItem('hasSeenTour', 'true');
        localStorage.setItem('quran_language_selected', 'true');
        localStorage.setItem('quran_last_page', '4');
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
    });
    // Ensure that the player can read these audio clips without retrieving any online reciter.
    await page.route(/^https?:\/\//, route => ['127.0.0.1', 'localhost'].includes(new URL(route.request().url()).hostname)
        ? route.continue() : route.abort());
    await page.goto('/');
    await expect(page.locator('.swiper-slide-active [data-word-surah]').first()).toBeVisible();
}

async function openControl(page: Page, opener: Locator, destination: Locator) {
    const navigation = page.locator('#navigation-bar');
    await expect(async () => {
        if (await destination.isVisible()) return;
        if (await navigation.evaluate(node => getComputedStyle(node).pointerEvents === 'none')) {
            await page.locator('main').dispatchEvent('click');
        }
        await opener.click({ timeout: 1800 });
        await expect(destination).toBeVisible({ timeout: 900 });
    }).toPass({ timeout: 15_000 });
}

async function playback(page: Page) {
    return page.evaluate(() => (window as Window & { recordedPlayback?: Playback[] }).recordedPlayback ?? []);
}

test('plays an imported recitation inside the Mushaf from its first saved verse', async ({ page }) => {
    await openReader(page);
    const more = page.locator('[data-web-reading-more]');
    await openControl(page, page.locator('[data-open-web-reading-more]'), more);
    await more.locator('[data-reading-action="recordings-library"]').click();
    const library = page.locator('[data-personal-recitations]');
    await library.locator('#recitation-tab-imported').click();
    await library.getByRole('button', { name: 'استيراد ملف', exact: true }).click();
    await library.getByTestId('recitation-import-file').setInputFiles(makeRecitationImport([
        { surah: 1, ayah: 3, duration: .42 }, { surah: 1, ayah: 4, duration: .62 },
    ]));
    await library.getByRole('button', { name: 'إضافة التسجيلات', exact: true }).click();
    await expect(library.getByText('أُضيفت التسجيلات إلى قائمة القرّاء.')).toBeVisible();
    await library.getByRole('button', { name: 'رجوع إلى المكتبة', exact: true }).click();
    await library.getByRole('button', { name: 'الفاتحة', exact: true }).click();

    const player = page.locator('#tour-audio-player');
    await expect(player).toHaveAttribute('data-selected-reciter', 'local:' + authorId);
    await expect(player.locator('select option:checked')).toHaveText('قارئ مستورد');
    await expect(page.locator('.swiper-slide-active [data-word-surah="1"]').first()).toBeVisible();
    // Opening a surah sets up the player. Audio begins when the user presses play.
    expect(await playback(page)).toEqual([]);
    await player.getByRole('button', { name: 'تلاوة الآية', exact: true }).click();
    await expect.poll(async () => (await playback(page)).length).toBe(2);
    const clips = await playback(page);
    expect(clips[0].duration).toBeCloseTo(.42, 2);
    expect(clips[1].duration).toBeCloseTo(.62, 2);
    expect(clips.every(clip => clip.currentTime > 0)).toBe(true);
    await expect(page.getByText(/غير مسجّلة لهذا القارئ/)).toContainText(/[٥5]/);
});

test('plays restored library and personal recordings as selectable sources', async ({ page }) => {
    await openReader(page);
    const settings = page.locator('[data-settings-dialog]');
    await openControl(page, page.locator('#tour-settings-btn'), settings);
    await settings.locator('[data-settings-section-button="audio"]').click();
    const backup = settings.locator('[data-personal-backup]');
    await backup.locator('summary').click();
    await backup.locator('input[type="file"]').setInputFiles(makeBackup([
        { id: 'local:own', name: '', clips: [{ surah: 1, ayah: 2, duration: .58 }] },
        { id: 'local:import:85454c06-6acd-429a-bcb8-1098213c73cb', name: 'قارئ مستعاد', authorId,
            clips: [{ surah: 2, ayah: 6, duration: .76 }] },
    ]));
    await expect(backup.locator('[data-backup-audio-count]')).toBeVisible();
    await backup.getByRole('button', { name: 'استعادة', exact: true }).click();
    await expect(backup.getByRole('status')).toContainText(/أُضيف [٢2] عنصر/);

    const player = page.locator('#tour-audio-player');
    await settings.getByRole('button', { name: 'تلاوة الآيات', exact: true }).click();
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
