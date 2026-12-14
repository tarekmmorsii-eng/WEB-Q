import type { Language } from '../i18n/translations';
import { getWebTafsirPassage, getWebTafsirSource, loadWebTafsir, type WebTafsirEdition } from './webMushafTafsir';

export type GuideTafsir = WebTafsirEdition & { sourceName?: string };
export type GuideTafsirResult = GuideTafsir | 'unavailable' | null;
export const getGuideTafsirPassageIndex = getWebTafsirPassage;

export async function getGuideTafsir(language: Language): Promise<GuideTafsirResult> {
    try {
        const edition = await loadWebTafsir(language);
        return { ...edition, sourceName: getWebTafsirSource(language)?.title };
    } catch {
        return 'unavailable';
    }
}
