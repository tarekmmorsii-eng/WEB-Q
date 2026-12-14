import type { LessonPassage } from '../i18n/tajweedLessonTypes';

type Verse = LessonPassage['verse'];
type Mode = 'reading' | 'join' | 'stop' | 'join-and-stop' | 'printed';
type Reason = { ar: string; en: string; mode: Mode };
type Following = readonly [verse: Verse, page: number, word: number];
type Position = readonly [word: number, reason: string, letter?: string | null, following?: Following];
type VerseGroup = readonly [verse: Verse, ...positions: Position[]];
type RuleCorpus = {
    pages: readonly (readonly VerseGroup[])[];
    reasons: Readonly<Record<string, Reason>>;
    trialOnly?: readonly (readonly [verse: Verse, word: number])[];
};
type CorpusModule = { default: { rules: Partial<Record<PageWitnessRule, RuleCorpus>> } };

const loadMadd = () => import('../constants/tajweedMaddWitnessCorpus.json') as unknown as Promise<CorpusModule>;
const loadConsonants = () => import('../constants/tajweedConsonantWitnessCorpus.json') as unknown as Promise<CorpusModule>;
const loadMarks = () => import('../constants/tajweedReadingMarkWitnessCorpus.json') as unknown as Promise<CorpusModule>;
const loaders = {
    natural: loadMadd, arid: loadMadd, leen: loadMadd, connected: loadMadd,
    separated: loadMadd, 'silah-kubra': loadMadd, necessary: loadMadd,
    ghunnah: loadConsonants, qalqalah: loadConsonants, tafkhim: loadConsonants,
    silent: loadMarks, 'stop-frame': loadMarks,
};

export type PageWitnessRule = keyof typeof loaders;
export type PageWitness = {
    passage: LessonPassage;
    caseId: string;
    reason: Reason;
    letter?: string | null;
    following?: Pick<LessonPassage, 'verse' | 'words' | 'page'>;
};

export function isPageWitnessRule(rule: string): rule is PageWitnessRule {
    return Object.hasOwn(loaders, rule);
}

export async function loadTajweedPageWitnesses(rule: PageWitnessRule, page: number): Promise<PageWitness[][]> {
    const { default: { rules } } = await loaders[rule]();
    const corpus = rules[rule];
    const groups = corpus?.pages[page - 1];
    if (!corpus || !groups) throw Error('No witness data for the requested rule and page');
    return groups.map(([verse, ...positions]) => positions
        .map(([word, caseId, letter, next]) => {
            const reason = corpus.reasons[caseId];
            if (!reason) throw Error('Missing witness explanation');
            return {
                passage: { verse, page, words: word === 1 ? [word] : [word - 1, word], focus: [word] },
                caseId,
                reason,
                letter,
                following: next && { verse: next[0], page: next[1], words: [next[2]] },
            };
        })).filter(group => group.length > 0);
}
