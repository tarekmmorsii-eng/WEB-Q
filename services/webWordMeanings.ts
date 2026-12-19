import { Capacitor } from '@capacitor/core';
import { LANGUAGE_DATA_UPDATED } from './initialLanguageDownload';
import {
    hasLocalWordMeaningPreview, isLoopbackAddress, loadPreviewMeanings, localWordMeaningKey,
    localWordMeaningLanguages,
} from './localWordMeaningPreview';
import { deleteWbwData, getWbwData, saveWbwData, type StoredWbwData } from './translationStorageService';

export const webWordMeaningLanguages = localWordMeaningLanguages;
const languages = new Set<string>(webWordMeaningLanguages);
const syncInterval = 24 * 60 * 60 * 1000;
const retryInterval = 60 * 60 * 1000;
const operations = new Map<string, Promise<unknown>>();
const revisionPattern = /^[a-f\d]{64}$/;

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

export function canDownloadWebWordMeanings(language: string) {
    return !Capacitor.isNativePlatform() && (hasWebWordMeanings(language) || hasLocalWordMeaningPreview(language));
}

function syncedWordMeaningsKey(language: string) {
    return 'quran-foundation-word-meanings:' + language;
}

export async function getDownloadedWebWordMeanings(language: string): Promise<StoredWbwData | null> {
    if (Capacitor.isNativePlatform() || !languages.has(language)) return null;
    const synced = await getWbwData(syncedWordMeaningsKey(language));
    if (synced || hasWebWordMeanings(language) || !isLoopbackAddress(window.location.hostname)) return synced;
    return getWbwData(localWordMeaningKey(language));
}

export async function getReaderWordMeanings(language: string): Promise<StoredWbwData | null> {
    const downloaded = await getDownloadedWebWordMeanings(language).catch(() => null);
    if (downloaded) return downloaded;
    const installed = await getWbwData(language).catch(() => null);
    if (installed || Capacitor.isNativePlatform() || hasWebWordMeanings(language)) return installed;
    return loadPreviewMeanings(language);
}

function wordMeaningsUpdated(language: string) {
    window.dispatchEvent(new CustomEvent(LANGUAGE_DATA_UPDATED, { detail: language }));
}

// Serialize writes and removal for a language, including competing tabs when Web Locks are available.
function withWordMeaningLock<T>(language: string, task: () => Promise<T>): Promise<T> {
    const previous = operations.get(language) ?? Promise.resolve();
    const operation = previous.catch(() => {}).then(() => navigator.locks
        ? navigator.locks.request(syncedWordMeaningsKey(language), task)
        : task());
    operations.set(language, operation);
    return operation.finally(() => {
        if (operations.get(language) === operation) operations.delete(language);
    });
}

function downloadData(body: unknown, language: string) {
    const pack = body as {
        languageCode?: string;
        revision?: string;
        coverage?: { total: number; translated: number };
        data?: Record<string, Record<string, { translation: string }>>;
    } | null;
    if (pack?.languageCode !== language || !pack.revision || !revisionPattern.test(pack.revision)
        || pack.coverage?.total !== 77432 || !pack.data || Array.isArray(pack.data)) {
        throw new Error('Invalid word meanings download');
    }
    let count = 0;
    for (const [verse, words] of Object.entries(pack.data)) {
        if (!/^[1-9]\d{0,2}:[1-9]\d{0,2}$/.test(verse) || !words || typeof words !== 'object'
            || Array.isArray(words) || !Object.keys(words).length) {
            throw new Error('Invalid word meanings verse');
        }
        for (const [position, entry] of Object.entries(words)) {
            if (!/^[1-9]\d{0,2}$/.test(position) || typeof entry?.translation !== 'string' || !entry.translation.trim()) {
                throw new Error('Invalid word meaning');
            }
            count++;
        }
    }
    if (!count || count > pack.coverage.total || count !== pack.coverage.translated) {
        throw new Error('Incomplete word meanings download');
    }
    return { revision: pack.revision, data: pack.data };
}

async function syncWebWordMeanings(origin: string, language: string, previous: StoredWbwData | null) {
    const key = syncedWordMeaningsKey(language);
    const revision = previous?.revision && revisionPattern.test(previous.revision) ? previous.revision : null;
    const query = revision ? '?revision=' + revision : '';
    const response = await fetch(`${origin}/reader/word-meanings/${language}${query}`, {
        signal: AbortSignal.timeout(150_000),
        cache: 'no-store',
        credentials: 'omit',
        redirect: 'error',
    });
    if (response.status === 204 && previous && revision) {
        await saveWbwData({ ...previous, timestamp: Date.now() });
        return true;
    }
    if (response.status === 410) {
        if (previous) {
            await deleteWbwData(key);
            wordMeaningsUpdated(language);
        }
        return false;
    }
    if (!response.ok || !response.headers.get('content-type')?.includes('application/json')) {
        throw new Error('Word meanings download failed');
    }
    const pack = downloadData(await response.json(), language);
    await saveWbwData({ ...pack, languageCode: key, timestamp: Date.now() });
    wordMeaningsUpdated(language);
    return true;
}

export function downloadWebWordMeanings(language: string): Promise<void> {
    return withWordMeaningLock(language, async () => {
        const origin = serviceOrigin();
        if (origin && languages.has(language)) {
            const previous = await getWbwData(syncedWordMeaningsKey(language));
            if (await syncWebWordMeanings(origin, language, previous)) return;
        } else {
            const preview = await loadPreviewMeanings(language);
            if (preview) {
                await saveWbwData(preview);
                wordMeaningsUpdated(language);
                return;
            }
        }
        throw new Error('Word meanings unavailable');
    });
}

export function removeDownloadedWebWordMeanings(language: string): Promise<void> {
    return withWordMeaningLock(language, async () => {
        await deleteWbwData(syncedWordMeaningsKey(language));
        if (isLoopbackAddress(window.location.hostname)) await deleteWbwData(localWordMeaningKey(language));
        wordMeaningsUpdated(language);
    });
}

export function watchWebWordMeaningUpdates() {
    const origin = serviceOrigin();
    if (!origin) return;
    let checking = false;
    const refresh = async () => {
        if (checking || navigator.onLine === false || document.visibilityState === 'hidden') return;
        checking = true;
        try {
            for (const language of webWordMeaningLanguages) {
                await withWordMeaningLock(language, async () => {
                    const previous = await getWbwData(syncedWordMeaningsKey(language));
                    if (previous && Date.now() - previous.timestamp >= syncInterval) {
                        await syncWebWordMeanings(origin, language, previous);
                    }
                }).catch(() => { /* Keep the installed copy until the service is reachable again. */ });
            }
        } finally {
            checking = false;
        }
    };

    void refresh();
    const timer = window.setInterval(refresh, retryInterval);
    document.addEventListener('visibilitychange', refresh);
    window.addEventListener('online', refresh);
    return () => {
        window.clearInterval(timer);
        document.removeEventListener('visibilitychange', refresh);
        window.removeEventListener('online', refresh);
    };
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
