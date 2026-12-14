import type { Mutashabiha } from '../types';
import quizSeeds from '../src/assets/locate-complete-seeds.json';
import { loadWordReviewVerses } from './wordReviewVerses';

export interface QuizVerse {
    surah: number;
    ayah: number;
    page: number;
    text: string;
    words: string[];
    wordOffsets: number[];
    normalized: string[];
    line: string;
}

export interface QuizPair {
    id: string;
    first: QuizVerse;
    second: QuizVerse;
}

interface QuizOption {
    verse: QuizVerse;
    text: string;
    at: number;
}

export interface LocateCompleteQuestion {
    id: string;
    prompt: string;
    correct: QuizOption;
    choices: QuizOption[];
    reviewed?: boolean;
}

interface LocateCompleteSeed {
    ref: string;
    prompt: string;
    alternatives: { ref: string; phrase: string }[];
}

const verseKey = (surah: number, ayah: number) => [surah, ayah].join(':');
const ref = (verse: QuizVerse) => verseKey(verse.surah, verse.ayah);
const pairKey = (first: string, second: string) => first < second ? [first, second].join('|') : [second, first].join('|');
const normalize = (word: string) => word.normalize('NFKC')
    .replace(/[\u0640\u064b-\u065f\u0670\u06d6-\u06ed]/g, '')
    .replace(/ٱ/g, 'ا')
    .replace(/[^\u0621-\u064a]/g, '');
const normalizedPhrase = (phrase: string) => phrase.split(/\s+/).map(normalize).filter(Boolean);

let verseRequest: Promise<Map<string, QuizVerse>> | undefined;

export function getQuizVerses(): Promise<Map<string, QuizVerse>> {
    return verseRequest ??= loadWordReviewVerses().then(records => {
        const verses = new Map<string, QuizVerse>();
        for (const [key, { text, page }] of Object.entries(records)) {
            const [surah, ayah] = key.split(':').map(Number);
            const tokens = [...text.matchAll(/\S+/g)].filter(match => normalize(match[0]));
            const words = tokens.map(match => match[0]);
            const normalized = words.map(normalize);
            verses.set(key, { surah, ayah, page, text, words, normalized,
                wordOffsets: tokens.map(match => match.index!), line: normalized.join(' ') });
        }
        return verses;
    }).catch(error => {
        verseRequest = undefined;
        throw error;
    });
}

export function buildQuizBank(data: Mutashabiha[], verses: Map<string, QuizVerse>) {
    const pairs = new Map<string, QuizPair>();
    const add = (a: string, b: string) => {
        const first = verses.get(a);
        const second = verses.get(b);
        if (!first || !second || first.surah === second.surah) return;
        const id = pairKey(a, b);
        pairs.set(id, { id, first, second });
    };
    for (const { sourceAyah, similarAyahs } of data) {
        const source = verseKey(sourceAyah.surahNumber, sourceAyah.ayahNumber);
        for (const { surahNumber, ayahNumber } of similarAyahs) add(source, verseKey(surahNumber, ayahNumber));
    }
    for (const seed of quizSeeds.pairs) add(seed.first, seed.second);
    return [...pairs.values()];
}

type Span = { start: number; end: number };

function locatePhrase(verse: QuizVerse, phrase: string): Span | undefined {
    const words = normalizedPhrase(phrase);
    if (!words.length) return;
    const start = verse.normalized.findIndex((_, index) => words.every((word, i) => verse.normalized[index + i] === word));
    if (start >= 0) return { start, end: start + words.length };
}

function option(verse: QuizVerse, span: Span): QuizOption {
    const at = verse.wordOffsets[span.start];
    const last = span.end - 1;
    return { verse, at, text: verse.text.slice(at, verse.wordOffsets[last] + verse.words[last].length) };
}

