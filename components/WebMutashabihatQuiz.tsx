import { useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, Sparkles, X } from 'lucide-react';
import type { Translations } from '../i18n/translations';
import type { Mutashabiha } from '../types';
import { formatNumber } from '../utils/quranUtils';
import {
    buildQuizBank, getCompletionQuestions, getLocatePairQuestions, getQuizVerses, shuffleQuiz,
    type LocateCompleteQuestion,
} from '../services/locateCompleteQuiz';

interface Props {
    page: number;
    data: Mutashabiha[];
    t: Translations;
    language: string;
    onClose: () => void;
    onNavigate: (page: number, surah: number, ayah: number) => void;
}

type Stage = 'setup' | 'locate' | 'complete' | 'feedback' | 'results';
type Answer = { locate: boolean; complete: boolean };

const primary = 'min-h-11 w-full rounded-xl bg-emerald-900 px-4 py-2 font-bold text-white disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2';
const option = 'min-h-11 rounded-xl border border-[var(--border-primary)] px-3 py-2 text-start aria-pressed:border-[var(--accent-color)] aria-pressed:bg-[var(--bg-secondary)] aria-pressed:ring-1 aria-pressed:ring-[var(--accent-color)]';
const selectStyle = 'min-h-11 min-w-0 w-full rounded-lg border border-[var(--border-primary)] bg-[var(--bg-card)] px-2';

