import { SURAHS } from '../constants/surahData';
import { getLocalAyahText } from '../utils/ayahTextHelper';
import type { AyahIrabWord } from './ayahIrabTrialWords';
import irabVersion from '../content/web-irab/v2/manifest.json';

const base = '/data/ayah-irab/v2';
const recentFiles = new Map<string, Promise<unknown>>();

export interface IrabBookSource {
    id: number;
    title: string;
    author: string;
}

export interface IrabCatalog {
    version: string;
    books: IrabBookSource[];
}

interface IrabAyahRow {
    words: AyahIrabWord[];
    bookIds: number[];
    sourceSpelling: boolean;
}

export interface IrabPassage {
    part: string;
    page: number;
    text: string;
    context?: string;
}

interface IrabBookChapter {
    ayahs: Record<number, { pages: number[]; grammar: number[]; scoped: boolean; sourceUrl?: string }>;
    passages: IrabPassage[];
}

export interface IrabBookContent {
    pages: IrabPassage[];
    grammar: IrabPassage[];
    scoped: boolean;
    sourceUrl?: string;
}

function loadJson<T>(path: string): Promise<T> {
    let request = recentFiles.get(path);
    if (request) {
        recentFiles.delete(path);
    } else {
        request = fetch(`${base}/${path}?v=${irabVersion.version}`).then(response => {
            if (!response.ok) throw new Error(`Unable to read I'rab data: ${path}`);
            return response.json();
        }).catch(error => {
            if (recentFiles.get(path) === request) recentFiles.delete(path);
            throw error;
        });
    }
    recentFiles.set(path, request);
    if (recentFiles.size > 12) {
        const oldest = recentFiles.keys().next().value;
        if (oldest) recentFiles.delete(oldest);
    }
    return request as Promise<T>;
}

export function hasMushafIrab(surah: number, ayah: number) {
    return Number.isInteger(surah) && Number.isInteger(ayah) && ayah >= 1 && ayah <= (SURAHS[surah - 1]?.ayahCount ?? 0);
}

export function loadIrabCatalog(): Promise<IrabCatalog> {
    return loadJson<IrabCatalog>('catalog.json');
}

export async function loadMushafIrab(surah: number, ayah: number) {
    const [text, catalog, chapter] = await Promise.all([
        getLocalAyahText(surah, ayah),
        loadIrabCatalog(),
        loadJson<Record<number, IrabAyahRow>>(`ayahs/${surah}.json`),
    ]);
    const row = chapter[ayah];
    if (!text || !row) throw new Error(`Missing I'rab data for ${surah}:${ayah}`);
    const books = catalog.books.filter(book => row.bookIds.includes(book.id));
    const defaultBook = books.find(book => book.id === 1772) ?? books.find(book => book.id === 316) ?? books[0];
    if (!defaultBook) throw new Error(`Missing I'rab books for ${surah}:${ayah}`);
    return {
        text, books, defaultBook, version: catalog.version, words: row.words, sourceSpelling: row.sourceSpelling,
    };
}

export async function loadIrabBook(surah: number, ayah: number, book: number): Promise<IrabBookContent> {
    const chapter = await loadJson<IrabBookChapter>(`books/${book}/${surah}.json`);
    const entry = chapter.ayahs[ayah];
    if (!entry) throw new Error(`Missing I'rab text for book ${book}, ${surah}:${ayah}`);
    const pages = entry.pages.map(index => chapter.passages[index]);
    const grammar = entry.grammar.map(index => chapter.passages[index]);
    if (!pages.length || pages.some(page => !page) || grammar.some(page => !page)) throw new Error('Invalid I’rab passage index');
    return { pages, grammar, scoped: entry.scoped, sourceUrl: entry.sourceUrl };
}

export function irabBookUrl(surah: number, book: number) {
    return `https://quranpedia.net/surah/1/${surah}/book/${book}`;
}