function buildReviewedQuestions(verses: Map<string, QuizVerse>, seeds: LocateCompleteSeed[]): LocateCompleteQuestion[] {
    return seeds.flatMap(seed => {
        const target = verses.get(seed.ref);
        const stem = target && locatePhrase(target, seed.prompt);
        if (!target || !stem || stem.end === target.words.length) return [];

        const distractors = seed.alternatives.flatMap(alternative => {
            const verse = verses.get(alternative.ref);
            const span = verse && locatePhrase(verse, alternative.phrase);
            return verse && span ? [option(verse, span)] : [];
        });
        const correct = option(target, { start: stem.end, end: target.words.length });
        const choices = [correct, ...distractors];
        const surahs = new Set(choices.map(choice => choice.verse.surah));
        if (choices.length !== 3 || surahs.size !== 3
            || new Set(choices.map(choice => normalizedPhrase(choice.text).join(' '))).size !== 3) return [];

        // The quoted stem must identify exactly one of the three offered surahs.
        for (const verse of verses.values()) {
            if (verse.surah !== target.surah && surahs.has(verse.surah) && locatePhrase(verse, seed.prompt)) return [];
        }
        return [{ id: seed.ref, prompt: option(target, stem).text, correct, choices, reviewed: true }];
    });
}

type WordPosition = { verse: QuizVerse; index: number };

const firstRecitedWord = (verse: QuizVerse) =>
    verse.ayah === 1 && verse.surah !== 1 && verse.normalized.slice(0, 4).join(' ') === 'بسم الله الرحمن الرحيم' ? 4 : 0;
const wordPair = (first: string, second: string) => first + ' ' + second;
const sameStart = (a: string[], b: string[]) =>
    a.slice(0, Math.min(a.length, b.length)).every((word, index) => word === b[index]);

function buildScopedQuestions(
    verses: Map<string, QuizVerse>, bank: QuizPair[], inScope: (verse: QuizVerse) => boolean, pairOnly = false,
): LocateCompleteQuestion[] {
    const targets = new Set([...verses.values()].filter(inScope));
    if (!targets.size) return [];
    const pairs = new Map<string, WordPosition[]>();
    const related = new Map<QuizVerse, Set<QuizVerse>>();
    for (const verse of verses.values()) {
        for (let index = firstRecitedWord(verse); index < verse.words.length - 1; index++) {
            const key = wordPair(verse.normalized[index], verse.normalized[index + 1]);
            const entries = pairs.get(key);
            if (entries) entries.push({ verse, index });
            else pairs.set(key, [{ verse, index }]);
        }
    }
    const connect = (verse: QuizVerse, other: QuizVerse) => {
        if (!targets.has(verse)) return;
        let matches = related.get(verse);
        if (!matches) related.set(verse, matches = new Set());
        matches.add(other);
    };
    for (const { first, second } of bank) {
        if (first.surah === second.surah) continue;
        connect(first, second);
        connect(second, first);
    }

    const questions = buildReviewedQuestions(verses, quizSeeds.locateComplete).flatMap(question => {
        const { verse } = question.correct;
        if (!inScope(verse)) return [];
        if (!pairOnly) return [question];
        const alternative = question.choices.find(choice => related.get(verse)?.has(choice.verse));
        return alternative ? [{ ...question, choices: [question.correct, alternative] }] : [];
    });
    const reviewed = new Set(questions.map(question => question.correct.verse));

    for (const target of targets) {
        if (reviewed.has(target)) continue;
        const start = firstRecitedWord(target);
        if (target.words.length - start < 3) continue;
        const opening = pairs.get(wordPair(target.normalized[start], target.normalized[start + 1])) ?? [];
        const neighbors = related.get(target) ?? new Set<QuizVerse>();
        let best: { question: LocateCompleteQuestion; score: number } | undefined;

        // Each question quotes a distinctive stem and three literal continuations.
        // Prefer existing similar verses, then verses sharing a two-word anchor.
        for (let end = start + 2; end < Math.min(target.words.length, start + 13); end++) {
            const stem = target.normalized.slice(start, end);
            const wordCount = end - start;
            const blocked = new Set<number>();
            for (const { verse, index } of opening) {
                if ((verse === target && index === start) || !stem.every((word, i) => verse.normalized[index + i] === word)) continue;
                blocked.add(verse.surah);
            }
            if (blocked.has(target.surah)) continue;
            blocked.add(target.surah);

            const correctEnd = Math.min(end + 6, target.words.length);
            const expected = target.normalized.slice(end, correctEnd);
            const alternatives: { verse: QuizVerse; index: number; end: number; words: string[]; score: number }[] = [];
            const considered = new Set<string>();
            const add = (verse: QuizVerse, index: number, anchor: number) => {
                if (pairOnly && !neighbors.has(verse)) return;
                const otherStart = firstRecitedWord(verse);
                if (blocked.has(verse.surah) || index <= otherStart || index >= verse.words.length) return;
                const key = ref(verse) + '@' + index;
                if (considered.has(key)) return;
                considered.add(key);
                const linked = neighbors.has(verse);
                const context = verse.normalized.slice(Math.max(otherStart, index - wordCount - 2), index);
                const overlap = new Set(stem.filter(word => context.includes(word))).size;
                if (overlap < (linked ? 1 : 2)) return;
                const nextEnd = Math.min(index + 6, verse.words.length);
                const words = verse.normalized.slice(index, nextEnd);
                if (sameStart(words, expected)) return;
                const score = overlap * 3 + anchor * 2 + (linked ? 6 : 0) - Math.min(4, Math.abs(index - otherStart - wordCount));
                alternatives.push({ verse, index, end: nextEnd, words, score });
            };
            const tail = wordPair(stem[wordCount - 2], stem[wordCount - 1]);
            for (const { verse, index } of pairs.get(tail) ?? []) add(verse, index + 2, 2);
            for (const { verse, index } of opening) add(verse, index + wordCount, 1);
            for (const verse of neighbors) {
                const verseStart = firstRecitedWord(verse);
                for (let index = verseStart; index < verse.normalized.length - 1; index++) {
                    if (verse.normalized[index] === stem[wordCount - 1]) add(verse, index + 1, 1);
                }
                add(verse, verseStart + wordCount, 0);
            }
            alternatives.sort((a, b) => b.score - a.score);
            const first = alternatives[0];
            const second = first && alternatives.find(other => other.verse.surah !== first.verse.surah && !sameStart(first.words, other.words));
            if (!first || (!pairOnly && !second)) continue;
            const choices = pairOnly || !second ? [first] : [first, second];
            const score = choices.reduce((sum, choice) => sum + choice.score, 0) - wordCount / 4;
            if (best && score <= best.score) continue;
            const correct = option(target, { start: end, end: correctEnd });
            best = {
                score, question: {
                    id: ref(target), prompt: option(target, { start, end }).text, correct,
                    choices: [correct, ...choices.map(other => option(other.verse, { start: other.index, end: other.end }))],
                },
            };
        }
        if (best) questions.push(best.question);
    }
    return questions;
}

