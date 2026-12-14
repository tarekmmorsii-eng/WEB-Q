import AyahPronunciation from './AyahTransliteration';
import { Fragment, createContext, useContext, useEffect, useState, type CSSProperties } from 'react';
import type { LessonPassage } from '../i18n/tajweedLessonTypes';
import { webTajweedPalette, webTajweedFamily, loadWebTajweedFont, getWebTajweedWordFont } from '../services/webTajweedFont';
import { loadReviewWordFont, loadWordReviewVerses, type ReviewVerse } from '../services/wordReviewVerses';
import { getQcfAlignedWords } from './ikhfaPageWitnesses';

export const TajweedPronunciationLanguage = createContext('ar');

type LessonWord = { text: string; glyph: string; className?: string; reference?: string };
type ExcerptPage = { page: number; words: readonly LessonWord[] };
type ExcerptFont = 'plain' | 'colored';

const plainFamily = (page: number) => `review-p${page}-v2`;

// Use the same reviewed stop-mark and word-slot variants as the reading page.
function overrideFamily(page: number, reference?: string) {
    if (!reference) return undefined;
    const family = getWebTajweedWordFont(page, reference, false, true)?.fontFamily;
    return family === `p${page}-v2` ? plainFamily(page) : family;
}

function needsPlainFont(page: number, words: readonly LessonWord[]) {
    return words.some(word => word.reference && getWebTajweedWordFont(page, word.reference, false, true));
}

function loadExcerptFont(page: number, colored: boolean, needsPlain: boolean): Promise<ExcerptFont> {
    const loadPlain = () => loadReviewWordFont(page).then(() => 'plain' as const);
    if (!colored) return loadPlain();
    return loadWebTajweedFont(page).then(async () => {
        if (needsPlain) await loadReviewWordFont(page);
        return 'colored' as const;
    }, loadPlain);
}

function renderExcerptPage({ page, words }: ExcerptPage, font: ExcerptFont) {
    const colored = font === 'colored';
    return <span lang="ar" aria-hidden="true" data-lesson-script-page={page}
        className={colored ? 'tajweed-excerpt-colored' : undefined}
        style={colored ? {
            fontFamily: webTajweedFamily(page),
            '--tajweed-excerpt-dark-palette': webTajweedPalette(page),
        } as CSSProperties : { fontFamily: plainFamily(page) }}>
        {words.map((word, index) => {
            const fontFamily = colored ? overrideFamily(page, word.reference) : undefined;
            const hasWaslaPalette = !!fontFamily && fontFamily === 'p60-tajweed-wasla-v2';
            return <Fragment key={`${index}:${word.glyph}`}>
                {index > 0 && ' '}
                <span className={hasWaslaPalette ? `tajweed-excerpt-colored ${word.className ?? ''}` : word.className}
                    style={hasWaslaPalette ? {
                        fontFamily,
                        '--tajweed-excerpt-dark-palette': webTajweedPalette(page),
                    } as CSSProperties : { fontFamily }}>
                    {word.glyph}
                </span>
            </Fragment>;
        })}
    </span>;
}

export default function TajweedLessonExcerpt({ page, words, nextPage, errorText, mode, practice, colored = false }: {
    page: number;
    words: readonly LessonWord[];
    nextPage?: ExcerptPage;
    errorText: string;
    mode?: 'join' | 'stop';
    practice?: boolean;
    colored?: boolean;
}) {
    const followingPage = nextPage?.page;
    const needsPlain = colored && needsPlainFont(page, words);
    const followingNeedsPlain = colored && !!nextPage && needsPlainFont(nextPage.page, nextPage.words);
    const fontRequest = `${page}:${followingPage}:${colored}:${needsPlain}:${followingNeedsPlain}`;
    const [status, setStatus] = useState<{ request: string; fonts: readonly [ExcerptFont, ExcerptFont?] | null }>();
    useEffect(() => {
        let active = true;
        Promise.all([
            loadExcerptFont(page, colored, needsPlain),
            followingPage === undefined ? undefined : loadExcerptFont(followingPage, colored, followingNeedsPlain),
        ]).then(fonts => {
            if (active) setStatus({ request: fontRequest, fonts });
        }).catch(() => {
            if (active) setStatus({ request: fontRequest, fonts: null });
        });
        return () => { active = false; };
    }, [page, followingPage, colored, needsPlain, followingNeedsPlain, fontRequest]);

    const fonts = status?.request === fontRequest ? status.fonts : undefined;
    const spokenWords = words.concat(nextPage?.words ?? []).map(word => word.text).filter(Boolean);
    return <p className={`notranslate ${practice ? 'tajweed-practice-verse' : 'tajweed-phrase'}`}
        dir="rtl" translate="no" data-mode={mode}>
        <span className="sr-only" lang="ar">{spokenWords.join(' ')}</span>
        {fonts?.[0] && renderExcerptPage({ page, words }, fonts[0])}
        {nextPage && fonts?.[1] && <>{' '}{renderExcerptPage(nextPage, fonts[1])}</>}
        {fonts === null && <span className="tajweed-learning-caption" dir="auto">{errorText}</span>}
    </p>;
}

type PageWord = { verse_key: string; position: number | string; char_type: string; code_v2: string };
type PageVerse = { words: Map<number, string>; marker?: PageWord };
const pages = new Map<number, Promise<Map<string, PageVerse>>>();

