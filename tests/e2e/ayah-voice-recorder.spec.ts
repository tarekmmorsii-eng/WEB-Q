import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { build } from 'esbuild';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import postcss from 'postcss';
import tailwindcss from 'tailwindcss';

const testOrigin = 'http://127.0.0.1/ayah-recorder-harness';
const quranPath = resolve('public/quran.json');
const quran = JSON.parse(readFileSync(quranPath, 'utf8')).data.surahs as Array<{ ayahs: Array<{ text: string }> }>;
const fatiha = quran[0].ayahs.map(({ text }) => text);
let script: string;
let styles: string;

test.use({ launchOptions: { args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] } });

test.beforeAll(async () => {
    const result = await build({
        stdin: {
            contents: `
                import { useState } from 'react';
                import { createRoot } from 'react-dom/client';
                import RecordAyahModal from './components/RecordAyahModal';
                import { getRecitationAudio, OWN_RECITER_ID } from './services/personalRecitations';
                import { SURAHS } from './constants/surahData';

                const getUserMedia = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
                const createTransaction = IDBDatabase.prototype.transaction;
                IDBDatabase.prototype.transaction = function (stores, mode, options) {
                    if (window.rejectRecordingWrites && mode === 'readwrite') {
                        throw new DOMException('Disk full', 'QuotaExceededError');
                    }
                    return createTransaction.call(this, stores, mode, options);
                };
                window.microphoneMode = 'available';
                window.tracks = [];
                navigator.mediaDevices.getUserMedia = async constraints => {
                    if (window.microphoneMode === 'denied') throw new DOMException('Denied', 'NotAllowedError');
                    if (window.microphoneMode === 'pending') await new Promise(resolve => { window.allowMicrophone = resolve; });
                    const stream = await getUserMedia(constraints);
                    window.tracks.push(...stream.getTracks());
                    return stream;
                };
                window.recordingFingerprint = async (ayah = 2, surah = 1) => {
                    const recording = await getRecitationAudio(OWN_RECITER_ID, surah, ayah);
                    if (!recording) return null;
                    const digest = await crypto.subtle.digest('SHA-256', await recording.arrayBuffer());
                    return [...new Uint8Array(digest)].join(',');
                };
                function App() {
                    const [open, setOpen] = useState(true);
                    const { surah, ayah: initialAyah, language } = window.initialVerse;
                    const [{ ayah, autoStart }, setVerse] = useState({ ayah: initialAyah, autoStart: false });
                    const [showAyahText, setShowAyahText] = useState(true);
                    return <><button onClick={() => setOpen(true)}>Open recorder</button>
                        {open && <RecordAyahModal key={ayah} surah={surah} ayah={ayah} language={language}
                            onClose={() => setOpen(false)} autoStart={autoStart} showAyahText={showAyahText}
                            onShowAyahTextChange={setShowAyahText}
                            onSaveAndNext={ayah < SURAHS[surah - 1].ayahCount ? () => setVerse({ ayah: ayah + 1, autoStart: true }) : undefined} />}
                    </>;
                }
                createRoot(document.getElementById('root')).render(<App />);
            `,
            loader: 'tsx',
            resolveDir: process.cwd(),
        },
        bundle: true,
        write: false,
        format: 'iife',
        jsx: 'automatic',
        define: { 'import.meta.env': '{}' },
    });
    script = result.outputFiles[0].text;
    const utilities = await postcss([tailwindcss(resolve('tailwind.config.js'))]).process(
        '@tailwind base; @tailwind components; @tailwind utilities;',
        { from: undefined },
    );
    styles = utilities.css + readFileSync(resolve('components/modalDesign.css'), 'utf8');
});

async function openHarness(page: Page, ayah = 2, surah = 1, language = 'en') {
    await page.route(testOrigin, route => route.fulfill({
        contentType: 'text/html',
        body: '<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><div id="root"></div>',
    }));
    await page.route('http://127.0.0.1/quran.json', route => route.fulfill({ contentType: 'application/json', path: quranPath }));
    await page.goto(testOrigin);
    await page.evaluate(verse => Reflect.set(window, 'initialVerse', verse), { ayah, surah, language });
    await page.addStyleTag({ content: styles });
    await page.addScriptTag({ content: script });
    await expect(page.getByTestId('ayah-recording-start')).toBeEnabled();
    await expect(page.getByTestId('ayah-recording-verse-text')).toHaveText(quran[surah - 1].ayahs[ayah - 1].text);
}

const getFingerprint = (page: Page, ayah = 2, surah = 1) =>
    page.evaluate(([verse, chapter]) => (window as any).recordingFingerprint(verse, chapter), [ayah, surah]);

