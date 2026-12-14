import corpus from '../constants/ikhfaWitnessCorpus.json';
import type { TajweedLearningText } from '../i18n/tajweedLearningText';
import type { LessonPassage } from '../i18n/tajweedLessonTypes';
import type { IkhfaQuizExample } from './ikhfaQuizExamples';

type Verse = LessonPassage['verse'];
type Kind = IkhfaQuizExample['kind'] | 'ayn' | 'sin' | 'sin-join';
type Trigger = IkhfaQuizExample['trigger'];
type Next = readonly [verse: Verse, page: number, word?: number];
type AlignmentEdit = readonly [index: number, count: number, pieces?: readonly string[]];
type Position = readonly [word: number, kind: Kind, trigger: Trigger, next?: Next];
type VersePositions = readonly [verse: Verse, ...witnesses: Position[]];
export type IkhfaPageWitness = {
    kind: Kind;
    trigger: Trigger;
    passage: LessonPassage;
    following?: Pick<LessonPassage, 'verse' | 'words'> & { page: number };
    firstDal?: true;
};

export function ikhfaWitnessExplanation(
    { passage, following, kind, trigger, firstDal }: IkhfaPageWitness,
    text: TajweedLearningText,
): string {
    const letter = text.quiz.letters[trigger];
    if (following) {
        return text.pageWitnesses.verseJoin(Number(passage.verse.split(':')[1]), Number(following.verse.split(':')[1]), letter);
    }
    if (kind === 'sin-join') return text.pageWitnesses.sinJoin;
    if (kind === 'ayn' || kind === 'sin') return text.pageWitnesses.letterName(kind, letter);
    return firstDal ? text.pageWitnesses.firstDal : text.quiz.reason[kind](letter);
}

// Derived from the bundled verses, the QCF V2 page slots and the King Fahd Hafs corpus.
// Regenerate with scripts/build-ikhfa-witnesses.mjs.
const { alignment, pages } = corpus as unknown as {
    alignment: Partial<Record<Verse, readonly AlignmentEdit[]>>;
    pages: readonly (readonly VersePositions[])[];
};

export function getQcfAlignedWords(verse: Verse, words: readonly string[]): readonly string[] {
    const edits = alignment[verse];
    if (!edits) return words;
    const aligned = [...words];
    for (const [index, count, pieces] of edits) {
        aligned.splice(index, count, ...(pieces ?? [aligned.slice(index, index + count).join(' ')]));
    }
    return aligned;
}

const extraContext: Partial<Record<string, readonly number[]>> = {
    '2:23:2': [1, 2],
    '2:23:15': [14, 15, 16],
    '2:23:19': [18, 19],
};
const witnessesByPage = new Map<number, readonly (readonly IkhfaPageWitness[])[]>();

export function getIkhfaPageWitnesses(page: number): readonly (readonly IkhfaPageWitness[])[] | undefined {
    const groups = pages[page - 1];
    if (!groups) return undefined;
    const cached = witnessesByPage.get(page);
    if (cached) return cached;
    const result = groups.map(([verse, ...positions]) => positions.map(([word, kind, trigger, next]): IkhfaPageWitness => {
        const hasNextWord = kind === 'across' || kind === 'tanwin' || kind === 'sin-join';
        const words = extraContext[`${verse}:${word}`] ?? (hasNextWord && !next ? [word, word + 1] : [word]);
        return {
            kind, trigger,
            passage: { verse, page, words, focus: [word] },
            following: next && next[0] !== verse ? { verse: next[0], page: next[1], words: [next[2] ?? 1] } : undefined,
            firstDal: verse === '2:22' && word === 21 && kind === 'within' ? true : undefined,
        };
    }));
    witnessesByPage.set(page, result);
    return result;
}
