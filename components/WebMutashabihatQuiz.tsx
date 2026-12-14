import { useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, Sparkles, X } from 'lucide-react';
import type { Language, Translations } from '../i18n/translations';
import type { Mutashabiha } from '../types';
import { formatNumber } from '../utils/quranUtils';
import {
    buildQuizBank, getCompletionQuestions, getLocatePairQuestions, getQuizVerses, shuffleQuiz,
    type LocateCompleteQuestion,
} from '../services/locateCompleteQuiz';
import { getLocateReviewRound, recordLocateAnswer, type LocateReviewStatus, type LocateRoundEntry } from '../services/locateCompleteReview';
import { practiceQuizPresets, type QuizPreset } from '../services/mutashabihatPractice';
import practiceConfig from '../src/assets/mutashabihat-practice-seeds.json';
import practiceText from '../i18n/mutashabihatPracticeText.json';
import { handleWebQuizKeys } from './webQuizKeyboard';

import WebMutashabihatPractice from './WebMutashabihatPractice';

interface Props {
    page: number;
    data: Mutashabiha[];
    t: Translations;
    language: string;
    onClose: () => void;
    onNavigate: (page: number, surah: number, ayah: number) => void;
}

type Stage = 'setup' | 'locate' | 'complete' | 'feedback' | 'results';
type Answer = { locate: boolean; complete: boolean; reviewStatus?: LocateReviewStatus };

const primary = 'min-h-11 w-full rounded-xl bg-emerald-900 px-4 py-2 font-bold text-white disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2';
const option = 'min-h-11 rounded-xl border border-[var(--border-primary)] px-3 py-2 text-start aria-pressed:border-[var(--accent-color)] aria-pressed:bg-[var(--bg-secondary)] aria-pressed:ring-1 aria-pressed:ring-[var(--accent-color)]';
const selectStyle = 'min-h-11 min-w-0 w-full rounded-lg border border-[var(--border-primary)] bg-[var(--bg-card)] px-2';

