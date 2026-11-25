import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { build } from 'esbuild';

const testOrigin = 'http://127.0.0.1/ayah-recorder-harness';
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
                window.microphoneMode = 'available';
                window.tracks = [];
                navigator.mediaDevices.getUserMedia = async constraints => {
                    if (window.microphoneMode === 'denied') throw new DOMException('Denied', 'NotAllowedError');
                    if (window.microphoneMode === 'pending') await new Promise(resolve => { window.allowMicrophone = resolve; });
                    const stream = await getUserMedia(constraints);
                    window.tracks.push(...stream.getTracks());
                    return stream;
                };
                window.recordingFingerprint = async () => {
                    const recording = await getRecitationAudio(OWN_RECITER_ID, 1, 2);
                    if (!recording) return null;
                    const digest = await crypto.subtle.digest('SHA-256', await recording.arrayBuffer());
                    return [...new Uint8Array(digest)].join(',');
                };
                function App() {
                    const [open, setOpen] = useState(true);
                    return <><button onClick={() => setOpen(true)}>Open recorder</button>
                        {open && <RecordAyahModal surah={1} ayah={2} language="en" onClose={() => setOpen(false)} />}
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

async function openHarness(page: Page) {
    await page.route(testOrigin, route => route.fulfill({ contentType: 'text/html', body: '<div id="root"></div>' }));
    await page.goto(testOrigin);
    await page.addScriptTag({ content: script });
    await expect(page.getByTestId('ayah-recording-start')).toBeEnabled();
}

const getFingerprint = (page: Page) => page.evaluate(() => (window as any).recordingFingerprint());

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
