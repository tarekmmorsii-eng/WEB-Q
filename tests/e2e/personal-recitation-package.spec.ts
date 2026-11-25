import { expect, test, type Page } from '@playwright/test';
import { build } from 'esbuild';
import type * as recordings from '../../services/personalRecitations';
import type * as packages from '../../services/personalRecitationPackage';

declare global {
    interface Window {
        recitationFixture: {
            recordings: typeof recordings;
            packages: typeof packages;
            audio(sample: number): Blob;
            readSample(audio: Blob | null): Promise<number | null>;
            openLibrary(): void;
            openedRecording: recordings.RecitationVerse | null;
            sharedPackages: File[];
        };
    }
}

const ORIGIN = 'https://mushaf-recitation.test';
let harness: string;

test.beforeAll(async () => {
    const bundle = await build({
        stdin: {
            resolveDir: process.cwd(),
            contents: `
                import { createElement } from 'react';
                import { createRoot } from 'react-dom/client';
                import PersonalRecitationsModal from './components/PersonalRecitationsModal';
                import * as recordings from './services/personalRecitations';
                import * as packages from './services/personalRecitationPackage';

                function audio(sample) {
                    const wave = new DataView(new ArrayBuffer(46));
                    wave.setUint32(0, 0x52494646); // RIFF
                    wave.setUint32(4, 38, true);
                    wave.setUint32(8, 0x57415645); // WAVE
                    wave.setUint32(12, 0x666d7420); // fmt
                    wave.setUint32(16, 16, true);
                    wave.setUint16(20, 1, true); // PCM
                    wave.setUint16(22, 1, true); // Mono
                    wave.setUint32(24, 16000, true);
                    wave.setUint32(28, 32000, true);
                    wave.setUint16(32, 2, true);
                    wave.setUint16(34, 16, true);
                    wave.setUint32(36, 0x64617461); // data
                    wave.setUint32(40, 2, true);
                    wave.setInt16(44, sample, true);
                    return new Blob([wave.buffer], { type: 'audio/wav' });
                }

                async function readSample(audio) {
                    return audio ? new DataView(await audio.arrayBuffer()).getInt16(44, true) : null;
                }

                function openLibrary() {
                    Object.defineProperties(navigator, {
                        canShare: { configurable: true, value: ({ files }) => Boolean(files?.length) },
                        share: { configurable: true, value: async ({ files }) => {
                            window.recitationFixture.sharedPackages.push(...files);
                        } },
                    });
                    createRoot(document.getElementById('root')).render(createElement(PersonalRecitationsModal, {
                        language: 'ar', onClose() {}, onOpenRecording(verse) {
                            window.recitationFixture.openedRecording = verse;
                        },
                    }));
                }

                window.recitationFixture = {
                    recordings, packages, audio, readSample, openLibrary, openedRecording: null, sharedPackages: [],
                };
            `,
        },
        bundle: true,
        write: false,
        jsx: 'automatic',
        define: { 'import.meta.env': '{}' },
    });
    harness = bundle.outputFiles[0].text;
});

async function openHarness(page: Page): Promise<void> {
    await page.route(`${ORIGIN}/`, route => route.fulfill({ contentType: 'text/html', body: '<!doctype html><div id="root"></div>' }));
    await page.goto(`${ORIGIN}/`);
    await page.addScriptTag({ content: harness });
}

test('exports a range across surahs and adds incremental updates to one reader in an independent browser context', async ({ page, browser }) => {
    await openHarness(page);
    const transfer = await page.evaluate(async () => {
        const { recordings, packages, audio } = window.recitationFixture;
        await recordings.saveOwnRecitation(1, 6, audio(16));
        await recordings.saveOwnRecitation(1, 7, audio(17));
        await recordings.saveOwnRecitation(2, 1, audio(21));
        const first = await packages.createRecitationPackage('المعلّم', { startSurah: 1, startAyah: 7, endSurah: 2, endAyah: 1 });

        await recordings.saveOwnRecitation(2, 1, audio(31));
        await recordings.saveOwnRecitation(2, 2, audio(32));
        const update = await packages.createRecitationPackage('المعلّم', { startSurah: 2, startAyah: 1, endSurah: 2, endAyah: 2 });
        return {
            filename: first.name,
            first: [...new Uint8Array(await first.arrayBuffer())],
            update: [...new Uint8Array(await update.arrayBuffer())],
        };
    });
    expect(transfer.filename).toBe('mushaf-recitation-1-7_to_2-1.mushaf-recitation');

    const studentContext = await browser.newContext();
    try {
        const student = await studentContext.newPage();
        await openHarness(student);
        const received = await student.evaluate(async ({ first, update }) => {
            const { recordings, packages, audio, readSample } = window.recitationFixture;
            await recordings.saveOwnRecitation(2, 1, audio(99));
            const toBlob = (bytes: number[]) => new Blob([new Uint8Array(bytes)]);
            const preview = await packages.readRecitationPackage(toBlob(first));
            const readersBeforeConfirm = await recordings.listLocalReciters();
            const reader = await packages.saveRecitationPackage(preview);
            const beforeUpdate = await readSample(await recordings.getRecitationAudio(reader.id, 2, 1));
            const updated = await packages.saveRecitationPackage(await packages.readRecitationPackage(toBlob(update)));
            await packages.saveRecitationPackage(preview);

            const verses = [[1, 6], [1, 7], [2, 1], [2, 2]];
            return {
                preview,
                readersBeforeConfirm,
                beforeUpdate,
                stableReader: updated.id === reader.id,
                readers: (await recordings.listLocalReciters()).map(item => item.name),
                clips: await Promise.all(verses.map(async ([surah, ayah]) => readSample(await recordings.getRecitationAudio(reader.id, surah, ayah)))),
                ownAudio: await readSample(await recordings.getRecitationAudio(recordings.OWN_RECITER_ID, 2, 1)),
            };
        }, transfer);
        expect(received).toEqual({
            preview: { authorName: 'المعلّم', verseCount: 2 },
            readersBeforeConfirm: [],
            beforeUpdate: 21,
            stableReader: true,
            readers: ['المعلّم'],
            clips: [null, 17, 31, 32],
            ownAudio: 99,
        });
    } finally {
        await studentContext.close();
    }
});

