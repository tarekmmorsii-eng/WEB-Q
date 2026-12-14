import type { Mutashabiha } from '../types';
import type { QuizVerse } from './locateCompleteQuiz';

export type QuizMode = 'inside' | 'between' | 'mixed';
export type QuizScope = 'page' | 'surah' | 'juz' | 'hizb' | 'rub';

export interface QuizPreset {
    scope: QuizScope;
    mode: QuizMode;
}

export const practiceQuizPresets = [
    { scope: 'page', mode: 'mixed' },
    { scope: 'surah', mode: 'inside' },
    { scope: 'juz', mode: 'mixed' },
    { scope: 'hizb', mode: 'mixed' },
    { scope: 'rub', mode: 'mixed' },
] as const;

interface QuizSeed {
    first: string;
    second: string;
    phrases?: string[];
}

interface MatchSeed {
    anchor: string;
    options: { ref: string; phrase: string }[];
}

interface SurahSeed {
    ref: string;
    phrase: string;
    distractors: number[];
}

interface MemoryAid {
    refs: string[];
}

export interface QuizConfig {
    pairs: QuizSeed[];
    matches: MatchSeed[];
    surahPrompts: SurahSeed[];
    memoryAids: MemoryAid[];
}

export interface QuizPair {
    id: string;
    first: QuizVerse;
    second: QuizVerse;
    phrases?: string[];
}

interface QuizOption {
    verse: QuizVerse;
    text: string;
    at: number;
}

interface QuizMatch {
    id: string;
    anchor: string;
    options: QuizOption[];
}

interface QuizSurahSelection {
    id: string;
    anchor: string;
    occurrences: QuizOption[];
    correctSurahs: number[];
    offeredSurahs: number[];
    pairIds: string[];
}

export type QuizItem = QuizPair | QuizMatch | QuizSurahSelection;

interface QuizClue {
    verse: QuizVerse;
    offset: number;
}

export interface QuizQuestion {
    before: string;
    after: string;
    choices: [QuizOption, QuizOption];
    clues: QuizClue[];
    anchors?: [QuizVerse, QuizVerse];
}

const verseKey = (surah: number, ayah: number) => [surah, ayah].join(':');
const ref = (verse: QuizVerse) => verseKey(verse.surah, verse.ayah);
const pairKey = (first: string, second: string) => first < second ? [first, second].join('|') : [second, first].join('|');
const normalize = (word: string) => word.normalize('NFKC')
    .replace(/[\u0640\u064b-\u065f\u0670\u06d6-\u06ed]/g, '')
    .replace(/ٱ/g, 'ا')
    .replace(/[^\u0621-\u064a]/g, '');
const normalizedPhrase = (phrase: string) => phrase.split(/\s+/).map(normalize).filter(Boolean);

export function buildQuizBank(data: Mutashabiha[], verses: Map<string, QuizVerse>, seeds: QuizSeed[]) {
    const all = new Map<string, QuizPair>();
    for (const { sourceAyah, similarAyahs } of data) {
        const source = verseKey(sourceAyah.surahNumber, sourceAyah.ayahNumber);
        const first = verses.get(source);
        if (!first) continue;
        for (const { surahNumber, ayahNumber } of similarAyahs) {
            const target = verseKey(surahNumber, ayahNumber);
            const id = pairKey(source, target);
            if (source === target || all.has(id)) continue;
            const second = verses.get(target);
            if (second) all.set(id, { id, first, second });
        }
    }
    for (const seed of seeds) {
        const id = pairKey(seed.first, seed.second);
        const first = verses.get(seed.first);
        const second = verses.get(seed.second);
        if (first && second && first !== second) all.set(id, { id, first, second, phrases: seed.phrases });
    }
    return [...all.values()];
}

function reversePair(pair: QuizPair): QuizPair {
    return { ...pair, first: pair.second, second: pair.first, phrases: pair.phrases && [pair.phrases[1], pair.phrases[0]] };
}

export function selectQuizPairs(pairs: QuizPair[], mode: QuizMode, inScope: (verse: QuizVerse) => boolean, otherSurah?: number) {
    const inside: QuizPair[] = [];
    const between: QuizPair[] = [];
    for (const pair of pairs) {
        const sameSurah = pair.first.surah === pair.second.surah;
        if ((mode === 'inside' && !sameSurah) || (mode === 'between' && sameSurah)) continue;
        const canAsk = (first: QuizVerse, second: QuizVerse) => inScope(first) && (!otherSurah || second.surah === otherSurah);
        if (canAsk(pair.first, pair.second)) (sameSurah ? inside : between).push(pair);
        else if (canAsk(pair.second, pair.first)) (sameSurah ? inside : between).push(reversePair(pair));
    }
    if (mode !== 'mixed') return mode === 'inside' ? inside : between;
    const mixed: QuizPair[] = [];
    for (let i = 0; i < Math.max(inside.length, between.length); i++) {
        if (inside[i]) mixed.push(inside[i]);
        if (between[i]) mixed.push(between[i]);
    }
    return mixed;
}

