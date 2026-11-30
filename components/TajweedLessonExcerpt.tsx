import { Fragment, useEffect, useState, type CSSProperties } from 'react';
import type { LessonPassage } from '../i18n/tajweedLessonTypes';
import { juzOneTajweedDarkPalette, juzOneTajweedFontName, loadJuzOneTajweedFont } from '../services/juzOneTajweedFont';
import { loadReviewWordFont, loadWordReviewVerses } from '../services/wordReviewVerses';

type LessonWord = { text: string; glyph: string; className?: string };

export default function TajweedLessonExcerpt({ page, words, errorText, mode, practice, colored = false }: {
    page: number;
    words: readonly LessonWord[];
    errorText: string;
    mode?: 'join' | 'stop';
    practice?: boolean;
    colored?: boolean;
}) {
    const [status, setStatus] = useState<{ page: number; state: 'plain' | 'colored' | 'error' }>();
    useEffect(() => {
        let active = true;
        const plainFont = () => loadReviewWordFont(page).then(() => 'plain' as const);
        const load = colored
            ? loadJuzOneTajweedFont(page).then(() => 'colored' as const).catch(plainFont)
            : plainFont();
        load.then(state => {
            if (active) setStatus({ page, state });
        }).catch(() => {
            if (active) setStatus({ page, state: 'error' });
        });
        return () => { active = false; };
    }, [page, colored]);

    const font = status?.page === page ? status.state : 'loading';
    return <p className={`notranslate ${practice ? 'tajweed-practice-verse' : 'tajweed-phrase'}`}
        dir="rtl" translate="no" data-mode={mode}>
        <span className="sr-only" lang="ar">{words.map(word => word.text).join(' ')}</span>
        {(font === 'plain' || font === 'colored') && <span lang="ar" aria-hidden="true" data-lesson-script-page={page}
            className={font === 'colored' ? 'tajweed-excerpt-colored' : undefined}
            style={font === 'colored' ? {
                fontFamily: juzOneTajweedFontName(page),
                '--tajweed-excerpt-dark-palette': juzOneTajweedDarkPalette(page),
            } as CSSProperties : { fontFamily: `review-p${page}-v2` }}>
            {words.map((word, index) => <Fragment key={`${index}:${word.glyph}`}>
                {index > 0 && ' '}
                <span className={word.className}>{word.glyph}</span>
            </Fragment>)}
        </span>}
        {font === 'error' && <span className="tajweed-learning-caption" dir="auto">{errorText}</span>}
    </p>;
}

type PageWord = { verse_key: string; position: number | string; char_type: string; code_v2: string };
const pages = new Map<number, Promise<PageWord[]>>();

// These QCF slots combine two tokens that the bundled Unicode text spells separately.
const qcfVocatives: Partial<Record<LessonPassage['verse'], readonly [number, string]>> = {
    '2:21': [1, 'يَٰٓأَيُّهَا'],
    '2:33': [2, 'يَٰٓـَٔادَمُ'],
    '2:54': [5, 'يَٰقَوۡمِ'],
    '3:55': [4, 'يَٰعِيسَىٰٓ'],
    '66:6': [1, 'يَٰٓأَيُّهَا'],
};

function loadPageWords(page: number) {
    const cached = pages.get(page);
    if (cached) return cached;
    const pending = fetch(`/data/v2/pages/${page}.json`).then(async response => {
        if (!response.ok) throw Error('Lesson page unavailable');
        const { lines } = await response.json() as { lines: Record<string, PageWord[]> };
        return Object.values(lines).flat();
    }).catch(error => {
        pages.delete(page);
        throw error;
    });
    pages.set(page, pending);
    return pending;
}

export function TajweedMappedExcerpt({ passage, errorText, colored, practice }: {
    passage: LessonPassage;
    errorText: string;
    colored: boolean;
    practice?: boolean;
}) {
    const [result, setResult] = useState<{ passage: LessonPassage; words: LessonWord[] | null }>();
    useEffect(() => {
        let active = true;
        Promise.all([loadPageWords(passage.page), loadWordReviewVerses()]).then(([page, verses]) => {
            const verse = verses[passage.verse];
            if (!verse) throw Error('Lesson verse unavailable');
            // Standalone pause signs have no word position in the page data.
            const text = verse.text.split(/\s+/u).filter(word => /\p{Letter}/u.test(word));
            const vocative = qcfVocatives[passage.verse];
            if (vocative) text.splice(vocative[0] - 1, 2, vocative[1]);
            const end = page.find(word => word.verse_key === passage.verse && word.char_type === 'end');
            if (end && Number(end.position) !== text.length + 1) throw Error('Lesson verse word count mismatch');
            const glyphs = new Map(page.filter(word => word.verse_key === passage.verse && word.char_type === 'word')
                .map(word => [Number(word.position), word.code_v2]));
            const words = passage.words.map(position => {
                const glyph = glyphs.get(position);
                const label = text[position - 1];
                if (!glyph || !label) throw Error('Lesson word unavailable');
                return { text: label, glyph };
            });
            if (active) setResult({ passage, words });
        }).catch(() => {
            if (active) setResult({ passage, words: null });
        });
        return () => { active = false; };
    }, [passage]);
    if (result?.passage !== passage) return <div className="tajweed-phrase" aria-busy="true" />;
    if (!result.words) return <p className="tajweed-learning-caption" role="alert">{errorText}</p>;
    const words = result.words.map((word, index) => passage.focus.includes(passage.words[index])
        ? { ...word, className: colored ? 'tajweed-worked-focus' : 'tajweed-quiz-focus' } : word);
    return <TajweedLessonExcerpt page={passage.page} words={words} errorText={errorText}
        colored={colored} practice={practice} />;
}
