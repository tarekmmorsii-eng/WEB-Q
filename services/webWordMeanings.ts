import { Capacitor } from '@capacitor/core';
import { isLoopbackAddress } from './localWordMeaningPreview';

const languages = new Set(['tr', 'fr', 'fa']);

function serviceOrigin() {
    const value = import.meta.env?.VITE_WEB_WORD_MEANINGS_ORIGIN;
    if (!value || Capacitor.isNativePlatform()) return null;
    try {
        const url = new URL(value);
        const local = isLoopbackAddress(url.hostname) && isLoopbackAddress(window.location.hostname);
        return (url.protocol === 'https:' || (local && url.protocol === 'http:')) ? url.origin : null;
    } catch {
        return null;
    }
}

export function hasWebWordMeanings(language: string) {
    return languages.has(language) && Boolean(serviceOrigin());
}

export async function loadWebWordMeaning(
    language: string, surah: number, ayah: number, position: number, signal: AbortSignal,
): Promise<string | null> {
    const origin = serviceOrigin();
    if (!origin || !languages.has(language)) return null;

    const response = await fetch(`${origin}/reader/word-meaning/${language}/${surah}/${ayah}/${position}`, {
        signal: AbortSignal.any([signal, AbortSignal.timeout(4_000)]),
        cache: 'no-store',
        credentials: 'omit',
        redirect: 'error',
    });
    if (!response.ok || !response.headers.get('content-type')?.includes('application/json')) return null;
    const word = await response.json();
    if (word.language !== language || word.location !== `${surah}:${ayah}:${position}`) return null;
    return typeof word.meaning === 'string' ? word.meaning.trim() || null : null;
}
