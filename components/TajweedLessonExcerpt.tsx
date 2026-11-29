import { Fragment, useEffect, useState } from 'react';
import { loadReviewWordFont } from '../services/wordReviewVerses';

type LessonWord = { text: string; glyph: string; className?: string };

export default function TajweedLessonExcerpt({ page, words, errorText, mode, practice }: {
    page: number;
    words: readonly LessonWord[];
    errorText: string;
    mode?: 'join' | 'stop';
    practice?: boolean;
}) {
    const [status, setStatus] = useState<{ page: number; state: 'ready' | 'error' }>();
    useEffect(() => {
        let active = true;
        loadReviewWordFont(page).then(() => {
            if (active) setStatus({ page, state: 'ready' });
        }).catch(() => {
            if (active) setStatus({ page, state: 'error' });
        });
        return () => { active = false; };
    }, [page]);

    const font = status?.page === page ? status.state : 'loading';
    return <p className={`notranslate ${practice ? 'tajweed-practice-verse' : 'tajweed-phrase'}`}
        dir="rtl" translate="no" data-mode={mode}>
        <span className="sr-only" lang="ar">{words.map(word => word.text).join(' ')}</span>
        {font === 'ready' && <span lang="ar" aria-hidden="true" data-lesson-script-page={page}
            style={{ fontFamily: `review-p${page}-v2` }}>
            {words.map((word, index) => <Fragment key={`${index}:${word.glyph}`}>
                {index > 0 && ' '}
                <span className={word.className}>{word.glyph}</span>
            </Fragment>)}
        </span>}
        {font === 'error' && <span className="tajweed-learning-caption" dir="auto">{errorText}</span>}
    </p>;
}