async function captureDraft(page: Page) {
    await page.getByTestId('ayah-recording-start').click();
    await expect(page.getByTestId('ayah-recording-stop')).toBeVisible();
    // Capture enough fake microphone frames for AAC to write its first audio sample.
    await page.waitForTimeout(300);
    await page.getByTestId('ayah-recording-stop').click();
    await expect(page.getByTestId('ayah-recording-draft-audio')).toBeVisible();
}

test('microphone denial gives a localized error and keeps previous recording bytes', async ({ page }) => {
    await openHarness(page);
    await captureDraft(page);
    await page.getByTestId('ayah-recording-save').click();
    await expect(page.getByTestId('ayah-recording-saved-audio')).toBeVisible();
    const previous = await getFingerprint(page);
    expect(previous).toBeTruthy();

    await page.evaluate(() => { (window as any).microphoneMode = 'denied'; });
    await page.getByTestId('ayah-recording-start').click();
    await expect(page.getByRole('alert')).toContainText('Allow microphone access');
    await expect(page.getByTestId('ayah-recording-start')).toBeEnabled();
    await expect(page.getByTestId('ayah-recording-saved-audio')).toBeVisible();
    expect(await getFingerprint(page)).toBe(previous);
});

test('discarding a draft or closing mid-take keeps the saved audio and releases the microphone', async ({ page }) => {
    await openHarness(page);
    await captureDraft(page);
    expect(await getFingerprint(page)).toBeNull();
    await page.getByTestId('ayah-recording-save').click();
    await expect(page.getByTestId('ayah-recording-saved-audio')).toBeVisible();
    const previous = await getFingerprint(page);

    await captureDraft(page);
    await page.getByRole('button', { name: 'Discard new recording' }).click();
    await expect(page.getByTestId('ayah-recording-draft-audio')).toHaveCount(0);
    expect(await getFingerprint(page)).toBe(previous);

    await page.getByTestId('ayah-recording-start').click();
    await expect(page.getByTestId('ayah-recording-stop')).toBeVisible();
    await page.getByTestId('ayah-recording-dialog').locator('[data-ayah-dialog-button="close"]').click();
    await expect(page.getByTestId('ayah-recording-dialog')).toHaveCount(0);
    await expect.poll(() => page.evaluate(() => (window as any).tracks.map((track: MediaStreamTrack) => track.readyState))).toEqual(['ended', 'ended', 'ended']);
    await page.getByRole('button', { name: 'Open recorder' }).click();
    await expect(page.getByTestId('ayah-recording-saved-audio')).toBeVisible();
    expect(await getFingerprint(page)).toBe(previous);
});

test('a new take uses Save after deletion succeeds and Replace if the saved take survives', async ({ page }) => {
    await openHarness(page);
    const footer = page.getByTestId('ayah-recording-footer');
    const openDelete = footer.getByRole('button', { name: 'Delete saved recording', exact: true });
    const confirmDelete = footer.getByRole('button', { name: 'Confirm deletion', exact: true });
    const savedAudio = page.getByTestId('ayah-recording-saved-audio');
    const save = footer.getByTestId('ayah-recording-save');
    const saveAndNext = footer.getByTestId('ayah-recording-save-and-next');

    await captureDraft(page);
    await save.click();
    await expect(savedAudio).toBeVisible();
    const previous = await getFingerprint(page);
    expect(previous).toBeTruthy();

    await openDelete.click();
    await expect(confirmDelete).toBeVisible();
    await expect(footer.getByTestId('ayah-recording-start')).toBeDisabled();
    expect(await getFingerprint(page)).toBe(previous);

    await page.evaluate(() => { (window as any).rejectRecordingWrites = true; });
    await confirmDelete.click();
    await expect(footer.getByRole('alert')).toHaveText('The saved recording could not be deleted.');
    await expect(savedAudio).toBeVisible();
    expect(await getFingerprint(page)).toBe(previous);
    await footer.getByRole('button', { name: 'Cancel', exact: true }).click();
    await page.evaluate(() => { (window as any).rejectRecordingWrites = false; });
    await captureDraft(page);
    await expect(save).toHaveText('Replace saved recording');
    await expect(saveAndNext).toHaveText('Replace recording, then start recording the next verse');
    await footer.getByTestId('ayah-recording-discard').click();
    expect(await getFingerprint(page)).toBe(previous);

    await openDelete.click();
    await confirmDelete.click();
    await expect(footer.getByRole('status')).toHaveText('Saved recording deleted.');
    await expect(savedAudio).toHaveCount(0);
    expect(await getFingerprint(page)).toBeNull();
    await captureDraft(page);
    await expect(save).toHaveText('Save recording');
    await expect(saveAndNext).toHaveText('Save, then start recording the next verse');
    expect(await getFingerprint(page)).toBeNull();
    await save.click();
    await expect(savedAudio).toBeVisible();
    expect(await getFingerprint(page)).toBeTruthy();
});

