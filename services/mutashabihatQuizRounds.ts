import { useMemo, useState } from 'react';
import {
    HIZB_BOUNDARIES, JUZ_BOUNDARIES, RUB_BOUNDARIES, type StructureBoundary, type VerseRef,
} from '../constants/structureBoundaries';

export const quizBoundaries = { juz: JUZ_BOUNDARIES, hizb: HIZB_BOUNDARIES, rub: RUB_BOUNDARIES };
export const quizRoundSize = 10;

const ordinal = ({ surah, ayah }: VerseRef) => surah * 1000 + ayah;

export function isInQuizBoundary(verse: VerseRef, boundary: StructureBoundary) {
    const position = ordinal(verse);
    return position >= ordinal(boundary.start) && position <= ordinal(boundary.end);
}

type QuizRound = { index: number; fingerprint: string; size: number };
type QuizScore = { fingerprint: string; correct: number; size: number };
const scoreKey = (scope: string) => 'mushaf-mutashabihat-rounds-v1:' + scope;

function readScores(scope: string): Record<number, QuizScore> {
    try {
        const value = JSON.parse(localStorage.getItem(scoreKey(scope)) ?? '{}');
        return value && typeof value === 'object' && !Array.isArray(value) ? value : {};
    } catch {
        return {};
    }
}

export function useQuizRounds<T extends { id: string }>(items: T[], scope: string) {
    const [selection, setSelection] = useState<{ scope: string; index: number }>();
    const [saved, setSaved] = useState<{ scope: string; scores: Record<number, QuizScore> }>();
    const scores = useMemo(() => saved?.scope === scope ? saved.scores : readScores(scope), [saved, scope]);
    const rounds = useMemo(() => Array.from({ length: Math.ceil(items.length / quizRoundSize) }, (_, index) => {
        const questions = items.slice(index * quizRoundSize, (index + 1) * quizRoundSize);
        return { index, fingerprint: JSON.stringify(questions.map(item => item.id)), size: questions.length };
    }), [items]);
    const scoreFor = ({ index, fingerprint, size }: QuizRound) => {
        const score = scores[index];
        return score?.fingerprint === fingerprint && score.size === size
            && Number.isInteger(score.correct) && score.correct >= 0 && score.correct <= size ? score : undefined;
    };
    const round = (selection?.scope === scope ? rounds[selection.index] : undefined)
        ?? rounds.find(item => !scoreFor(item)) ?? rounds[0];
    const options = rounds.map(item => ({ index: item.index, size: item.size, score: scoreFor(item)?.correct }));

    return {
        options,
        selected: round?.index,
        select: (index: number) => setSelection({ scope, index }),
        next: () => setSelection(undefined),
        questions: () => round ? items.slice(round.index * quizRoundSize, (round.index + 1) * quizRoundSize) : [],
        save: (correct: number) => {
            if (!round) return false;
            const updated = { ...readScores(scope), [round.index]: { fingerprint: round.fingerprint, correct, size: round.size } };
            try {
                localStorage.setItem(scoreKey(scope), JSON.stringify(updated));
                setSaved({ scope, scores: updated });
                return true;
            } catch {
                return false;
            }
        },
    };
}
