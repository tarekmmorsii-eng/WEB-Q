import type { LessonQuestion, Localized } from '../i18n/tajweedLessonTypes';
import type { PageWitness } from './tajweedPageWitnesses';

export type PagePracticeQuestion = LessonQuestion & { following?: PageWitness['following'] };

export type PagePracticeDraft = {
    prompt: Localized;
    answer: Localized;
    alternatives: readonly [Localized, Localized];
    why?: Localized;
};

export const pagePracticeLimit = 5;
export const bilingual = (ar: string, en: string): Localized => ({ ar, en });

const answerPositions = [0, 1, 2] as const;

export function makePagePracticeQuestion(
    { passage, following, reason }: Pick<PageWitness, 'passage' | 'following' | 'reason'>,
    index: number,
    { prompt, answer, alternatives: [first, second], why = reason }: PagePracticeDraft,
): PagePracticeQuestion {
    const ayah = Number(passage.verse.split(':')[1]);
    const correct = answerPositions[(passage.page + ayah + passage.focus[0] + index) % answerPositions.length];
    const options: LessonQuestion['options'] = correct === 0 ? [answer, first, second]
        : correct === 1 ? [first, answer, second] : [first, second, answer];
    return { passage, following, prompt, options, correct, why };
}