type Span = { start: number; end: number };
type Difference = [Span, Span];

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

const exactWord = (word: string) => word.normalize('NFC').replace(/[\u0640\u06d6-\u06ed]/g, '').replace(/ٱ/g, 'ا');

export function buildSurahQuizQuestions(bank: QuizPair[], verses: Map<string, QuizVerse>, seeds: SurahSeed[]) {
    const crossSurah = new Map<string, QuizPair[]>();
    const indexedWords = new Map<string, QuizVerse[]>();
    const exactWords = new Map<QuizVerse, string[]>();
    for (const verse of verses.values()) {
        exactWords.set(verse, verse.words.map(exactWord));
        for (const word of new Set(verse.normalized)) {
            const indexed = indexedWords.get(word);
            if (indexed) indexed.push(verse);
            else indexedWords.set(word, [verse]);
        }
    }
    const candidates = new Map<string, { anchor: QuizOption; exact: string[]; firstWord: string; distractors: number[] }>();
    const addCandidate = (verse: QuizVerse, span: Span, distractors: number[] = []) => {
        if (span.end - span.start < 2) return;
        const exact = exactWords.get(verse)!.slice(span.start, span.end);
        const key = exact.join(' ');
        if (!candidates.has(key)) candidates.set(key, { anchor: option(verse, span), exact, firstWord: verse.normalized[span.start], distractors });
    };
    for (const seed of seeds) {
        const verse = verses.get(seed.ref);
        const span = verse && locatePhrase(verse, seed.phrase);
        if (verse && span) addCandidate(verse, span, seed.distractors);
    }
    for (const pair of bank) {
        const { first, second } = pair;
        if (first.surah === second.surah) continue;
        for (const verse of [first, second]) {
            const key = ref(verse);
            const entries = crossSurah.get(key);
            if (entries) entries.push(pair);
            else crossSurah.set(key, [pair]);
        }
        if (first.line === second.line) addCandidate(first, { start: 0, end: first.words.length });
        else if (first.normalized.length >= 6 && first.normalized.slice(0, 6).every((word, index) => word === second.normalized[index])) {
            addCandidate(first, { start: 0, end: 6 });
        }
    }

    const questions: QuizSurahSelection[] = [];
    const seenOccurrences = new Set<string>();
    for (const [key, { anchor, exact, firstWord, distractors }] of candidates) {
        const occurrences: QuizOption[] = [];
        const nearMatches = new Set<number>();
        const prefix = exact.slice(0, -1);
        for (const verse of indexedWords.get(firstWord) ?? []) {
            const words = exactWords.get(verse)!;
            for (let start = 0; start <= words.length - exact.length; start++) {
                if (verse.normalized[start] !== firstWord) continue;
                if (!prefix.every((word, index) => words[start + index] === word)) continue;
                if (words[start + prefix.length] === exact[prefix.length]) {
                    occurrences.push(option(verse, { start, end: start + exact.length }));
                    break;
                }
                if (exact.length >= 3) nearMatches.add(verse.surah);
            }
        }
        const correctSurahs = [...new Set(occurrences.map(({ verse }) => verse.surah))];
        if (correctSurahs.length < 2 || correctSurahs.length > 4 || occurrences.length > 12) continue;
        const occurrenceRefs = new Set(occurrences.map(({ verse }) => ref(verse)));
        const occurrenceKey = [...occurrenceRefs].join('|');
        if (seenOccurrences.has(occurrenceKey)) continue;
        const pairIds = new Set<string>();
        const linkedSurahs = new Set<number>();
        const otherSurahs = new Set<number>();
        for (const { verse } of occurrences) {
            for (const pair of crossSurah.get(ref(verse)) ?? []) {
                const other = pair.first === verse ? pair.second : pair.first;
                if (occurrenceRefs.has(ref(other))) {
                    pairIds.add(pair.id);
                    linkedSurahs.add(verse.surah);
                } else {
                    otherSurahs.add(other.surah);
                }
            }
        }
        if (linkedSurahs.size !== correctSurahs.length) continue;
        const wrong = [...new Set([...distractors, ...nearMatches, ...otherSurahs])]
            .filter(surah => surah >= 1 && surah <= 114 && !correctSurahs.includes(surah))
            .slice(0, Math.min(2, 5 - correctSurahs.length));
        if (!wrong.length) continue;
        seenOccurrences.add(occurrenceKey);
        questions.push({
            id: 'surahs:' + key, anchor: anchor.text, occurrences, correctSurahs,
            offeredSurahs: [...correctSurahs, ...wrong], pairIds: [...pairIds],
        });
    }
    return questions;
}

