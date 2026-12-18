import { getWbwData } from './translationStorageService';

export const localWordMeaningLanguages = ['tr', 'fr', 'fa'] as const;
export const localWordMeaningPreviewPath = '/?word-meaning-preview=1';

export function isLoopbackAddress(hostname: string): boolean {
    return ['127.0.0.1', 'localhost', '[::1]'].includes(hostname);
}

export function localWordMeaningKey(language: string): string {
    return 'local-word-preview:' + language;
}

export async function getReaderWordMeanings(language: string) {
    const allowPreview = isLoopbackAddress(window.location.hostname)
        && new URLSearchParams(window.location.search).get('word-meaning-preview') === '1'
        && localWordMeaningLanguages.some(code => code === language);
    if (allowPreview) {
        const local = await getWbwData(localWordMeaningKey(language));
        if (local) return local;
    }
    return getWbwData(language);
}