export function shuffleQuiz<T>(values: readonly T[]) {
    const result = [...values];
    for (let end = result.length - 1; end > 0; end--) {
        const index = Math.floor(Math.random() * (end + 1));
        [result[end], result[index]] = [result[index], result[end]];
    }
    return result;
}


export function getLocatePairRounds(verses: Map<string, QuizVerse>, bank: QuizPair[], first: number, second: number) {
    if (first === second) return [];
    const related = bank.filter(pair => (pair.first.surah === first && pair.second.surah === second)
        || (pair.first.surah === second && pair.second.surah === first));
    const targets = new Set(related.flatMap(pair => [pair.first, pair.second]));
    const eligible = buildScopedQuestions(verses, related, verse => targets.has(verse), true);
    const left = eligible.filter(question => question.correct.verse.surah === Math.min(first, second));
    const right = eligible.filter(question => question.correct.verse.surah === Math.max(first, second));
    const perSurah = Math.min(left.length, right.length);
    const rounds: LocateCompleteQuestion[] = [];
    // Each round offers the same number of questions from both surahs.
    for (let index = 0; index < perSurah; index += 5) {
        const end = Math.min(index + 5, perSurah);
        rounds.push(...left.slice(index, end), ...right.slice(index, end));
    }
    return rounds;
}

export function getCompletionQuestions(
    verses: Map<string, QuizVerse>, bank: QuizPair[], scope: { page: number } | { surah: number },
) {
    return buildScopedQuestions(verses, bank, verse => 'page' in scope ? verse.page === scope.page : verse.surah === scope.surah);
}