export default function WebMutashabihatQuiz({ page, data, t, language, onClose, onNavigate }: Props) {
    const text = t.webMutashabihatQuiz;
    const [mode, setMode] = useState<'pair' | 'completion'>('pair');
    const [scope, setScope] = useState<'page' | 'surah'>('page');
    const [first, setFirst] = useState(2);
    const [second, setSecond] = useState(7);
    const [chosenSurah, setChosenSurah] = useState<number>();
    const [verses, setVerses] = useState<Awaited<ReturnType<typeof getQuizVerses>>>();
    const [loadError, setLoadError] = useState(false);
    const [attempt, setAttempt] = useState(0);
    const [stage, setStage] = useState<Stage>('setup');
    const [session, setSession] = useState<LocateCompleteQuestion[]>([]);
    const [position, setPosition] = useState(0);
    const [selectedSurah, setSelectedSurah] = useState<number>();
    const [selectedCompletion, setSelectedCompletion] = useState<number>();
    const [answers, setAnswers] = useState<Answer[]>([]);
    const modal = useRef<HTMLElement>(null);
    const content = useRef<HTMLDivElement>(null);
    const heading = useRef<HTMLHeadingElement>(null);
    const stepHeading = useRef<HTMLHeadingElement>(null);
    const paired = mode === 'pair';
    const question = session[position];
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
    }, [stage, position]);

    const bank = useMemo(() => verses && buildQuizBank(data, verses), [data, verses]);
    const pageSurahs = useMemo(() => verses
        ? [...new Set([...verses.values()].filter(verse => verse.page === page).map(verse => verse.surah))]
        : [], [verses, page]);
    const currentSurah = chosenSurah ?? pageSurahs[0];
    const [firstGroup, secondGroup] = useMemo(() => verses && bank && paired
        ? getLocatePairQuestions(verses, bank, first, second) : [[], []], [verses, bank, paired, first, second]);
    const completionGroup = useMemo(() => {
        if (!verses || !bank || paired) return [];
        if (scope === 'page') return getCompletionQuestions(verses, bank, { page });
        return currentSurah === undefined ? [] : getCompletionQuestions(verses, bank, { surah: currentSurah });
    }, [verses, bank, paired, scope, currentSurah, page]);
    const perSurah = Math.min(firstGroup.length, secondGroup.length, 5);
    const questionCount = paired ? perSurah * 2 : Math.min(completionGroup.length, 10);
    const surahOptions = useMemo(() => shuffleQuiz([first, second]), [question, first, second]);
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
        setSession(questions);
        setAnswers([]);
        moveTo(0);
    };

    const submit = () => {
        if (!question || selectedCompletion === undefined || (paired && selectedSurah === undefined)) return;
        setAnswers(previous => [...previous, { locate: !paired || selectedSurah === question.correct.verse.surah, complete: selectedCompletion === 0 }]);
        setStage('feedback');
    };

    const finishQuestion = () => {
        if (position + 1 === session.length) setStage('results');
        else moveTo(position + 1);
    };

    const changeSelection = () => setStage('setup');

    return (
        <div className="app-modal fixed inset-0 z-[1250] flex" dir={t.dir} lang={language}>
            <section ref={modal} data-web-mutashabihat-quiz role="dialog" aria-modal="true" aria-labelledby="web-quiz-title"
                className="flex w-full max-w-[40rem] flex-col overflow-hidden bg-[var(--bg-card)] shadow-2xl"
                onKeyDown={event => {
                    if (event.key === 'Escape' && !event.defaultPrevented) {
                        event.stopPropagation();
                        onClose();
                    }
                    if (event.key !== 'Tab') return;
                    const controls = [...(modal.current?.querySelectorAll<HTMLElement>('button:not([disabled]), select:not([disabled])') ?? [])]
                        .filter(element => element.getClientRects().length);
                    const edge = event.shiftKey ? controls[0] : controls.at(-1);
                    if (!edge || event.target !== edge) return;
                    event.preventDefault();
                    (event.shiftKey ? controls.at(-1) : controls[0])?.focus();
                }}>
                <header className="modal-standard-header shrink-0">
                    <BookOpen className="shrink-0 text-[var(--accent-color)]" size={24} aria-hidden="true" />
                    <h2 id="web-quiz-title" ref={heading} tabIndex={-1} className="min-w-0 flex-1 text-xl font-bold">
                        {paired ? text.locateTitle : text.completeTitle}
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
                            <div className="grid grid-cols-2 gap-1 rounded-xl bg-[var(--bg-secondary)] p-1">
                                <button type="button" data-web-quiz-mode="pair" className={option} aria-pressed={paired}
                                    onClick={() => setMode('pair')}>{text.locateTitle}</button>
                                <button type="button" data-web-quiz-mode="completion" className={option} aria-pressed={!paired}
                                    onClick={() => setMode('completion')}>{text.completeTitle}</button>
                            </div>
                            {paired ? (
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
                            ) : (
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
                                {loadError ? t.dataError : !verses ? t.loadingTexts
                                    : questionCount ? text.available + ' · ' + number(questionCount) : text.empty}
                            </p>
                            {loadError
                                ? <button type="button" className={primary} onClick={() => { setLoadError(false); setAttempt(value => value + 1); }}>{t.retry}</button>
                                : <button type="button" data-web-quiz-start className={primary} disabled={!questionCount} onClick={start}>{text.start}</button>}
                        </>
                    ) : stage === 'results' ? (
                        <>
                            <h3 ref={stepHeading} tabIndex={-1} className="text-lg font-bold">{text.results}</h3>
                            <p data-web-quiz-score={answers.filter(result => result.locate && result.complete).length}
                                className="rounded-xl bg-[var(--bg-secondary)] p-4 text-lg font-bold">
                                {text.fullResult} · <bdi>{number(answers.filter(result => result.locate && result.complete).length)} / {number(session.length)}</bdi>
                            </p>
                            <button type="button" className={primary} onClick={changeSelection}>{text.restart}</button>
                        </>
                    ) : question && (
                        <>
                            <p role="status" className="text-sm text-[var(--text-secondary)]">
                                {text.question} <bdi>{number(position + 1)} / {number(session.length)}</bdi>
                            </p>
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
                                            aria-pressed={selectedCompletion === index} onClick={() => setSelectedCompletion(index)}>
                                            {question.choices[index].text}
                                        </button>)}
                                    </div>
                                    <button type="button" data-web-quiz-submit className={primary} disabled={selectedCompletion === undefined} onClick={submit}>{text.correction}</button>
                                    {paired && <button type="button" className={option + ' w-full text-center'} onClick={() => setStage('locate')}>{text.back}</button>}
                                </>
                            ) : answer && (
                                <>
                                    <div className="grid gap-2 text-sm font-semibold">
                                        {paired && <p data-web-quiz-locate-correct={answer.locate}>{text.locate} · {answer.locate ? text.correct : text.incorrect}</p>}
                                        <p data-web-quiz-complete-correct={answer.complete}>{text.completeTitle} · {answer.complete ? text.correct : text.incorrect}</p>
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