test('closing while awaiting permission releases tracks returned by the pending microphone request', async ({ page }) => {
    await openHarness(page);
    await page.evaluate(() => { (window as any).microphoneMode = 'pending'; });
    await page.getByTestId('ayah-recording-start').click();
    await expect(page.getByRole('status')).toContainText('Opening the microphone');
    await page.getByTestId('ayah-recording-dialog').locator('[data-ayah-dialog-button="close"]').click();
    await expect(page.getByTestId('ayah-recording-dialog')).toHaveCount(0);
    await page.evaluate(() => (window as any).allowMicrophone());
    await expect.poll(() => page.evaluate(() => (window as any).tracks.map((track: MediaStreamTrack) => track.readyState))).toEqual(['ended']);
    expect(await getFingerprint(page)).toBeNull();
});

test('saving a take advances within the surah, starts the next take, and retains the verse visibility choice', async ({ page }) => {
    await openHarness(page, 1);
    const dialog = page.getByTestId('ayah-recording-dialog');
    const showText = dialog.getByTestId('ayah-recording-show-text');
    const verseText = dialog.getByTestId('ayah-recording-verse-text');
    const saveAndNext = dialog.getByTestId('ayah-recording-save-and-next');
    const stop = dialog.getByTestId('ayah-recording-stop');

    await expect(showText).toBeChecked();
    await dialog.getByTestId('ayah-recording-start').click();
    await expect(stop).toBeVisible();
    await showText.uncheck();
    await expect(verseText).toHaveCount(0);
    await page.waitForTimeout(300);
    await saveAndNext.click();

    await expect(dialog).toContainText('1:2');
    await expect(stop).toBeVisible();
    await expect(showText).not.toBeChecked();
    await expect(verseText).toHaveCount(0);
    const first = await getFingerprint(page, 1);
    expect(first).toBeTruthy();
    expect(await getFingerprint(page, 2)).toBeNull();

    await showText.check();
    await expect(verseText).toHaveText(fatiha[1]);
    await page.waitForTimeout(300);
    await stop.click();
    await expect(dialog.getByTestId('ayah-recording-draft-audio')).toBeVisible();
    await saveAndNext.click();

    await expect(dialog).toContainText('1:3');
    await expect(stop).toBeVisible();
    await expect(showText).toBeChecked();
    await expect(verseText).toHaveText(fatiha[2]);
    expect(await getFingerprint(page, 1)).toBe(first);
    expect(await getFingerprint(page, 2)).toBeTruthy();
    expect(await getFingerprint(page, 3)).toBeNull();
});

test('the last verse in the surah saves without advancing or starting a new take', async ({ page }) => {
    await openHarness(page, 7);
    const dialog = page.getByTestId('ayah-recording-dialog');

    await captureDraft(page);
    await expect(dialog.getByTestId('ayah-recording-save-and-next')).toHaveCount(0);
    await dialog.getByTestId('ayah-recording-save').click();

    await expect(dialog.getByTestId('ayah-recording-saved-audio')).toBeVisible();
    await expect(dialog.getByTestId('ayah-recording-verse-text')).toHaveText(fatiha[6]);
    await expect(dialog.getByTestId('ayah-recording-stop')).toHaveCount(0);
    expect(await getFingerprint(page, 7)).toBeTruthy();
    expect(await getFingerprint(page, 1, 2)).toBeNull();
});

test('a failed save and next keeps the current verse and leaves its old recording intact', async ({ page }) => {
    await openHarness(page);
    await captureDraft(page);
    await page.getByTestId('ayah-recording-save').click();
    await expect(page.getByTestId('ayah-recording-saved-audio')).toBeVisible();
    const previous = await getFingerprint(page);
    expect(previous).toBeTruthy();

    await captureDraft(page);
    await page.evaluate(() => Reflect.set(window, 'rejectRecordingWrites', true));
    await page.getByTestId('ayah-recording-save-and-next').click();

    await expect(page.getByRole('alert')).toContainText('The recording could not be saved');
    await expect(page.getByTestId('ayah-recording-dialog')).toContainText('1:2');
    await expect(page.getByTestId('ayah-recording-draft-audio')).toBeVisible();
    expect(await getFingerprint(page)).toBe(previous);
    expect(await getFingerprint(page, 3)).toBeNull();

    await page.evaluate(() => Reflect.set(window, 'rejectRecordingWrites', false));
    await page.getByTestId('ayah-recording-save-and-next').click();
    await expect(page.getByTestId('ayah-recording-dialog')).toContainText('1:3');
    expect(await getFingerprint(page)).toBeTruthy();
});

