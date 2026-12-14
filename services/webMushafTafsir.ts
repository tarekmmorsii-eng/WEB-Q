import catalog from '../constants/webTafsirEditions.json';
import type { Language } from '../i18n/translations';

const directory = '/data/guide-tafsir/v2';
export const bundledTafsirLanguages: readonly Language[] = ['ar', 'en'];

export interface WebTafsirEdition {
    language: Language;
    direction: 'rtl' | 'ltr';
    verses: Partial<Record<string, number>>;
    passages: { text: string; footnotes?: string }[];
    unverifiedVerses?: string[];
}

export function getWebTafsirSource(language: Language) {
    return catalog.find(edition => edition.language === language);
}

export function getWebTafsirPassage(edition: WebTafsirEdition, key: string) {
    return edition.unverifiedVerses?.includes(key) ? undefined : edition.verses[key];
}

let availableLanguages: Promise<readonly Language[]> | undefined;
export function getWebTafsirLanguages() {
    return availableLanguages ??= fetch(`${directory}/local-editions.json`).then(async response => {
        if (!response.ok || !response.headers.get('content-type')?.includes('json')) return bundledTafsirLanguages;
        const entries: unknown = await response.json();
        if (!Array.isArray(entries)) return bundledTafsirLanguages;
        return [...new Set<Language>([...bundledTafsirLanguages, ...entries.filter(value => catalog.some(row => row.language === value))])];
    }).catch(() => bundledTafsirLanguages);
}

let lastEdition: { language: Language; request: Promise<WebTafsirEdition> } | undefined;

export function loadWebTafsir(language: Language) {
    if (lastEdition?.language === language) return lastEdition.request;
    const source = getWebTafsirSource(language);
    if (!source) return Promise.reject(new Error('Tafsir language unavailable'));
    const request = fetch(`${directory}/${language}.json?v=${source.sha256.slice(0, 12)}`, {
        signal: AbortSignal.timeout(15_000),
    }).then(async response => {
        if (!response.ok || !response.headers.get('content-type')?.includes('json')) throw new Error('Tafsir could not be loaded');
        const edition: WebTafsirEdition = await response.json();
        if (edition.language !== language || edition.direction !== source.direction ||
            !edition.verses || !Array.isArray(edition.passages) || !edition.passages.length) throw new Error('Invalid tafsir edition');
        return edition;
    }).catch(error => {
        if (lastEdition?.request === request) lastEdition = undefined;
        throw error;
    });
    lastEdition = { language, request };
    return request;
}
