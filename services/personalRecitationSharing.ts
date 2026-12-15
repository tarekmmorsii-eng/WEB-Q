import { Capacitor, registerPlugin } from '@capacitor/core';
import { Share } from '@capacitor/share';

const androidFiles = registerPlugin<{
    openRecitationFile(options: { name: string }): Promise<{ token: string }>;
    writeRecitationChunk(options: { token: string; base64: string }): Promise<void>;
    finishRecitationFile(options: { token: string; size: number }): Promise<{ url: string }>;
    mergeRecitationAudio(options: { token: string; name: string; clipSizes: number[] }): Promise<{ token: string; url: string }>;
    saveRecitationFile(options: { token: string; name: string }): Promise<{ saved: boolean }>;
    discardRecitationFile(options: { token: string }): Promise<void>;
}>('AyahFiles');

interface NativeRecitationShareFile {
    token: string;
    url: string;
    name: string;
}

export type RecitationShareFile = File | NativeRecitationShareFile;

const CHUNK_SIZE = 512 * 1024;
const sharedNativeFiles = new WeakSet<NativeRecitationShareFile>();

function isNativeRecitationFile(file: RecitationShareFile): file is NativeRecitationShareFile {
    return 'token' in file;
}

function readBase64(blob: Blob): Promise<string> {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result).split(',')[1]);
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(blob);
    });
}

async function prepareAndroidFile(file: File): Promise<NativeRecitationShareFile> {
    const { token } = await androidFiles.openRecitationFile({ name: file.name });
    try {
        for (let offset = 0; offset < file.size; offset += CHUNK_SIZE) {
            const base64 = await readBase64(file.slice(offset, offset + CHUNK_SIZE));
            await androidFiles.writeRecitationChunk({ token, base64 });
        }
        const { url } = await androidFiles.finishRecitationFile({ token, size: file.size });
        return { token, url, name: file.name };
    } catch (error) {
        await androidFiles.discardRecitationFile({ token }).catch(() => {});
        throw error;
    }
}

export async function mergeAndroidRecitationAudio(clips: Blob[], name: string): Promise<RecitationShareFile> {
    const source = await prepareAndroidFile(new File(clips, 'recitation-source.bin'));
    try {
        const clipSizes = clips.map(clip => clip.size);
        const result = await androidFiles.mergeRecitationAudio({ token: source.token, name, clipSizes });
        return { ...result, name };
    } finally {
        await discardRecitationShareFile(source);
    }
}

export async function discardRecitationShareFile(file?: RecitationShareFile | null): Promise<void> {
    if (file && isNativeRecitationFile(file) && !sharedNativeFiles.has(file)) {
        await androidFiles.discardRecitationFile({ token: file.token }).catch(() => {});
    }
}

export function canShareRecitation(file: RecitationShareFile): boolean {
    if (Capacitor.getPlatform() === 'android') return true;
    if (isNativeRecitationFile(file) || typeof navigator.share !== 'function') return false;
    try {
        return Boolean(navigator.canShare?.({ files: [file] }));
    } catch {
        return false;
    }
}

export async function shareRecitationFile(file: RecitationShareFile): Promise<void> {
    if (!isNativeRecitationFile(file) && Capacitor.getPlatform() !== 'android') {
        await navigator.share({ files: [file] });
    } else {
        const hasPreparedCopy = isNativeRecitationFile(file);
        const nativeFile = hasPreparedCopy ? file : await prepareAndroidFile(file);
        // Put the file beyond UI cleanup before Android grants access to the receiver.
        const wasShared = sharedNativeFiles.has(nativeFile);
        sharedNativeFiles.add(nativeFile);
        try {
            await Share.share({ files: [nativeFile.url] });
        } catch (error) {
            if (!wasShared) sharedNativeFiles.delete(nativeFile);
            if (!hasPreparedCopy) await discardRecitationShareFile(nativeFile);
            throw error;
        }
    }
}

export async function saveRecitationFile(file: RecitationShareFile): Promise<boolean> {
    if (isNativeRecitationFile(file)) {
        return (await androidFiles.saveRecitationFile({ token: file.token, name: file.name })).saved;
    }
    if (Capacitor.getPlatform() === 'android') {
        const nativeFile = await prepareAndroidFile(file);
        try {
            return (await androidFiles.saveRecitationFile({ token: nativeFile.token, name: nativeFile.name })).saved;
        } finally {
            await discardRecitationShareFile(nativeFile);
        }
    }
    const url = URL.createObjectURL(file);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = file.name;
    document.body.append(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    return true;
}