test('the live meter responds to microphone samples and stops when the take ends', async ({ page }) => {
    await page.addInitScript(() => {
        const microphone = { level: 0, reads: 0 };
        Reflect.set(window, 'testMicrophoneSignal', microphone);
        AnalyserNode.prototype.getFloatTimeDomainData = function (samples) {
            microphone.reads++;
            for (let index = 0; index < samples.length; index++) {
                samples[index] = index % 2 ? microphone.level : -microphone.level;
            }
        };
    });
    const getReads = () => page.evaluate(() => Reflect.get(window, 'testMicrophoneSignal').reads);
    const setLevel = (level: number) => page.evaluate(value => {
        Reflect.get(window, 'testMicrophoneSignal').level = value;
    }, level);

    await openHarness(page);
    const meter = page.getByTestId('ayah-recording-meter');
    const tallestBar = () => meter.locator('span[aria-hidden="true"]').evaluateAll(bars =>
        Math.max(...bars.map(bar => bar.getBoundingClientRect().height)),
    );
    await expect(meter).toHaveCount(0);
    await page.getByTestId('ayah-recording-start').click();
    await expect(meter).toBeVisible();
    await expect.poll(getReads).toBeGreaterThan(0);
    await expect(meter).toHaveAttribute('aria-valuenow', '0');
    await expect(page.getByRole('status')).toContainText('Waiting for sound');
    const silentHeight = await tallestBar();

    await setLevel(0.25);
    await expect.poll(async () => Number(await meter.getAttribute('aria-valuenow'))).toBeGreaterThan(0);
    await expect.poll(tallestBar).toBeGreaterThan(silentHeight);
    await expect(page.getByRole('status')).toContainText('Microphone picked up sound');
    await setLevel(0);
    await expect(meter).toHaveAttribute('aria-valuenow', '0');
    await expect.poll(tallestBar).toBe(silentHeight);

    await page.getByTestId('ayah-recording-stop').click();
    await expect(page.getByTestId('ayah-recording-draft-audio')).toBeVisible();
    await expect(meter).toHaveCount(0);
    const finalReads = await getReads();
    // Allow time for any remaining meter interval to tick.
    await page.waitForTimeout(300);
    expect(await getReads()).toBe(finalReads);
});

test('save, replace and discard stay in view while a long verse scrolls on a short phone', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 480 });
    await openHarness(page, 282, 2, 'ar');
    await page.addStyleTag({ content: ':root { --android-status-bar-height: 24px; --android-navigation-bar-height: 24px; }' });
    const dialog = page.getByTestId('ayah-recording-dialog');
    const body = dialog.getByTestId('ayah-recording-scroll-body');
    const footer = dialog.getByTestId('ayah-recording-footer');
    const save = footer.getByTestId('ayah-recording-save');
    const saveAndNext = footer.getByTestId('ayah-recording-save-and-next');
    const discard = footer.getByTestId('ayah-recording-discard');

    async function checkFixedActions(saveLabel: string, nextLabel: string) {
        await expect(save).toHaveText(saveLabel);
        await expect(saveAndNext).toHaveText(nextLabel);
        await expect(discard).toHaveText('تجاهل التسجيل الجديد');
        await body.evaluate(element => { element.scrollTop = 0; });
        const initialFooter = await footer.boundingBox();
        await expect(save).toBeInViewport({ ratio: 1 });
        await expect(saveAndNext).toBeInViewport({ ratio: 1 });
        await expect(discard).toBeInViewport({ ratio: 1 });

        const scrollTop = await body.evaluate(element => {
            element.scrollTop = element.scrollHeight;
            return element.scrollTop;
        });
        expect(scrollTop).toBeGreaterThan(0);
        expect(await footer.boundingBox()).toEqual(initialFooter);
        await expect(save).toBeInViewport({ ratio: 1 });
        await expect(saveAndNext).toBeInViewport({ ratio: 1 });
        await expect(discard).toBeInViewport({ ratio: 1 });
    }

    await captureDraft(page);
    await checkFixedActions('حفظ التسجيل', 'حفظ ثم البدء في الآية التالية');
    await save.click();
    await expect(dialog.getByTestId('ayah-recording-saved-audio')).toBeVisible();

    await captureDraft(page);
    await checkFixedActions('استبدال التسجيل المحفوظ', 'استبدال التسجيل ثم البدء في الآية التالية');
    await discard.click();
    await expect(dialog.getByTestId('ayah-recording-draft-audio')).toHaveCount(0);
    await expect(dialog.getByTestId('ayah-recording-saved-audio')).toBeVisible();
});
