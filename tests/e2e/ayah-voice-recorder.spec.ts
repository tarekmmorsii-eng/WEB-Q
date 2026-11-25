import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { build } from 'esbuild';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const testOrigin = 'http://127.0.0.1/ayah-recorder-harness';
const quranPath = resolve('public/quran.json');
const fatiha: string[] = JSON.parse(readFileSync(quranPath, 'utf8')).data.surahs[0].ayahs
    .map(({ text }: { text: string }) => text);
let script: string;

test.use({ launchOptions: { args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] } });

test.beforeAll(async () => {
    const result = await build({
        stdin: {
            contents: `
                import { useState } from 'react';
                import { createRoot } from 'react-dom/client';
                import RecordAyahModal from './components/RecordAyahModal';
                import { getRecitationAudio, OWN_RECITER_ID } from './services/personalRecitations';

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
                    const [{ ayah, autoStart }, setVerse] = useState({ ayah: window.initialAyah, autoStart: false });
                    const [showAyahText, setShowAyahText] = useState(true);
                    return <><button onClick={() => setOpen(true)}>Open recorder</button>
                        {open && <RecordAyahModal key={ayah} surah={1} ayah={ayah} language="en"
                            onClose={() => setOpen(false)} autoStart={autoStart} showAyahText={showAyahText}
                            onShowAyahTextChange={setShowAyahText}
                            onSaveAndNext={ayah < 7 ? () => setVerse({ ayah: ayah + 1, autoStart: true }) : undefined} />}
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
});

async function openHarness(page: Page, initialAyah = 2) {
    await page.route(testOrigin, route => route.fulfill({ contentType: 'text/html', body: '<div id="root"></div>' }));
    await page.route('http://127.0.0.1/quran.json', route => route.fulfill({ contentType: 'application/json', path: quranPath }));
    await page.goto(testOrigin);
    await page.evaluate(ayah => Reflect.set(window, 'initialAyah', ayah), initialAyah);
    await page.addScriptTag({ content: script });
    await expect(page.getByTestId('ayah-recording-start')).toBeEnabled();
    await expect(page.getByTestId('ayah-recording-verse-text')).toHaveText(fatiha[initialAyah - 1]);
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