export function buildQuizItems(pairs: QuizPair[], verses: Map<string, QuizVerse>, seeds: MatchSeed[], surahQuestions: QuizSurahSelection[] = []): QuizItem[] {
    const pairsById = new Map(pairs.map(pair => [pair.id, pair]));
    const replacements = new Map<string, QuizMatch>();
    const used = new Set<string>();
    const addMatch = (anchor: string, options: QuizOption[]) => {
        if (new Set(options.map(option => option.verse.surah)).size !== options.length
            || new Set(options.map(option => normalizedPhrase(option.text).join(' '))).size !== options.length) return;
        const keys: string[] = [];
        const covered = new Set<string>();
        for (let i = 0; i < options.length; i++) {
            for (const other of options.slice(i + 1)) {
                const first = ref(options[i].verse);
                const second = ref(other.verse);
                const id = pairKey(first, second);
                if (pairsById.has(id) && !used.has(id)) {
                    keys.push(id);
                    covered.add(first);
                    covered.add(second);
                }
            }
        }
        if (keys.length < options.length - 1 || covered.size !== options.length) return;
        keys.forEach(key => used.add(key));
        replacements.set(keys[0], { id: 'match:' + keys[0], anchor, options });
    };

    for (const seed of seeds) {
        const options = seed.options.flatMap(({ ref: key, phrase }) => {
            const verse = verses.get(key);
            const span = verse && locatePhrase(verse, phrase);
            return verse && span && locatePhrase(verse, seed.anchor) ? [option(verse, span)] : [];
        });
        if (options.length === seed.options.length && options.length >= 3) addMatch(seed.anchor, options);
    }

    // Build more matching questions when three linked surahs share the exact opening
    // but continue with distinct wording. Weak similarities stay as pair questions.
    const openingLength = 4;
    const neighbors = new Map<QuizVerse, Set<QuizVerse>>();
    const connect = (first: QuizVerse, second: QuizVerse) => {
        let entries = neighbors.get(first);
        if (!entries) neighbors.set(first, entries = new Set());
        entries.add(second);
    };
    for (const pair of pairs) {
        const { first, second } = pair;
        if (first.surah === second.surah || used.has(pair.id)
            || !first.normalized[openingLength] || !second.normalized[openingLength]
            || first.normalized[openingLength] === second.normalized[openingLength]
            || first.normalized.slice(0, openingLength).some((word, i) => word !== second.normalized[i])) continue;
        connect(first, second);
        connect(second, first);
    }
    for (const [first, entries] of neighbors) {
        const options = [first];
        for (const other of entries) {
            if (used.has(pairKey(ref(first), ref(other)))
                || options.some(verse => verse.surah === other.surah || verse.normalized[openingLength] === other.normalized[openingLength])) continue;
            options.push(other);
            if (options.length === 3) break;
        }
        if (options.length === 3) {
            addMatch(first.words.slice(0, openingLength).join(' '),
                options.map(verse => option(verse, { start: openingLength, end: Math.min(openingLength + 3, verse.words.length) })));
        }
    }

    const items = pairs.flatMap<QuizItem>(pair => replacements.get(pair.id) ?? (used.has(pair.id) ? [] : [pair]));
    for (const question of surahQuestions) {
        const covered = new Set<number>();
        for (const id of question.pairIds) {
            const pair = pairsById.get(id);
            if (pair) {
                covered.add(pair.first.surah);
                covered.add(pair.second.surah);
            }
        }
        if (covered.size === question.correctSurahs.length) items.push(question);
    }
    return items;
}

