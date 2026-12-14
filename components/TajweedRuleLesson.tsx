import { Square, Volume2 } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { SURAHS } from '../constants/surahData';
import { useTajweedFullVerseAudio } from '../hooks/useTajweedLessonAudio';
import { localizedLessonText, type LessonPassage, type TajweedLearningLanguage, type TajweedRuleLesson as RuleLesson } from '../i18n/tajweedLessonTypes';
import type { TajweedLearningText } from '../i18n/tajweedLearningText';
import { TajweedMappedExcerpt } from './TajweedLessonExcerpt';

export function lessonVerseReference(passage: Pick<LessonPassage, 'verse'>, text: TajweedLearningText) {
    const [surah, ayah] = passage.verse.split(':').map(Number);
    return text.quiz.reference(SURAHS[surah - 1].name, surah, ayah);
}

export default function TajweedRuleLesson({ lesson, language, text, onStartQuiz, witnessActions }: {
    lesson: RuleLesson;
    language: TajweedLearningLanguage;
    text: TajweedLearningText;
    onStartQuiz: () => void;
    witnessActions?: ReactNode;
}) {
    const labels = text.lesson;
    const [mode, setMode] = useState<'join' | 'stop'>('join');
    const { playback, listen } = useTajweedFullVerseAudio();

    return <div className="tajweed-lesson">
        {witnessActions}
        <section className="tajweed-lesson-rule" aria-labelledby="tajweed-rule-heading">
            <h3 className="tajweed-lesson-heading" id="tajweed-rule-heading">{labels.heading}</h3>
            <div className="tajweed-rule-pattern">
                <div>
                    <p className="tajweed-learning-caption">{labels.first}</p>
                    <p className="font-bold">{localizedLessonText(lesson.first, language)}</p>
                    {lesson.symbols && <bdi className="font-quran tajweed-rule-symbols" lang="ar" dir="rtl">{lesson.symbols}</bdi>}
                </div>
                <div>
                    <p className="tajweed-learning-caption">{labels.next}</p>
                    <p className="font-bold">{localizedLessonText(lesson.next, language)}</p>
                </div>
            </div>
            <p>{localizedLessonText(lesson.rule, language)}</p>
            <p className="tajweed-learning-secondary">{localizedLessonText(lesson.terms, language)}</p>
            <h4 className="font-bold">{labels.how}</h4>
            <p>{localizedLessonText(lesson.how, language)}</p>
        </section>

        <section className="tajweed-lesson-examples" aria-labelledby="tajweed-examples-heading">
            <h3 className="tajweed-lesson-heading" id="tajweed-examples-heading">{labels.examples}</h3>
            {lesson.examples.map(({ passage, title, why, listen: canListen }) => {
                const reference = lessonVerseReference(passage, text);
                const status = playback?.verse === passage.verse ? playback.status : 'idle';
                const playing = status === 'playing' || status === 'loading';
                const audioLabel = playing ? text.stopPlayback : labels.hear;
                return <article className="tajweed-example tajweed-worked-example" key={`${passage.verse}/${passage.words.join(',')}`}>
                    <h4 className="font-bold">{localizedLessonText(title, language)}</h4>
                    <p className="tajweed-learning-caption">{reference}</p>
                    <TajweedMappedExcerpt passage={passage} errorText={text.excerptError} colored />
                    <p>{localizedLessonText(why, language)}</p>
                    {canListen && <>
                        <button type="button" className="tajweed-learning-button tajweed-practice-action"
                            data-lesson-audio="verse" aria-pressed={playing} aria-label={`${audioLabel} · ${reference}`}
                            onClick={() => listen(passage.verse)}>
                            {playing ? <Square size={16} aria-hidden="true" /> : <Volume2 size={16} aria-hidden="true" />}
                            {audioLabel}
                        </button>
                        <div aria-live="polite">
                            {status === 'loading' && <p className="tajweed-learning-caption">{text.loading}</p>}
                            {status === 'error' && <p className="tajweed-learning-feedback" role="alert">{text.error}</p>}
                        </div>
                        <p className="tajweed-learning-caption">{text.recording}</p>
                    </>}
                </article>;
            })}
            <p className="tajweed-learning-caption">{labels.source}</p>
        </section>

        <section className="tajweed-lesson-examples" aria-labelledby="tajweed-comparison-title">
            <h3 className="tajweed-lesson-heading" id="tajweed-comparison-title">{labels.comparison}</h3>
            <div className="tajweed-lesson-buttons">
                <button type="button" className="tajweed-learning-button" data-selected={mode === 'join'}
                    aria-pressed={mode === 'join'} onClick={() => setMode('join')}>{labels.join}</button>
                <button type="button" className="tajweed-learning-button" data-selected={mode === 'stop'}
                    aria-pressed={mode === 'stop'} onClick={() => setMode('stop')}>{labels.stop}</button>
            </div>
            <p aria-live="polite">{localizedLessonText(lesson[mode], language)}</p>
        </section>

        <section className="tajweed-practice" aria-labelledby="tajweed-practice-title">
            <h3 className="tajweed-lesson-heading" id="tajweed-practice-title">{text.practice}</h3>
            <p>{labels.intro(lesson.questions.length)}</p>
            <button type="button" className="tajweed-learning-button tajweed-practice-action" data-start-quiz
                onClick={onStartQuiz}>{text.quiz.start}</button>
        </section>
    </div>;
}