test('rejects malformed or oversized packages before saving any reader', async ({ page }) => {
    await openHarness(page);
    const result = await page.evaluate(async () => {
        const { recordings, packages, audio } = window.recitationFixture;
        await recordings.saveOwnRecitation(1, 1, audio(1));
        await recordings.saveOwnRecitation(1, 2, audio(2));
        const valid = await packages.createRecitationPackage('قارئ');
        const header = await valid.slice(0, 12).arrayBuffer();
        const dataStart = 12 + new DataView(header).getUint32(8);
        const payload = valid.slice(dataStart);

        type Manifest = { recordings: Array<{ surah: number; ayah: number; type: string }> };
        const validManifest = await valid.slice(12, dataStart).text();
        const withEditedManifest = (edit: (manifest: Manifest) => void) => {
            const manifest: Manifest = JSON.parse(validManifest);
            edit(manifest);
            const encoded = new TextEncoder().encode(JSON.stringify(manifest));
            const prefix = header.slice(0);
            new DataView(prefix).setUint32(8, encoded.length);
            return new Blob([prefix, encoded, payload]);
        };

        // Verify the size gate without allocating a file larger than 256 MiB in the test runner.
        let oversizedRead = false;
        const oversized = new Blob();
        Object.defineProperties(oversized, {
            size: { value: packages.RECITATION_PACKAGE_MAX_BYTES + 1 },
            slice: { value: () => { oversizedRead = true; throw new Error('Oversized file was read'); } },
        });
        const invalidPackages = {
            oversized,
            truncated: valid.slice(0, -1),
            wrongContainer: new Blob([valid.slice(0, dataStart), new Uint8Array(4), payload.slice(4)]),
            invalidVerse: withEditedManifest(manifest => { manifest.recordings[0].ayah = 8; }),
            duplicateVerse: withEditedManifest(manifest => { manifest.recordings[1].ayah = 1; }),
            unsupportedMime: withEditedManifest(manifest => { manifest.recordings[0].type = 'text/html'; }),
        };
        const rejected: string[] = [];
        for (const [label, file] of Object.entries(invalidPackages)) {
            await packages.readRecitationPackage(file).catch(() => rejected.push(label));
        }
        return { rejected, oversizedRead, readers: await recordings.listLocalReciters() };
    });
    expect(result).toEqual({
        rejected: ['oversized', 'truncated', 'wrongContainer', 'invalidVerse', 'duplicateVerse', 'unsupportedMime'],
        oversizedRead: false,
        readers: [],
    });
});

test('the library opens a saved verse and shares a complete surah as one package', async ({ page }) => {
    await openHarness(page);
    await page.evaluate(async () => {
        const { recordings, audio, openLibrary } = window.recitationFixture;
        for (let ayah = 1; ayah <= 7; ayah++) await recordings.saveOwnRecitation(1, ayah, audio(ayah));
        await recordings.saveOwnRecitation(2, 1, audio(20));
        openLibrary();
    });

    const dialog = page.getByRole('dialog');
    await expect(dialog.getByRole('heading', { name: 'تسجيلاتي' })).toBeVisible();
    await expect(dialog.locator('[data-recitation-verse]')).toHaveCount(7);
    await dialog.locator('[data-recitation-verse="1:4"]').click();
    expect(await page.evaluate(() => window.recitationFixture.openedRecording)).toEqual({ surah: 1, ayah: 4 });
    await expect(dialog.getByTestId('recitation-export-full-surah')).toBeChecked();

    await dialog.getByLabel('اسم القارئ كما سيظهر عند الطالب').fill('المعلّم');
    await dialog.getByRole('button', { name: 'تجهيز الملف' }).click();
    await dialog.getByRole('button', { name: 'مشاركة الملف' }).click();
    await expect.poll(() => page.evaluate(() => window.recitationFixture.sharedPackages.length)).toBe(1);
    const transfer = await page.evaluate(async () => {
        const { packages, sharedPackages: [file] } = window.recitationFixture;
        return { filename: file.name, preview: await packages.readRecitationPackage(file) };
    });
    expect(transfer).toEqual({
        filename: 'mushaf-recitation-1-1_to_1-7.mushaf-recitation',
        preview: { authorName: 'المعلّم', verseCount: 7 },
    });
});