export function getQuizMemoryAid(
    config: QuizConfig, choices: QuizOption[], verses: Map<string, QuizVerse>,
    notes: Readonly<Record<string, string>>, anchors?: QuizVerse[],
) {
    const keys = new Set((anchors ?? choices.map(choice => choice.verse)).map(ref));
    const reviewed = config.memoryAids.find(aid => aid.refs.length === keys.size && aid.refs.every(key => keys.has(key)));
    const note = reviewed && notes[reviewed.refs.slice().sort().join('|')];
    if (note) return { note, cues: [] };
    const cues = choices.flatMap((choice, index) => {
        const { verse, at, text } = choice;
        const start = verse.wordOffsets.indexOf(at);
        const end = start + normalizedPhrase(text).length;
        const previous = verses.get(verseKey(verse.surah, verse.ayah - 1));
        const next = verses.get(verseKey(verse.surah, verse.ayah + 1));
        const otherLines = choices.filter((_, i) => i !== index).flatMap(({ verse: other }) => [
            other.line,
            verses.get(verseKey(other.surah, other.ayah - 1))?.line,
            verses.get(verseKey(other.surah, other.ayah + 1))?.line,
        ]);
        const snippets = [
            { words: verse.words.slice(end, end + 6), after: true, adjacent: false },
            { words: verse.words.slice(Math.max(0, start - 6), start), after: false, adjacent: false },
            { words: next?.words.slice(0, 6) ?? [], after: true, adjacent: true },
            { words: previous?.words.slice(-6) ?? [], after: false, adjacent: true },
        ];
        const found = snippets.find(({ words }) => words.length >= 2 && !otherLines.some(line =>
            (' ' + line + ' ').includes(' ' + words.map(normalize).join(' ') + ' ')));
        return found ? [{ choice, text: found.words.join(' '), after: found.after, adjacent: found.adjacent }] : [];
    });
    return { cues };
}

function difference(first: QuizVerse, second: QuizVerse): Difference {
    const a = first.normalized;
    const b = second.normalized;
    let start = 0;
    while (start < Math.min(a.length, b.length) && a[start] === b[start]) start++;
    let endA = a.length;
    let endB = b.length;
    while (endA > start && endB > start && a[endA - 1] === b[endB - 1]) {
        endA--;
        endB--;
    }
    if (start === endA || start === endB) {
        if (start > 0) start--;
        else {
            endA++;
            endB++;
        }
    }
    if (!start && endA === a.length && endB === b.length) {
        // Keep the strongest shared words visible when the difference isn't bounded
        // by a common opening or ending.
        let best = 0;
        let shared: Difference | undefined;
        for (let i = 0; i < a.length; i++) {
            for (let j = 0; j < b.length; j++) {
                let length = 0;
                while (a[i + length] && a[i + length] === b[j + length]) length++;
                if (length <= best) continue;
                if (i && j) shared = [{ start: 0, end: i }, { start: 0, end: j }];
                else if (i + length < a.length && j + length < b.length) {
                    shared = [{ start: i + length, end: a.length }, { start: j + length, end: b.length }];
                } else continue;
                best = length;
            }
        }
        if (shared) return shared;
        if (a.length > 1 && a[0] !== b[0]) return [{ start: 0, end: 1 }, { start: 0, end: 1 }];
    }
    return [{ start, end: endA }, { start, end: endB }];
}

function adjacentDifference(first: QuizVerse, second: QuizVerse, verses: Map<string, QuizVerse>, excluded?: QuizVerse): [QuizClue, QuizVerse] | undefined {
    for (let distance = 1; distance <= 286; distance++) {
        for (const offset of [-distance, distance]) {
            const a = verses.get(verseKey(first.surah, first.ayah + offset));
            const b = verses.get(verseKey(second.surah, second.ayah + offset));
            if (a && b && a !== excluded && a.line !== b.line) return [{ verse: a, offset }, b];
        }
    }
}

export function buildQuizQuestion(pair: QuizPair, verses: Map<string, QuizVerse>): QuizQuestion {
    const { first, second } = pair;
    const adjacent = first.line === second.line ? adjacentDifference(first, second, verses) : undefined;
    const a = adjacent?.[0].verse ?? first;
    const b = adjacent?.[1] ?? second;
    const reviewed = pair.phrases && !adjacent
        ? [locatePhrase(a, pair.phrases[0]), locatePhrase(b, pair.phrases[1])] as const : undefined;
    const [spanA, spanB] = reviewed?.[0] && reviewed[1] ? reviewed : difference(a, b);
    const restored = [...a.normalized.slice(0, spanA.start), ...b.normalized.slice(spanB.start, spanB.end), ...a.normalized.slice(spanA.end)].join(' ');
    const needsClue = (a.surah === b.surah && restored === b.line) || (!spanA.start && spanA.end === a.words.length);
    const clues: QuizClue[] = [];
    if (adjacent) clues.push({ verse: first, offset: -adjacent[0].offset });
    if (needsClue || (adjacent && first.surah === second.surah)) {
        const extra = adjacentDifference(first, second, verses, adjacent?.[0].verse)?.[0];
        if (extra) clues.push({ ...extra, offset: extra.offset - (adjacent?.[0].offset ?? 0) });
    }
    return {
        before: a.words.slice(0, spanA.start).join(' '),
        after: a.words.slice(spanA.end).join(' '),
        choices: [option(a, spanA), option(b, spanB)],
        clues,
        anchors: adjacent ? [first, second] : undefined,
    };
}