export default function WebMutashabihatQuiz(props: Props) {
    const { page, data, t, language, onClose, onNavigate } = props;
    const text = t.webMutashabihatQuiz;
    const localized = practiceText[language as Language] ?? practiceText.en;
    const { menu, locate, round } = localized;
    const [mode, setMode] = useState<'pair' | 'completion' | 'review'>('pair');
    const [practice, setPractice] = useState<QuizPreset>();
    const [scope, setScope] = useState<'page' | 'surah'>('page');
    const [first, setFirst] = useState(2);
    const [second, setSecond] = useState(7);
    const [chosenSurah, setChosenSurah] = useState<number>();
    const [verses, setVerses] = useState<Awaited<ReturnType<typeof getQuizVerses>>>();
    const [loadError, setLoadError] = useState(false);
    const [attempt, setAttempt] = useState(0);
    const [stage, setStage] = useState<Stage>('setup');
    const [session, setSession] = useState<LocateRoundEntry[]>([]);
    const [position, setPosition] = useState(0);
    const [selectedSurah, setSelectedSurah] = useState<number>();
    const [selectedCompletion, setSelectedCompletion] = useState<number>();
    const [answers, setAnswers] = useState<Answer[]>([]);
    const [reviewQuestions, setReviewQuestions] = useState<LocateRoundEntry[]>();
    const [reviewError, setReviewError] = useState(false);
    const [saving, setSaving] = useState(false);
    const content = useRef<HTMLDivElement>(null);
    const heading = useRef<HTMLHeadingElement>(null);
    const stepHeading = useRef<HTMLHeadingElement>(null);
    const reviewing = mode === 'review';
    const paired = mode !== 'completion';
    const entry = session[position];
    const question = entry?.question;
    const answer = answers[position];
    const number = (value: number) => formatNumber(value, language);
    const name = (surah: number) => t.surahNames[surah - 1];

    useEffect(() => {
        let active = true;
        void getQuizVerses().then(value => { if (active) setVerses(value); })
            .catch(() => { if (active) setLoadError(true); });
        return () => { active = false; };
    }, [attempt]);

    useEffect(() => {
        content.current?.scrollTo(0, 0);
        (stage === 'setup' ? heading.current : stepHeading.current)?.focus({ preventScroll: true });
    }, [stage, position, practice]);

    useEffect(() => {
        if (!reviewing || !verses || stage !== 'setup') return;
        let active = true;
        setReviewQuestions(undefined);
        setReviewError(false);
        void getLocateReviewRound(verses)
            .then(entries => { if (active) setReviewQuestions(entries); })
            .catch(() => { if (active) setReviewError(true); });
        return () => { active = false; };
    }, [reviewing, stage, verses, attempt]);

    const bank = useMemo(() => verses && buildQuizBank(data, verses), [data, verses]);
    const pageSurahs = useMemo(() => verses
        ? [...new Set([...verses.values()].filter(verse => verse.page === page).map(verse => verse.surah))]
        : [], [verses, page]);
    const currentSurah = chosenSurah ?? pageSurahs[0];
    const [firstGroup, secondGroup] = useMemo(() => verses && bank && mode === 'pair'
        ? getLocatePairQuestions(verses, bank, first, second) : [[], []], [verses, bank, mode, first, second]);
    const completionGroup = useMemo(() => {
        if (!verses || !bank || paired) return [];
        if (scope === 'page') return getCompletionQuestions(verses, bank, { page });
        return currentSurah === undefined ? [] : getCompletionQuestions(verses, bank, { surah: currentSurah });
    }, [verses, bank, paired, scope, currentSurah, page]);
    const perSurah = Math.min(firstGroup.length, secondGroup.length, 5);
    const questionCount = reviewing ? reviewQuestions?.length ?? 0 : paired ? perSurah * 2 : Math.min(completionGroup.length, 10);
    const surahOptions = useMemo(() => shuffleQuiz(reviewing && question
        ? question.choices.map(choice => choice.verse.surah) : [first, second]), [question, reviewing, first, second]);
    const continuationOptions = useMemo(() => question ? shuffleQuiz(question.choices.map((_, index) => index)) : [], [question]);

    const moveTo = (index: number) => {
        setPosition(index);
        setSelectedSurah(undefined);
        setSelectedCompletion(undefined);
        setStage(paired ? 'locate' : 'complete');
    };

    const start = () => {
        if (!questionCount) return;
        const questions = paired
            ? shuffleQuiz([...shuffleQuiz(firstGroup).slice(0, perSurah), ...shuffleQuiz(secondGroup).slice(0, perSurah)])
            : shuffleQuiz(completionGroup).slice(0, questionCount);
        setSession(reviewing ? reviewQuestions ?? [] : questions.map(question => ({ question })));
        setAnswers([]);
        moveTo(0);
    };

    const submit = async () => {
        if (saving || !question || selectedCompletion === undefined || (paired && selectedSurah === undefined)) return;
        const surah = !paired || selectedSurah === question.correct.verse.surah;
        const completion = selectedCompletion === 0;
        setSaving(true);
        const reviewStatus = paired ? await recordLocateAnswer(question, { surah, completion }) : undefined;
        setAnswers(previous => [...previous, { locate: surah, complete: completion, reviewStatus }]);
        setSaving(false);
        setStage('feedback');
    };

    const finishQuestion = () => {
        if (position + 1 === session.length) setStage('results');
        else moveTo(position + 1);
    };

    const changeSelection = () => setStage('setup');
    const retry = () => {
        setLoadError(false);
        setAttempt(value => value + 1);
    };
    const score = answers.filter(result => result.locate && result.complete).length;

    if (practice) return (
        <WebMutashabihatPractice {...props} preset={practice} title={menu[practice.scope]}
            config={practiceConfig} labels={localized} onBack={() => setPractice(undefined)} />
    );

    return (
        <div className="app-modal fixed inset-0 z-[1250] flex" dir={t.dir} lang={language}>
            <section data-web-mutashabihat-quiz role="dialog" aria-modal="true" aria-labelledby="web-quiz-title"
                className="flex w-full max-w-[40rem] flex-col overflow-hidden bg-[var(--bg-card)] shadow-2xl"
                onKeyDown={event => handleWebQuizKeys(event, onClose)}>
                <header className="modal-standard-header shrink-0">
                    <BookOpen className="shrink-0 text-[var(--accent-color)]" size={24} aria-hidden="true" />
                    <h2 id="web-quiz-title" ref={heading} tabIndex={-1} className="min-w-0 flex-1 text-xl font-bold">
                        {reviewing ? menu.review : paired ? text.locateTitle : text.completeTitle}
                    </h2>
                    <button type="button" className="modal-standard-close" aria-label={t.close} onClick={onClose}>
                        <X size={24} aria-hidden="true" />
                    </button>
                </header>
                <div ref={content} className="min-h-0 space-y-4 overflow-y-auto overscroll-contain px-4 pb-5 pt-4 sm:px-6">
                    <p className="flex items-center gap-2 text-xs leading-relaxed text-[var(--text-secondary)]">
                        <Sparkles size={16} aria-hidden="true" className="shrink-0" />{text.aiNotice}
                    </p>
                    {stage === 'setup' ? (
                        <>
                            <div className="grid gap-1 rounded-xl bg-[var(--bg-secondary)] p-1 sm:grid-cols-3">
                                <button type="button" data-web-quiz-mode="pair" className={option} aria-pressed={mode === 'pair'}
                                    onClick={() => setMode('pair')}>{text.locateTitle}</button>
                                <button type="button" data-web-quiz-mode="completion" className={option} aria-pressed={!paired}
                                    onClick={() => setMode('completion')}>{text.completeTitle}</button>
                                <button type="button" data-web-quiz-mode="review" className={option} aria-pressed={reviewing}
                                    onClick={() => setMode('review')}>{menu.review}</button>
                            </div>
                            {mode === 'pair' ? (
                                <div className="grid grid-cols-2 gap-3">
                                    <label className="grid min-w-0 gap-1.5 text-sm font-semibold">
                                        {text.firstSurah}
                                        <select data-web-quiz-first className={selectStyle} value={first}
                                            onChange={event => setFirst(Number(event.target.value))}>
                                            {t.surahNames.map((label, index) => <option key={index} value={index + 1} disabled={index + 1 === second}>{label}</option>)}
                                        </select>
                                    </label>
                                    <label className="grid min-w-0 gap-1.5 text-sm font-semibold">
                                        {text.otherSurah}
                                        <select data-web-quiz-second className={selectStyle} value={second}
                                            onChange={event => setSecond(Number(event.target.value))}>
                                            {t.surahNames.map((label, index) => <option key={index} value={index + 1} disabled={index + 1 === first}>{label}</option>)}
                                        </select>
                                    </label>
                                </div>
                            ) : mode === 'completion' && (
                                <>
                                    <div className="grid grid-cols-2 gap-2">
                                        <button type="button" data-web-quiz-scope="page" className={option} aria-pressed={scope === 'page'}
                                            onClick={() => setScope('page')}>{text.page} · {number(page)}</button>
                                        <button type="button" data-web-quiz-scope="surah" className={option} aria-pressed={scope === 'surah'}
                                            onClick={() => setScope('surah')}>{text.surah}{currentSurah && ' · ' + name(currentSurah)}</button>
                                    </div>
                                    {scope === 'surah' && pageSurahs.length > 1 && (
                                        <label className="grid gap-1.5 text-sm font-semibold">
                                            {text.chooseSurah}
                                            <select className={selectStyle} value={currentSurah}
                                                onChange={event => setChosenSurah(Number(event.target.value))}>
                                                {pageSurahs.map(surah => <option key={surah} value={surah}>{name(surah)}</option>)}
                                            </select>
                                        </label>
                                    )}
                                </>
                            )}
                            <p role="status" data-web-quiz-count={verses ? questionCount : undefined}
                                className="rounded-xl bg-[var(--bg-secondary)] px-3 py-2.5 text-sm leading-relaxed">
                                {loadError ? t.dataError : reviewError ? locate.reviewError
                                    : !verses || (reviewing && !reviewQuestions) ? t.loadingTexts
                                    : questionCount ? text.available + ' · ' + number(questionCount)
                                    : reviewing ? locate.noMistakes : text.empty}
                            </p>
                            {loadError || reviewError
                                ? <button type="button" className={primary} onClick={retry}>{t.retry}</button>
                                : <button type="button" data-web-quiz-start className={primary} disabled={!questionCount} onClick={start}>{text.start}</button>}
                            <details className="rounded-xl border border-[var(--border-primary)] p-3">
                                <summary className="cursor-pointer font-semibold">{round.choose}</summary>
                                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                                    {practiceQuizPresets.map(preset => (
                                        <button type="button" key={preset.scope} data-web-practice-scope={preset.scope}
                                            className={option} onClick={() => setPractice(preset)}>{menu[preset.scope]}</button>
                                    ))}
                                </div>
                            </details>
                        </>
                    ) : stage === 'results' ? (
                        <>
                            <h3 ref={stepHeading} tabIndex={-1} className="text-lg font-bold">{text.results}</h3>
                            <p data-web-quiz-score={score}
                                className="rounded-xl bg-[var(--bg-secondary)] p-4 text-lg font-bold">
                                {text.fullResult} · <bdi>{number(score)} / {number(session.length)}</bdi>
                            </p>
                            {reviewing && <p>{locate.reviewScore} · {number(answers.filter(result => result.reviewStatus === 'reviewed').length)}</p>}
                            <button type="button" className={primary} onClick={changeSelection}>{text.restart}</button>
                        </>
                    ) : question && (
                        <>
                            <p role="status" className="text-sm text-[var(--text-secondary)]">
                                {text.question} <bdi>{number(position + 1)} / {number(session.length)}</bdi>
                            </p>
                            {entry.mistake && <p className="text-sm">{locate.previousMistake} · {locate.mistakes[entry.mistake]}</p>}
                            <div className="space-y-2 rounded-xl bg-[var(--bg-secondary)] p-4">
                                <h3 ref={stepHeading} data-web-quiz-step={stage} tabIndex={-1} className="font-bold">
                                    {stage === 'locate' ? text.pickSurah : stage === 'complete' ? text.pickCompletion : text.correction}
                                </h3>
                                <p data-web-quiz-prompt lang="ar" dir="rtl" className="font-quran text-xl leading-loose">
                                    {stage === 'feedback' ? question.correct.verse.text : question.prompt + ' …'}
                                </p>
                            </div>
                            {stage === 'locate' ? (
                                <>
                                    <div role="group" aria-label={text.locate} className="grid gap-2">
                                        {surahOptions.map(surah => <button type="button" key={surah} data-web-quiz-sura-option={surah} className={option}
                                            aria-pressed={selectedSurah === surah} onClick={() => setSelectedSurah(surah)}>{name(surah)}</button>)}
                                    </div>
                                    <button type="button" data-web-quiz-continue className={primary} disabled={selectedSurah === undefined} onClick={() => setStage('complete')}>{text.continue}</button>
                                </>
                            ) : stage === 'complete' ? (
                                <>
                                    <div role="group" aria-label={text.completeTitle} className="grid gap-2">
                                        {continuationOptions.map(index => <button type="button" key={index} data-web-quiz-completion-option={index} lang="ar" dir="rtl"
                                            className={option + ' font-quran text-xl leading-loose'}
                                            disabled={saving} aria-pressed={selectedCompletion === index} onClick={() => setSelectedCompletion(index)}>
                                            {question.choices[index].text}
                                        </button>)}
                                    </div>
                                    <button type="button" data-web-quiz-submit className={primary} disabled={selectedCompletion === undefined || saving} onClick={submit}>{text.correction}</button>
                                    {paired && <button type="button" disabled={saving} className={option + ' w-full text-center'} onClick={() => setStage('locate')}>{text.back}</button>}
                                </>
                            ) : answer && (
                                <>
                                    <div className="grid gap-2 text-sm font-semibold">
                                        {paired && <p data-web-quiz-locate-correct={answer.locate}>{text.locate} · {answer.locate ? text.correct : text.incorrect}</p>}
                                        <p data-web-quiz-complete-correct={answer.complete}>{text.completeTitle} · {answer.complete ? text.correct : text.incorrect}</p>
                                        {answer.reviewStatus === 'reviewed' && <p>{locate.reviewed}</p>}
                                        {answer.reviewStatus === 'unavailable' && <p role="status">{locate.saveError}</p>}
                                        <p className="text-[var(--text-secondary)]">{name(question.correct.verse.surah)} · {number(question.correct.verse.ayah)}</p>
                                    </div>
                                    <button type="button" data-web-quiz-next className={primary} onClick={finishQuestion}>
                                        {position + 1 === session.length ? text.viewResults : t.next}
                                    </button>
                                    <button type="button" className={option + ' w-full text-center'} onClick={() => {
                                        const verse = question.correct.verse;
                                        onNavigate(verse.page, verse.surah, verse.ayah);
                                    }}>{t.goToVerse}</button>
                                </>
                            )}
                        </>
                    )}
                </div>
            </section>
        </div>
    );
}
