import { TOTAL_PAGES } from '../constants';
import { SURAHS } from '../constants/surahData';
import type { LessonPassage } from '../i18n/tajweedLessonTypes';
import { getAyahPageSync } from '../services/quranService';
import { getIkhfaPageWitnesses, type IkhfaPageWitness } from './ikhfaPageWitnesses';
import { loadTajweedPageWitnesses, type PageWitness, type PageWitnessRule } from './tajweedPageWitnesses';

export type SurahWitnessRule = 'ikhfa' | PageWitnessRule;

export function getSurahWitnessPageRange(surah: number): readonly [first: number, last: number] | undefined {
    const info = SURAHS[surah - 1];
    if (!info) return undefined;

    // The next surah may start on the same page as the current surah ends.
    const lastPage = getAyahPageSync(surah, info.ayahCount) ?? SURAHS[surah]?.startPage ?? TOTAL_PAGES;
    return [info.startPage, lastPage];
}

type PageGroups<T> = readonly (readonly T[])[];

async function collectSurahWitnesses<T extends { passage: LessonPassage }>(
    surah: number,
    loadPage: (page: number) => PageGroups<T> | Promise<PageGroups<T>>,
): Promise<T[][]> {
    const range = getSurahWitnessPageRange(surah);
    if (!range) return [];

    const [first, last] = range;
    const prefix = `${surah}:`;
    const pages = await Promise.all(Array.from({ length: last - first + 1 }, (_, index) => loadPage(first + index)));
    return pages.flatMap(groups => groups
        .filter(group => group[0]?.passage.verse.startsWith(prefix))
        .map(group => [...group]));
}

export function loadTajweedSurahWitnesses(rule: 'ikhfa', surah: number): Promise<IkhfaPageWitness[][]>;
export function loadTajweedSurahWitnesses(rule: PageWitnessRule, surah: number): Promise<PageWitness[][]>;
export function loadTajweedSurahWitnesses(rule: SurahWitnessRule, surah: number): Promise<IkhfaPageWitness[][] | PageWitness[][]>;
export function loadTajweedSurahWitnesses(rule: SurahWitnessRule, surah: number): Promise<IkhfaPageWitness[][] | PageWitness[][]> {
    if (rule === 'ikhfa') return collectSurahWitnesses(surah, page => getIkhfaPageWitnesses(page) ?? []);
    return collectSurahWitnesses(surah, page => loadTajweedPageWitnesses(rule, page));
}