// These QCF slots combine two tokens that the bundled Unicode text spells separately.
const qcfVocatives: Partial<Record<LessonPassage['verse'], readonly [number, string]>> = {
    '2:21': [1, 'يَٰٓأَيُّهَا'],
    '2:33': [2, 'يَٰٓـَٔادَمُ'],
    '2:35': [2, 'يَٰٓـَٔادَمُ'],
    '2:40': [1, 'يَٰبَنِيٓ'],
    '2:47': [1, 'يَٰبَنِيٓ'],
    '2:54': [5, 'يَٰقَوۡمِ'],
    '2:55': [3, 'يَٰمُوسَىٰ'],
    '2:61': [3, 'يَٰمُوسَىٰ'],
    '2:104': [1, 'يَٰٓأَيُّهَا'],
    '2:122': [1, 'يَٰبَنِيٓ'],
    '2:132': [6, 'يَٰبَنِيَّ'],
    '3:55': [4, 'يَٰعِيسَىٰٓ'],
    '66:6': [1, 'يَٰٓأَيُّهَا'],
};

function loadPageWords(page: number) {
    const cached = pages.get(page);
    if (cached) return cached;
    const pending = fetch(`/data/v2/pages/${page}.json`).then(async response => {
        if (!response.ok) throw Error('Lesson page unavailable');
        const { lines } = await response.json() as { lines: Record<string, PageWord[]> };
        const verses = new Map<string, PageVerse>();
        for (const word of Object.values(lines).flat()) {
            if (word.char_type !== 'word' && word.char_type !== 'end') continue;
            let verse = verses.get(word.verse_key);
            if (!verse) {
                verse = { words: new Map() };
                verses.set(word.verse_key, verse);
            }
            if (word.char_type === 'end') verse.marker = word;
            else verse.words.set(Number(word.position), word.code_v2);
        }
        return verses;
    }).catch(error => {
        pages.delete(page);
        throw error;
    });
    pages.set(page, pending);
    return pending;
}

export type FollowingWords = Pick<LessonPassage, 'verse' | 'words'> & { page?: number };

async function resolveWords({ verse: key, page, words }: FollowingWords, verses: Record<string, ReviewVerse>) {
    const verse = verses[key];
    if (!verse || (page !== undefined && page !== verse.page)) throw Error('Lesson verse unavailable');
    const pageRecords = await loadPageWords(verse.page);
    // Standalone pause signs have no word position in QCF.
    const parts = verse.text.split(/\s+/u).filter(word => /\p{Letter}/u.test(word));
    const vocative = qcfVocatives[key];
    if (vocative) parts.splice(vocative[0] - 1, 2, vocative[1]);
    const text = vocative ? parts : getQcfAlignedWords(key, parts);
    const source = pageRecords.get(key);
    const marker = source?.marker;
    if (!source || !marker?.code_v2 || Number(marker.position) !== text.length + 1 || source.words.size !== text.length) {
        throw Error('Lesson verse word count mismatch');
    }
    return {
        page: verse.page,
        marker: marker.code_v2,
        isFullVerse: words.length === text.length && words.every((position, index) => position === index + 1),
        words: words.map(position => {
            const glyph = source.words.get(position);
            const label = text[position - 1];
            if (!glyph || !label) throw Error('Lesson word unavailable');
            return { text: label, glyph, reference: `${key}:${position}` };
        }),
    };
}

export function TajweedMappedExcerpt({ passage, following, errorText, colored, practice }: {
    passage: LessonPassage;
    following?: FollowingWords;
    errorText: string;
    colored: boolean;
    practice?: boolean;
}) {
    const language = useContext(TajweedPronunciationLanguage);
    const [result, setResult] = useState<{
        fullVerse?: boolean;
        passage: LessonPassage;
        following?: FollowingWords;
        excerpt: ExcerptPage | null;
        nextPage?: ExcerptPage;
    }>();
    useEffect(() => {
        let active = true;
        loadWordReviewVerses().then(async verses => {
            const [first, second] = await Promise.all([
                resolveWords(passage, verses),
                following && resolveWords(following, verses),
            ]);
            const words: LessonWord[] = first.words;
            let nextPage: ExcerptPage | undefined;
            if (second) {
                if (following?.verse !== passage.verse) words.push({ text: '', glyph: first.marker });
                if (second.page === first.page) words.push(...second.words);
                else nextPage = second;
            }
            if (active) setResult({ passage, following, excerpt: { page: first.page, words }, nextPage, fullVerse: first.isFullVerse && !second });
        }).catch(() => {
            if (active) setResult({ passage, following, excerpt: null });
        });
        return () => { active = false; };
    }, [passage, following]);
    if (result?.passage !== passage || result.following !== following) return <div className="tajweed-phrase" aria-busy="true" />;
    if (!result.excerpt) return <p className="tajweed-learning-caption" role="alert">{errorText}</p>;
    const words = result.excerpt.words.map((word, index) => passage.focus.includes(passage.words[index])
        ? { ...word, className: colored ? 'tajweed-worked-focus' : 'tajweed-quiz-focus' } : word);
    const [surah, ayah] = passage.verse.split(':').map(Number);
    return <>
        <TajweedLessonExcerpt page={result.excerpt.page} words={words} nextPage={result.nextPage} errorText={errorText}
            colored={colored} practice={practice} />
        {result.fullVerse && !practice && <AyahPronunciation language={language} surah={surah} ayah={ayah} />}
    </>;
}
