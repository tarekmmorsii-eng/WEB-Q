import { expect, test, type Page } from '@playwright/test';
import { build } from 'esbuild';
import type { Language } from '../../i18n/translations';
import type * as recordings from '../../services/personalRecitations';
import type * as packages from '../../services/personalRecitationPackage';
import type * as audioExports from '../../services/personalRecitationAudio';

declare global {
    interface Window {
        recitationFixture: {
            recordings: typeof recordings;
            packages: typeof packages;
            audioExports: typeof audioExports;
            audio(sample: number, frames?: number): Blob;
            readSample(audio: Blob | null): Promise<number | null>;
            openLibrary(options?: { initialVerse?: recordings.RecitationVerse; focusExport?: boolean }): void;
            openIncoming(id: string, preview: packages.RecitationImport): void;
            openedRecording: recordings.RecitationVerse | null;
            openedSurah: { readerId: string; surah: number; firstRecordedAyah: number } | null;
            sharedFiles: File[];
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
                import * as audioExports from './services/personalRecitationAudio';
                const root = createRoot(document.getElementById('root'));

                function audio(sample, frames = 1) {
                    const pcmBytes = frames * 2;
                    const wave = new DataView(new ArrayBuffer(44 + pcmBytes));
                    wave.setUint32(0, 0x52494646); // RIFF
                    wave.setUint32(4, 36 + pcmBytes, true);
                    wave.setUint32(8, 0x57415645); // WAVE
                    wave.setUint32(12, 0x666d7420); // fmt
                    wave.setUint32(16, 16, true);
                    wave.setUint16(20, 1, true); // PCM
                    wave.setUint16(22, 1, true); // Mono
                    wave.setUint32(24, 24000, true);
                    wave.setUint32(28, 48000, true);
                    wave.setUint16(32, 2, true);
                    wave.setUint16(34, 16, true);
                    wave.setUint32(36, 0x64617461); // data
                    wave.setUint32(40, pcmBytes, true);
                    for (let frame = 0; frame < frames; frame++) wave.setInt16(44 + frame * 2, sample, true);
                    return new Blob([wave.buffer], { type: 'audio/wav' });
                }

                async function readSample(audio) {
                    return audio ? new DataView(await audio.arrayBuffer()).getInt16(44, true) : null;
                }

                function openLibrary(options = {}) {
                    Object.defineProperties(navigator, {
                        canShare: { configurable: true, value: ({ files }) => Boolean(files?.length) },
                        share: { configurable: true, value: async ({ files }) => {
                            window.recitationFixture.sharedFiles.push(...files);
                        } },
                    });
                    root.render(createElement(PersonalRecitationsModal, {
                        ...options, language: 'ar', onClose() {}, onOpenRecording(verse) {
                            window.recitationFixture.openedRecording = verse;
                        },
                    }));
                }

                function openIncoming(id, preview) {
                    window.recitationFixture.openedSurah = null;
                    root.render(createElement(PersonalRecitationsModal, {
                        key: id, language: 'ar', externalImport: { id, preview }, onClose() {},
                        onOpenIncomingSurah(readerId, surah, firstRecordedAyah) {
                            window.recitationFixture.openedSurah = { readerId, surah, firstRecordedAyah };
                        },
                    }));
                }

                window.recitationFixture = {
                    recordings, packages, audioExports, audio, readSample, openLibrary, openIncoming,
                    openedRecording: null, openedSurah: null, sharedFiles: [],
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

test('all supported locales have complete recitation text, placeholders and Android-safe filenames', async () => {
    const bundle = await build({
        stdin: {
            resolveDir: process.cwd(),
            contents: `
                export { ayahVoiceRecorderText } from './i18n/ayahVoiceRecorderText';
                export { personalRecitationText } from './i18n/personalRecitationText';
                export { translations, LANGUAGE_NAMES } from './i18n/translations';
                export { recitationExportFileStem } from './services/personalRecitationNames';
            `,
        },
        bundle: true,
        write: false,
        format: 'esm',
        platform: 'node',
    });
    const source = Buffer.from(bundle.outputFiles[0].contents).toString('base64');
    const { ayahVoiceRecorderText, personalRecitationText, translations, LANGUAGE_NAMES, recitationExportFileStem }
        = await import(`data:text/javascript;base64,${source}`) as typeof import('../../i18n/ayahVoiceRecorderText')
            & typeof import('../../i18n/personalRecitationText')
            & typeof import('../../i18n/translations')
            & typeof import('../../services/personalRecitationNames');
    const placeholders = (text: string) => [...text.matchAll(/\{([a-zA-Z]+)\}/g)].map(match => match[1]).sort();
    const english = translations.en.personalRecitations;
    const { fileNames: englishNames, ...englishMessages } = english;
    const assertMessages = (messages: Record<string, string>, reference: Record<string, string>, label: string) => {
        expect(Object.keys(messages).sort(), label).toEqual(Object.keys(reference).sort());
        for (const [key, value] of Object.entries(messages)) {
            expect(value.trim(), `${label}.${key}`).not.toBe('');
            expect(placeholders(value), `${label}.${key}`).toEqual(placeholders(reference[key]));
        }
    };
    const samples = [
        [{ surah: 1, ayah: 1 }],
        [{ surah: 1, ayah: 1 }, { surah: 1, ayah: 2 }],
        [{ surah: 1, ayah: 7 }, { surah: 2, ayah: 1 }],
        [{ surah: 3, ayah: 1 }, { surah: 114, ayah: 5 }],
        Array.from({ length: 7 }, (_, index) => ({ surah: 1, ayah: index + 1 })),
    ];
    for (const language of Object.keys(LANGUAGE_NAMES) as Language[]) {
        const { fileNames, ...messages } = translations[language].personalRecitations;
        assertMessages(messages, englishMessages, `${language}.personalRecitations`);
        assertMessages(fileNames, englishNames, `${language}.fileNames`);
        assertMessages(ayahVoiceRecorderText(language), translations.en.ayahVoiceRecorder, `${language}.ayahVoiceRecorder`);

        const text = personalRecitationText(language);
        expect(text.importWhatsAppHelp, language).toContain(text.chooseFile);
        expect(text.missing('SURAH', 'AYAH'), language).toContain('SURAH');
        expect(text.missing('SURAH', 'AYAH'), language).toContain('AYAH');
        if (language !== 'en') {
            expect(text.recordingsLibrary, language).not.toBe(english.recordingsLibrary);
            expect(ayahVoiceRecorderText(language).title, language).not.toBe(translations.en.ayahVoiceRecorder.title);
        }
        for (const verses of samples) {
            const name = `${recitationExportFileStem('معلّم'.repeat(30), language, verses)}.mushaf-recitation`;
            expect(name, language).toMatch(/^[\p{L}\p{N}][\p{L}\p{M}\p{N} ._-]*\.mushaf-recitation$/u);
            expect(Buffer.byteLength(name), language).toBeLessThanOrEqual(240);
        }
    }
    expect(recitationExportFileStem('قارئ', 'ru', samples[1])).toContain('Аяты 1 - 2');
});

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
    expect(transfer.filename).toBe('Al-Fatihah 7 to Al-Baqarah 1 - المعلّم.mushaf-recitation');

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

test('one sender keeps named readings of the same verse separate and updates a matching name', async ({ page, browser }) => {
    await openHarness(page);
    const legacyId = 'b30c323c-de18-4dce-a741-2dacc4840a47';
    const transfer = await page.evaluate(async legacyId => {
        const { recordings, packages, audio } = window.recitationFixture;
        const hafs = 'محمد - حفص';
        const warsh = 'محمد - ورش';
        await recordings.saveOwnRecitation(1, 1, audio(101));
        await new Promise<void>((resolve, reject) => {
            const request = indexedDB.open('MushafPersonalRecitations');
            request.onerror = () => reject(request.error);
            request.onsuccess = () => {
                const database = request.result;
                const transaction = database.transaction('metadata', 'readwrite');
                transaction.objectStore('metadata').add(legacyId, 'author-id');
                transaction.oncomplete = () => { database.close(); resolve(); };
                transaction.onabort = () => { database.close(); reject(transaction.error); };
            };
        });
        const packageBytes = async (name: string) => {
            const file = await packages.createRecitationPackage(name, undefined, 'ar', hafs);
            return Array.from(new Uint8Array(await file.arrayBuffer()));
        };

        const first = await packageBytes(hafs);
        await recordings.saveOwnRecitation(1, 1, audio(202));
        const second = await packageBytes(warsh);
        await recordings.saveOwnRecitation(1, 1, audio(303));
        const update = await packageBytes(`  ${hafs}  `);
        return { first, second, update };
    }, legacyId);

    const recipient = await browser.newContext();
    try {
        const student = await recipient.newPage();
        await openHarness(student);
        const received = await student.evaluate(async ({ first, second, update }) => {
            const { recordings, packages, readSample } = window.recitationFixture;
            const add = async (bytes: number[]) => {
                const file = new Blob([new Uint8Array(bytes)]);
                return packages.saveRecitationPackage(await packages.readRecitationPackage(file));
            };
            const hafs = await add(first);
            const warsh = await add(second);
            const before = await readSample(await recordings.getRecitationAudio(hafs.id, 1, 1));
            const updated = await add(update);
            return {
                hafs,
                warsh,
                updated,
                before,
                hafsClip: await readSample(await recordings.getRecitationAudio(hafs.id, 1, 1)),
                warshClip: await readSample(await recordings.getRecitationAudio(warsh.id, 1, 1)),
                readerCount: (await recordings.listLocalReciters()).length,
            };
        }, transfer);
        expect(received.hafs).toEqual({ id: `local:${legacyId}`, name: 'محمد - حفص' });
        expect(received.warsh.name).toBe('محمد - ورش');
        expect(received.warsh.id).not.toBe(received.hafs.id);
        expect(received.updated).toEqual(received.hafs);
        expect(received.before).toBe(101);
        expect(received.hafsClip).toBe(303);
        expect(received.warshClip).toBe(202);
        expect(received.readerCount).toBe(2);
    } finally {
        await recipient.close();
    }
});

test('legacy packages sharing one author ID keep different named readers and their previews separate', async ({ page }) => {
    await openHarness(page);
    const result = await page.evaluate(async () => {
        const { recordings, packages, audio, readSample } = window.recitationFixture;
        const legacyId = 'b30c323c-de18-4dce-a741-2dacc4840a47';
        const otherSenderId = 'b20ba120-e5bf-43d2-8b2c-e1cc321a4eea';
        const makeLegacyPreview = (authorId: string, authorName: string, timestamp: number, verses: [number, number, number][]) => {
            const clips = verses.map(([, , sample]) => audio(sample));
            const manifest = new TextEncoder().encode(JSON.stringify({
                authorId,
                authorName,
                createdAt: timestamp,
                recordings: verses.map(([surah, ayah], index) => ({
                    surah, ayah, updatedAt: timestamp, type: clips[index].type, size: clips[index].size,
                })),
            }));
            const header = new Uint8Array(12);
            header.set(new TextEncoder().encode('MSHFREC1'));
            new DataView(header.buffer).setUint32(8, manifest.length);
            return packages.readRecitationPackage(new Blob([header, manifest, ...clips]));
        };

        const first = await makeLegacyPreview(legacyId, 'سيد رمضان', 100, [[1, 1, 101], [1, 3, 103]]);
        const sayed = await packages.saveRecitationPackage(first);
        const second = await makeLegacyPreview(legacyId, 'يوسف طارق', 200, [[1, 1, 201], [2, 1, 211]]);
        const initiallyStoredForYoussef = await packages.listStoredVersesForRecitationPackage(second);
        const namesBeforeConfirm = (await recordings.listLocalReciters()).map(reader => reader.name);
        const youssef = await packages.saveRecitationPackage(second);

        const update = await makeLegacyPreview(legacyId, 'سيد رمضان', 300, [[1, 1, 301], [1, 2, 302]]);
        const previouslyStoredForSayed = await packages.listStoredVersesForRecitationPackage(update);
        const storedForYoussef = await packages.listStoredVersesForRecitationPackage(second);
        const updated = await packages.saveRecitationPackage(update);
        const replayed = await packages.saveRecitationPackage(first);
        const namesAfterReimport = (await recordings.listLocalReciters()).map(reader => reader.name);

        const otherFile = await makeLegacyPreview(otherSenderId, 'سيد رمضان', 400, [[114, 1, 401]]);
        const initiallyStoredForOtherSender = await packages.listStoredVersesForRecitationPackage(otherFile);
        const otherSayed = await packages.saveRecitationPackage(otherFile);
        const clipsFor = async (readerId: string) => Promise.all(
            [[1, 1], [1, 2], [1, 3], [2, 1], [114, 1]].map(async ([surah, ayah]) =>
                readSample(await recordings.getRecitationAudio(readerId, surah, ayah)),
            ),
        );
        return {
            sayed, youssef, updated, replayed, otherSayed,
            initiallyStoredForYoussef, namesBeforeConfirm, previouslyStoredForSayed, storedForYoussef,
            namesAfterReimport, initiallyStoredForOtherSender,
            sayedClips: await clipsFor(sayed.id),
            youssefClips: await clipsFor(youssef.id),
            otherSayedClips: await clipsFor(otherSayed.id),
        };
    });

    expect(result.sayed.name).toBe('سيد رمضان');
    expect(result.youssef.name).toBe('يوسف طارق');
    expect(result.youssef.id).not.toBe(result.sayed.id);
    expect(result.initiallyStoredForYoussef).toEqual([]);
    expect(result.namesBeforeConfirm).toEqual(['سيد رمضان']);
    expect(result.previouslyStoredForSayed).toEqual([{ surah: 1, ayah: 1 }, { surah: 1, ayah: 3 }]);
    expect(result.storedForYoussef).toEqual([{ surah: 1, ayah: 1 }, { surah: 2, ayah: 1 }]);
    expect(result.updated).toEqual(result.sayed);
    expect(result.replayed).toEqual(result.sayed);
    expect(result.namesAfterReimport).toHaveLength(2);
    expect(result.namesAfterReimport).toEqual(expect.arrayContaining(['سيد رمضان', 'يوسف طارق']));
    expect(result.otherSayed.name).toBe(result.sayed.name);
    expect(result.otherSayed.id).not.toBe(result.sayed.id);
    expect(result.initiallyStoredForOtherSender).toEqual([]);
    expect(result.sayedClips).toEqual([301, 302, 103, null, null]);
    expect(result.youssefClips).toEqual([201, null, null, 211, null]);
    expect(result.otherSayedClips).toEqual([null, null, null, null, 401]);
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

test('incoming opens a single surah after saving and lets the student choose from multiple received surahs', async ({ page }) => {
    await openHarness(page);
    await page.evaluate(async () => {
        const { recordings, packages, audio, openIncoming } = window.recitationFixture;
        await recordings.saveOwnRecitation(1, 3, audio(13));
        const file = await packages.createRecitationPackage('محمد - حفص', { surahs: [1] });
        openIncoming('one', await packages.readRecitationPackage(file));
    });

    const incoming = page.getByRole('dialog', { name: 'تسجيلات واردة', exact: true });
    await expect(incoming.getByRole('tab')).toHaveCount(0);
    await incoming.getByRole('button', { name: 'إضافة وفتح السورة', exact: true }).click();
    await expect.poll(async () => {
        const { openedSurah, reader } = await page.evaluate(async () => ({
            openedSurah: window.recitationFixture.openedSurah,
            reader: (await window.recitationFixture.recordings.listLocalReciters())[0]?.id ?? null,
        }));
        return Boolean(reader && openedSurah?.readerId === reader && openedSurah.surah === 1 && openedSurah.firstRecordedAyah === 3);
    }).toBe(true);
    const readerId = await page.evaluate(() => window.recitationFixture.openedSurah!.readerId);

    await page.evaluate(async () => {
        const { recordings, packages, audio, openIncoming } = window.recitationFixture;
        await recordings.saveOwnRecitation(112, 2, audio(22));
        await recordings.saveOwnRecitation(114, 3, audio(33));
        const file = await packages.createRecitationPackage('محمد - حفص', { surahs: [112, 114] });
        openIncoming('multi', await packages.readRecitationPackage(file));
    });
    await incoming.getByRole('button', { name: 'إضافة التسجيلات', exact: true }).click();
    const chooseNas = incoming.getByRole('button', { name: /^الناس/ });
    await expect(chooseNas).toBeVisible();
    await expect(incoming.getByRole('button', { name: /^الفاتحة/ })).toHaveCount(0);
    expect(await page.evaluate(() => window.recitationFixture.openedSurah)).toBeNull();
    await chooseNas.click();
    expect(await page.evaluate(() => window.recitationFixture.openedSurah)).toEqual({ readerId, surah: 114, firstRecordedAyah: 3 });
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
    await expect(dialog.getByRole('tab')).toHaveText(['تسجيلاتي', 'القرّاء المضافون', 'إرسال تسجيلاتي']);
    await expect(dialog.getByRole('tab', { name: 'تسجيلاتي', exact: true })).toHaveAttribute('aria-selected', 'true');
    const own = dialog.getByRole('tabpanel', { name: 'تسجيلاتي', exact: true });
    await expect(own.locator('[data-recitation-verse]')).toHaveCount(7);
    await expect(dialog.getByRole('button', { name: 'تجهيز الملف', exact: true })).toHaveCount(0);
    await own.locator('[data-recitation-verse="1:4"]').click();
    expect(await page.evaluate(() => window.recitationFixture.openedRecording)).toEqual({ surah: 1, ayah: 4 });
    await own.getByRole('combobox', { name: 'السورة', exact: true }).selectOption('2');
    await expect(own.locator('[data-recitation-verse="2:1"]')).toBeVisible();

    await dialog.getByRole('tab', { name: 'إرسال تسجيلاتي', exact: true }).click();
    const send = dialog.getByRole('tabpanel', { name: 'إرسال تسجيلاتي', exact: true });
    await expect(own).toBeHidden();
    await expect(send.locator('[data-recitation-verse]')).toHaveCount(0);
    await expect(send.getByRole('combobox', { name: 'السورة', exact: true })).toHaveValue('1');
    await expect(send.getByTestId('recitation-export-full-surah')).toBeChecked();

    const filename = 'الفاتحة - السورة كاملة - المعلّم.mushaf-recitation';
    await send.getByLabel('اسم صاحب التسجيل').fill('المعلّم');
    await send.getByRole('button', { name: 'تجهيز الملف' }).click();
    await expect(send.getByTestId('recitation-prepared-name')).toHaveText(filename);
    await send.getByRole('button', { name: 'مشاركة الملف' }).click();
    await expect.poll(() => page.evaluate(() => window.recitationFixture.sharedFiles.length)).toBe(1);
    const transfer = await page.evaluate(async () => {
        const { packages, sharedFiles: [file] } = window.recitationFixture;
        return { filename: file.name, preview: await packages.readRecitationPackage(file) };
    });
    expect(transfer).toEqual({
        filename,
        preview: { authorName: 'المعلّم', verseCount: 7 },
    });
});

test('quick share opens the Send tab with only the requested saved verse selected', async ({ page }) => {
    await openHarness(page);
    await page.evaluate(async () => {
        const { recordings, audio, openLibrary } = window.recitationFixture;
        await recordings.saveOwnRecitation(1, 1, audio(11));
        await recordings.saveOwnRecitation(114, 2, audio(22));
        await recordings.saveOwnRecitation(114, 3, audio(33));
        openLibrary({ initialVerse: { surah: 114, ayah: 3 }, focusExport: true });
    });

    const dialog = page.getByRole('dialog');
    await expect(dialog.getByRole('tab', { name: 'إرسال تسجيلاتي', exact: true })).toHaveAttribute('aria-selected', 'true');
    const send = dialog.getByRole('tabpanel', { name: 'إرسال تسجيلاتي', exact: true });
    await expect(send.getByRole('combobox', { name: 'السورة', exact: true })).toHaveValue('114');
    await expect(send.getByRole('radio', { name: 'نطاق آيات', exact: true })).toBeChecked();
    await expect(send.getByRole('spinbutton', { name: 'من الآية', exact: true })).toHaveValue('3');
    await expect(send.getByRole('spinbutton', { name: 'إلى الآية', exact: true })).toHaveValue('3');
    await send.getByLabel('اسم صاحب التسجيل').fill('المعلّم');
    await send.getByRole('button', { name: 'تجهيز الملف' }).click();
    await send.getByRole('button', { name: 'مشاركة الملف' }).click();
    await expect.poll(() => page.evaluate(() => window.recitationFixture.sharedFiles.length)).toBe(1);
    const includedVerses = await page.evaluate(async () => {
        const { packages, sharedFiles: [file] } = window.recitationFixture;
        return packages.getRecitationPackageVerses(await packages.readRecitationPackage(file));
    });
    expect(includedVerses).toEqual([{ surah: 114, ayah: 3 }]);
});

test('the library shares one playable audio file in verse order and refuses recordings with gaps', async ({ page }) => {
    await openHarness(page);
    const samples = [4000, 8000, -9000, 12000, -12000, 15000, -18000];
    const framesPerVerse = 240;
    await page.evaluate(async ({ samples, framesPerVerse }) => {
        const { recordings, audio, openLibrary } = window.recitationFixture;
        for (const [index, sample] of samples.entries()) {
            await recordings.saveOwnRecitation(1, index + 1, audio(sample, framesPerVerse));
        }
        openLibrary();
    }, { samples, framesPerVerse });

    const dialog = page.getByRole('dialog');
    await dialog.getByRole('tab', { name: 'إرسال تسجيلاتي', exact: true }).click();
    const send = dialog.getByRole('tabpanel', { name: 'إرسال تسجيلاتي', exact: true });
    const filename = 'الفاتحة - السورة كاملة - المعلّم.wav';
    await send.getByLabel('اسم صاحب التسجيل').fill('المعلّم');
    await send.getByTestId('recitation-export-audio').check();
    await send.getByRole('button', { name: 'تجهيز الملف' }).click();
    await expect(send.getByTestId('recitation-prepared-name')).toHaveText(filename);
    await send.getByRole('button', { name: 'مشاركة الملف' }).click();
    await expect.poll(() => page.evaluate(() => window.recitationFixture.sharedFiles.length)).toBe(1);

    const result = await page.evaluate(async ({ verses, framesPerVerse }) => {
        const { audioExports, recordings, sharedFiles: [file] } = window.recitationFixture;
        const decoded = await new OfflineAudioContext(1, 1, 24000).decodeAudioData(await file.arrayBuffer());
        const samples = decoded.getChannelData(0);
        const midpoints = Array.from({ length: verses }, (_, index) =>
            Math.round(samples[index * framesPerVerse + Math.floor(framesPerVerse / 2)] * 32768),
        );
        await recordings.deleteOwnRecitation(1, 4);
        const failure = await audioExports.prepareRecitationAudio(
            { startSurah: 1, startAyah: 1, endSurah: 1, endAyah: verses }, 'الفاتحة',
        ).catch(error => error.code);
        return { filename: file.name, type: file.type, length: decoded.length, midpoints, failure };
    }, { verses: samples.length, framesPerVerse });
    expect(result.filename).toBe(filename);
    expect(result.type).toBe('audio/wav');
    expect(result.length).toBe(samples.length * framesPerVerse);
    for (const [index, sample] of samples.entries()) expect(Math.abs(result.midpoints[index] - sample)).toBeLessThanOrEqual(1);
    expect(result.failure).toBe('incomplete');
});
