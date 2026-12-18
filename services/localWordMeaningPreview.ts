import { getWbwData, type StoredWbwData } from './translationStorageService';

export const localWordMeaningLanguages = ['tr', 'fr', 'fa'] as const;
export const localWordMeaningPreviewPath = '/';

export function isLoopbackAddress(hostname: string): boolean {
    return ['127.0.0.1', 'localhost', '[::1]'].includes(hostname);
}

export function localWordMeaningKey(language: string): string {
    return 'local-word-preview:' + language;
}

const previewRequests = new Map<string, Promise<StoredWbwData | null>>();

function loadPreviewMeanings(language: string): Promise<StoredWbwData | null> {
    const port = import.meta.env.VITE_LOCAL_WORD_PREVIEW_PORT;
    if (!port || !/^[0-9]{1,5}$/.test(port)) return Promise.resolve(null);
    const existing = previewRequests.get(language);
    if (existing) return existing;
    const request = fetch(`http://127.0.0.1:${port}/word-meanings/${language}`, {
        cache: 'no-store',
        credentials: 'omit',
        redirect: 'error',
        signal: AbortSignal.timeout(3000),
    }).then(async response => {
        if (!response.ok) return null;
        const pack: StoredWbwData = await response.json();
        return pack?.languageCode === localWordMeaningKey(language) && pack.data ? pack : null;
    }).catch(() => null).then(pack => {
        if (!pack) previewRequests.delete(language);
        return pack;
    });
    previewRequests.set(language, request);
    return request;
}

export async function getReaderWordMeanings(language: string) {
    const allowPreview = isLoopbackAddress(window.location.hostname)
        && localWordMeaningLanguages.some(code => code === language);
    if (!allowPreview) return getWbwData(language);
    const installed = await getWbwData(language).catch(() => null);
    if (installed) return installed;
    const preview = await loadPreviewMeanings(language);
    return preview ?? getWbwData(localWordMeaningKey(language));
}
