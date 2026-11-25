import { Capacitor, registerPlugin } from '@capacitor/core';
import { Share } from '@capacitor/share';

const androidFiles = registerPlugin<{
    openRecitationFile(options: { name: string }): Promise<{ token: string }>;
    writeRecitationChunk(options: { token: string; base64: string }): Promise<void>;
    finishRecitationFile(options: { token: string; size: number }): Promise<{ url: string }>;
    saveRecitationFile(options: { token: string; name: string }): Promise<{ saved: boolean }>;
    discardRecitationFile(options: { token: string }): Promise<void>;
}>('AyahFiles');

const CHUNK_SIZE = 512 * 1024;

function readBase64(blob: Blob): Promise<string> {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result).split(',')[1]);
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(blob);
    });
}

async function prepareAndroidFile(file: File) {
    const { token } = await androidFiles.openRecitationFile({ name: file.name });
    try {
        for (let offset = 0; offset < file.size; offset += CHUNK_SIZE) {
            const base64 = await readBase64(file.slice(offset, offset + CHUNK_SIZE));
            await androidFiles.writeRecitationChunk({ token, base64 });
        }
        return { token, ...await androidFiles.finishRecitationFile({ token, size: file.size }) };
    } catch (error) {
        await androidFiles.discardRecitationFile({ token }).catch(() => {});
        throw error;
    }
}

export function canShareRecitation(file: File): boolean {
    if (Capacitor.getPlatform() === 'android') return true;
    return Boolean(navigator.share && navigator.canShare?.({ files: [file] }));
}

export async function shareRecitationFile(file: File): Promise<void> {
    if (Capacitor.getPlatform() === 'android') {
        const { url } = await prepareAndroidFile(file);
        // Leave the cache copy available while the receiving app handles the file.
        await Share.share({ files: [url] });
        return;
    }
    await navigator.share({ files: [file] });
}

export async function saveRecitationFile(file: File): Promise<void> {
    if (Capacitor.getPlatform() === 'android') {
        const { token } = await prepareAndroidFile(file);
        try {
            await androidFiles.saveRecitationFile({ token, name: file.name });
        } finally {
            await androidFiles.discardRecitationFile({ token }).catch(() => {});
        }
        return;
    }
    const url = URL.createObjectURL(file);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = file.name;
    document.body.append(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
