import type { StoredWbwData } from './translationStorageService';

export const localWordMeaningLanguages = ['tr', 'fr', 'fa', 'sq', 'zh', 'ur', 'hi'] as const;
export const localWordMeaningPreviewPath = '/';

export function isLoopbackAddress(hostname: string): boolean {
    return ['127.0.0.1', 'localhost', '[::1]'].includes(hostname);
}

export function localWordMeaningKey(language: string): string {
    return 'local-word-preview:' + language;
}

const previewRequests = new Map<string, Promise<StoredWbwData | null>>();

export function hasLocalWordMeaningPreview(language: string): boolean {
    const port = import.meta.env.VITE_LOCAL_WORD_PREVIEW_PORT;
    return isLoopbackAddress(window.location.hostname)
        && localWordMeaningLanguages.some(code => code === language)
        && Boolean(port && /^[0-9]{1,5}$/.test(port));
}

export function loadPreviewMeanings(language: string): Promise<StoredWbwData | null> {
    if (!hasLocalWordMeaningPreview(language) || navigator.onLine === false) return Promise.resolve(null);
    const port = import.meta.env.VITE_LOCAL_WORD_PREVIEW_PORT;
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
