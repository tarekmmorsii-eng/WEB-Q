import ModalTitleIcon from './ModalTitleIcon';
import QuizAiNotice from './QuizAiNotice';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, BookOpen, X } from 'lucide-react';
import type { Translations } from '../i18n/translations';
import type quizText from '../i18n/mutashabihatPracticeText.json';
import type { Mutashabiha } from '../types';
import {
    getLocatePairRounds, buildQuizBank, getCompletionQuestions, getQuizVerses, shuffleQuiz, type QuizVerse,
} from '../services/locateCompleteQuiz';
import { getLocateReviewRound, recordLocateAnswer, type LocateReviewStatus, type LocateRoundEntry } from '../services/locateCompleteReview';
import { useQuizRounds } from '../services/mutashabihatQuizRounds';
import { formatNumber } from '../utils/quranUtils';
import { handleWebQuizKeys } from './webQuizKeyboard';
import { useWebShelfDialogPolicy } from './WebShelfDialogs';
import QuizRoundPicker from './QuizRoundPicker';

interface Props {
    page: number;
    data: Mutashabiha[];
    labels: typeof quizText.en;
    onBack: () => void;
    initialReview: boolean;
    t: Translations;
    language: string;
    onClose: () => void;
    onNavigate: (page: number, surah: number, ayah: number) => void;
}

type Step = 'locate' | 'complete' | 'feedback';
type Outcome = { surah: boolean; completion: boolean; reviewStatus: LocateReviewStatus };

export default function WebLocateCompleteQuiz({ page, data, labels, initialReview, t, language, onBack, onClose, onNavigate }: Props) {
    const { docked } = useWebShelfDialogPolicy();
    const { menu, shared, locate, round, practice } = labels;
    const text = { ...shared, ...locate };
    const [reviewMode, setReviewMode] = useState(initialReview);
    const [verses, setVerses] = useState<Awaited<ReturnType<typeof getQuizVerses>>>();
    const [scope, setScope] = useState<'page' | 'surah' | 'pair'>('pair');
    const [firstSurah, setFirstSurah] = useState(2);
    const [secondSurah, setSecondSurah] = useState(7);
    const title = reviewMode ? menu.review : scope === 'pair' ? menu.locate : text.complete;
    const [chosenSurah, setChosenSurah] = useState<number>();
    const [entries, setEntries] = useState<LocateRoundEntry[]>();
    const [loadError, setLoadError] = useState(false);
    const [attempt, setAttempt] = useState(0);
    const [reviewError, setReviewError] = useState(false);
    const [saving, setSaving] = useState(false);
    const [scoreSaveError, setScoreSaveError] = useState(false);
    const [position, setPosition] = useState(0);
    const [step, setStep] = useState<Step>('locate');
    const [selectedSurah, setSelectedSurah] = useState<number>();
    const [selectedCompletion, setSelectedCompletion] = useState<number>();
    const [outcomes, setOutcomes] = useState<Outcome[]>([]);
    const heading = useRef<HTMLHeadingElement>(null);
    const content = useRef<HTMLDivElement>(null);
    const stageHeading = useRef<HTMLHeadingElement>(null);
    const saveRound = useRef<((correct: number) => boolean) | undefined>(undefined);
    const entry = entries?.[position];
    const question = entry?.question;
    const pairRound = scope === 'pair' && !reviewMode;
    const surahOptions = useMemo(() => question ? shuffleQuiz(question.choices.map(choice => choice.verse.surah)) : [], [question]);
    const completionOptions = useMemo(() => question ? shuffleQuiz(question.choices.map((_, index) => index)) : [], [question]);
    const outcome = outcomes[position];
    const pickedCompletion = selectedCompletion !== undefined ? question?.choices[selectedCompletion] : undefined;
    const number = (value: number) => formatNumber(value, language);
    const surahName = (value: number) => t.surahNames[value - 1];
    const pageSurahs = useMemo(() => verses
        ? [...new Set([...verses.values()].filter(verse => verse.page === page).map(verse => verse.surah))]
        : [], [page, verses]);
    const currentSurah = chosenSurah ?? (pageSurahs.length === 1 ? pageSurahs[0] : undefined);
    const hasScope = scope !== 'surah' || currentSurah !== undefined;
    const completionOnly = !reviewMode && scope !== 'pair';
    const bank = useMemo(() => verses && !reviewMode ? buildQuizBank(data, verses) : undefined,
        [data, reviewMode, verses]);
    const available = useMemo(() => {
        if (!verses || !bank || !hasScope) return [];
        if (scope === 'pair') return getLocatePairRounds(verses, bank, firstSurah, secondSurah);
        return scope === 'page' ? getCompletionQuestions(verses, bank, { page })
            : currentSurah === undefined ? [] : getCompletionQuestions(verses, bank, { surah: currentSurah });
    }, [bank, currentSurah, firstSurah, hasScope, page, scope, secondSurah, verses]);
    const ordered = useMemo(() => scope === 'pair' ? available
        : [...available.filter(item => item.reviewed), ...available.filter(item => !item.reviewed)], [available, scope]);
    const rounds = useQuizRounds(ordered, JSON.stringify([completionOnly ? 'complete' : 'locate', scope,
        scope === 'page' ? page : scope === 'surah' ? currentSurah : [Math.min(firstSurah, secondSurah), Math.max(firstSurah, secondSurah)]]));

    const moveTo = useCallback((index: number, startStep: Step = 'locate') => {
        setPosition(index);
        setSelectedSurah(undefined);
        setSelectedCompletion(undefined);
        setStep(startStep);
    }, []);

    const startReview = useCallback(async (allVerses: Map<string, QuizVerse>) => {
        setReviewMode(true);
        setScoreSaveError(false);
        setReviewError(false);
        setEntries(undefined);
        setOutcomes([]);
        moveTo(0);
        try {
            setEntries(await getLocateReviewRound(allVerses));
        } catch {
            setReviewError(true);
            setEntries([]);
        }
    }, [moveTo]);

    useEffect(() => {
        let active = true;
        void getQuizVerses().then(value => {
            if (!active) return;
            setVerses(value);
            if (initialReview) void startReview(value);
        })
            .catch(() => { if (active) setLoadError(true); });
        return () => { active = false; };
    }, [initialReview, startReview, attempt]);

    useEffect(() => {
        content.current?.scrollTo(0, 0);
        (stageHeading.current ?? heading.current)?.focus({ preventScroll: true });
    }, [question, step, entries?.length]);

    async function submit() {
        if (!question || (!completionOnly && selectedSurah === undefined) || selectedCompletion === undefined || step !== 'complete' || saving) return;
        const result = { surah: completionOnly || selectedSurah === question.correct.verse.surah, completion: selectedCompletion === 0 };
        setSaving(true);
        const reviewStatus = completionOnly ? 'unchanged' : await recordLocateAnswer(question, result);
        if (!reviewMode && saveRound.current && position + 1 === entries?.length) {
            const correct = outcomes.filter(item => item.surah && item.completion).length + Number(result.surah && result.completion);
            setScoreSaveError(!saveRound.current(correct));
        }
        setOutcomes(previous => [...previous, { ...result, reviewStatus }]);
        setStep('feedback');
        setSaving(false);
    }

    function openSetup() {
        setReviewMode(false);
        rounds.next();
        setEntries(undefined);
        setOutcomes([]);
        moveTo(0);
    }

    function startRound() {
        if (rounds.selected === undefined) return;
        rounds.select(rounds.selected);
        const questions = rounds.questions();
        saveRound.current = rounds.save;
        setEntries((pairRound ? shuffleQuiz(questions) : questions).map(question => ({ question })));
        setScoreSaveError(false);
        setOutcomes([]);
        moveTo(0, completionOnly ? 'complete' : 'locate');
    }

    function retry() {
        setLoadError(false);
        setAttempt(value => value + 1);
    }

    return (
        <div className="app-modal dialog-harmonized fixed inset-0 z-[1250] flex" dir={t.dir}>
            <section role="dialog" aria-modal={!docked} aria-labelledby="locate-complete-title" lang={language} data-locate-complete-quiz
                onKeyDown={event => handleWebQuizKeys(event, onClose)} className="app-modal-panel modal-size-large modal-fit-content flex flex-col overflow-hidden">
                <header className="modal-standard-header">
                    <button type="button" className="modal-standard-close" onClick={onBack} aria-label={t.webMutashabihatQuiz.entry}>
                        <ArrowLeft size={21} className={t.dir === 'rtl' ? 'rotate-180' : undefined} aria-hidden="true" />
                    </button>
                    <ModalTitleIcon icon={BookOpen} />
                    <h2 id="locate-complete-title" ref={heading} tabIndex={-1} className="min-w-0 flex-1 text-xl font-bold">{title}</h2>
                    <button type="button" className="modal-standard-close" onClick={onClose} aria-label={t.close}><X size={24} /></button>
                </header>
                <div className="px-4 pt-2"><QuizAiNotice language={language} /></div>
                <div ref={content} className="min-h-0 overflow-y-auto space-y-4 px-4 pb-5 pt-3">
                    {!entries && reviewMode ? (
                        <>
                            <p className="dialog-muted py-3" role="status">{loadError ? t.dataError : t.loadingTexts}</p>
                            {loadError && <button type="button" className="dialog-action w-full min-h-11" onClick={retry}>{t.retry}</button>}
                        </>
                    ) : !entries ? (
                        <div className="space-y-4" data-locate-setup>
                            <div className="grid grid-cols-2 gap-1 rounded-xl dialog-surface-subtle p-1">
                                <button type="button" data-locate-mode="pair" aria-pressed={scope === 'pair'}
                                    className="dialog-action dialog-selection min-h-11 rounded-lg px-2 font-semibold"
                                    onClick={() => setScope('pair')}>{menu.locate}</button>
                                <button type="button" data-locate-mode="completion" aria-pressed={scope !== 'pair'}
                                    className="dialog-action dialog-selection min-h-11 rounded-lg px-2 font-semibold"
                                    onClick={() => setScope('page')}>{text.complete}</button>
                            </div>
                            {scope === 'pair' ? (
                                <div className="grid grid-cols-2 gap-3">
                                    <label className="grid min-w-0 gap-1.5 text-sm font-semibold">
                                        {practice.firstSurah}
                                        <select data-locate-first-surah className="dialog-selection min-h-11 w-full min-w-0 px-2"
                                            value={firstSurah} onChange={event => setFirstSurah(Number(event.target.value))}>
                                            {t.surahNames.map((name, index) => <option key={index} value={index + 1} disabled={index + 1 === secondSurah}>{name}</option>)}
                                        </select>
                                    </label>
                                    <label className="grid min-w-0 gap-1.5 text-sm font-semibold">
                                        {practice.otherSurah}
                                        <select data-locate-second-surah className="dialog-selection min-h-11 w-full min-w-0 px-2"
                                            value={secondSurah} onChange={event => setSecondSurah(Number(event.target.value))}>
                                            {t.surahNames.map((name, index) => <option key={index} value={index + 1} disabled={index + 1 === firstSurah}>{name}</option>)}
                                        </select>
                                    </label>
                                </div>
                            ) : (
                                <fieldset className="space-y-2">
                                    <legend className="font-semibold">{text.scope}</legend>
                                    <div className="grid grid-cols-2 gap-2">
                                        <button type="button" data-locate-scope="page" aria-pressed={scope === 'page'}
                                            className="dialog-action dialog-selection min-h-11 rounded-xl px-2"
                                            onClick={() => setScope('page')}>{text.page} · {number(page)}</button>
                                        <button type="button" data-locate-scope="surah" aria-pressed={scope === 'surah'}
                                            className="dialog-action dialog-selection min-h-11 rounded-xl px-2"
                                            onClick={() => setScope('surah')}>{text.surah}{currentSurah !== undefined && ' · ' + surahName(currentSurah)}</button>
                                    </div>
                                </fieldset>
                            )}
                            {scope === 'surah' && pageSurahs.length > 1 && (
                                <fieldset className="space-y-2" data-locate-surah-picker>
                                    <legend className="font-semibold">{text.chooseSurah}</legend>
                                    <div className="grid grid-cols-2 gap-2">
                                        {pageSurahs.map(value => (
                                            <button key={value} type="button" data-locate-source-surah={value} aria-pressed={currentSurah === value}
                                                className="dialog-selection min-h-11 px-2" onClick={() => setChosenSurah(value)}>{surahName(value)}</button>
                                        ))}
                                    </div>
                                </fieldset>
                            )}
                            <p className="dialog-muted text-sm" role="status" data-locate-count={bank && hasScope ? available.length : undefined}>
                                {loadError ? t.dataError : !bank ? t.loadingTexts : hasScope && (
                                    available.length ? text.available + ' · ' + number(available.length) : text.empty
                                )}
                            </p>
                            {loadError && <button type="button" className="dialog-action w-full min-h-11" onClick={retry}>{t.retry}</button>}
                            <QuizRoundPicker language={language} text={round} options={rounds.options} selected={rounds.selected} onSelect={rounds.select} />
                            <button type="button" data-locate-start disabled={rounds.selected === undefined}
                                className="dialog-action dialog-action--primary min-h-11 w-full disabled:opacity-50" onClick={startRound}>{text.start}</button>
                        </div>
                    ) : entries.length === 0 ? (
                        <div className="space-y-4" data-locate-review-empty>
                            <p className="dialog-muted" role="status">{reviewError ? text.reviewError : text.noMistakes}</p>
                            {reviewError && verses && <button type="button" className="dialog-action min-h-11 w-full"
                                onClick={() => void startReview(verses)}>{t.retry}</button>}
                            <button type="button" data-locate-restart className="dialog-action min-h-11 w-full" onClick={openSetup}>{text.restart}</button>
                        </div>
                    ) : !question ? (
                        <div data-locate-results className="space-y-4">
                            <h3 ref={stageHeading} tabIndex={-1} className="text-lg font-bold">{text.results}</h3>
                            <dl className="dialog-surface-subtle divide-y divide-[var(--border-primary)] rounded-xl px-3">
                                {[
                                    { key: 'both', label: text.fullResult, score: outcomes.filter(result => result.surah && result.completion).length },
                                    { key: 'surah', label: text.locate, score: outcomes.filter(result => result.surah).length },
                                    { key: 'completion', label: text.complete, score: outcomes.filter(result => result.completion).length },
                                ].filter(({ key }) => !completionOnly || key === 'completion').map(({ key, label, score }) => (
                                    <div key={key} className="flex justify-between gap-2 py-3">
                                        <dt>{label}</dt>
                                        <dd dir="ltr" className="font-bold tabular-nums" data-locate-score={key}>{number(score)} / {number(entries.length)}</dd>
                                    </div>
                                ))}
                                {reviewMode && <div className="flex justify-between gap-2 py-3">
                                    <dt>{text.reviewScore}</dt>
                                    <dd className="font-bold tabular-nums" data-locate-reviewed-count>{number(outcomes.filter(result => result.reviewStatus === 'reviewed').length)}</dd>
                                </div>}
                            </dl>
                            {scoreSaveError && <p className="dialog-muted text-sm" role="status">{text.scoreError}</p>}
                            <button type="button" data-locate-review className="dialog-action dialog-action--primary min-h-11 w-full"
                                disabled={!verses} onClick={() => { if (verses) startReview(verses); }}>{menu.review}</button>
                            <button type="button" data-locate-restart className="dialog-action min-h-11 w-full" onClick={openSetup}>{text.restart}</button>
                        </div>
                    ) : (
                        <>
                            <p role="status" className="dialog-muted text-sm" data-locate-progress={position + 1}>
                                {text.question} {number(position + 1)} / {number(entries.length)}
                            </p>
                            {step !== 'feedback' && (
                                <div className="dialog-surface-subtle rounded-xl p-4">
                                    <h3 ref={stageHeading} tabIndex={-1} className="font-semibold" data-locate-step={step}>
                                        {!completionOnly && <span className="dialog-muted me-2 tabular-nums">{number(step === 'locate' ? 1 : 2)} / {number(2)}</span>}
                                        {step === 'locate' ? text.pickSurah : text.pickCompletion}
                                    </h3>
                                    <p lang="ar" dir="rtl" className="mt-2 font-quran text-xl leading-loose" data-locate-prompt>{question.prompt} …</p>
                                </div>
                            )}
                            {step === 'locate' ? (
                                <>
                                    <div role="group" aria-label={text.locate} className="grid gap-2">
                                        {surahOptions.map(surah => (
                                            <button key={surah} type="button" data-locate-surah={surah} aria-pressed={surah === selectedSurah}
                                                className="dialog-selection min-h-11 px-3 text-start" onClick={() => setSelectedSurah(surah)}>
                                                {surahName(surah)}
                                            </button>
                                        ))}
                                    </div>
                                    <button type="button" data-locate-continue disabled={selectedSurah === undefined}
                                        className="dialog-action dialog-action--primary min-h-11 w-full disabled:opacity-50"
                                        onClick={() => setStep('complete')}>{text.continue}</button>
                                </>
                            ) : step === 'complete' ? (
                                <>
                                    <div role="group" aria-label={text.complete} className="grid gap-2">
                                        {completionOptions.map((index, position) => (
                                            <button key={index} type="button" data-locate-completion={index} aria-pressed={index === selectedCompletion} disabled={saving}
                                                className="dialog-selection flex min-h-11 items-center gap-3 px-3 py-1 text-start" onClick={() => setSelectedCompletion(index)}>
                                                <span data-locate-option-number className="dialog-surface-subtle grid size-7 shrink-0 place-items-center rounded-full text-sm font-bold tabular-nums">
                                                    {number(position + 1)}
                                                </span>
                                                <span lang="ar" dir="rtl" className="min-w-0 flex-1 font-quran text-xl leading-loose">{question.choices[index].text}</span>
                                            </button>
                                        ))}
                                    </div>
                                    <button type="button" data-locate-submit disabled={selectedCompletion === undefined || saving} aria-busy={saving}
                                        className="dialog-action dialog-action--primary min-h-11 w-full disabled:opacity-50"
                                        onClick={submit}>{text.correction}</button>
                                    {!completionOnly && <button type="button" data-locate-back disabled={saving} className="dialog-action min-h-11 w-full"
                                        onClick={() => { setSelectedCompletion(undefined); setStep('locate'); }}>{text.back}</button>}
                                </>
                            ) : outcome && (
                                <div data-locate-feedback className="space-y-3">
                                    <h3 ref={stageHeading} tabIndex={-1} className="text-lg font-bold">{text.correction}</h3>
                                    {entry?.mistake && <p className="dialog-muted text-sm" data-locate-previous-mistake={entry.mistake}>
                                        {text.previousMistake} · {text.mistakes[entry.mistake]}
                                    </p>}
                                    {outcome.reviewStatus === 'reviewed' && <p role="status" className="font-semibold" data-locate-review-state="reviewed">{text.reviewed}</p>}
                                    {outcome.reviewStatus === 'unavailable' && <p role="status" className="dialog-muted text-sm">{text.saveError}</p>}
                                    {!completionOnly && <div data-locate-result="surah" data-correct={outcome.surah} className="dialog-surface-subtle rounded-xl p-3">
                                        <p className="font-semibold">{text.locate} · {outcome.surah ? text.correct : text.incorrect}</p>
                                        {!outcome.surah && selectedSurah !== undefined && (
                                            <p className="dialog-muted text-sm">{text.yourAnswer} · {surahName(selectedSurah)}</p>
                                        )}
                                        <p className="mt-1">{text.correctAnswer} · {surahName(question.correct.verse.surah)}</p>
                                    </div>}
                                    <div data-locate-result="completion" data-correct={outcome.completion} className="dialog-surface-subtle rounded-xl p-3">
                                        <p className="font-semibold">{text.complete} · {outcome.completion ? text.correct : text.incorrect}</p>
                                        {!outcome.completion && pickedCompletion && (
                                            <div className="mt-2">
                                                <p className="dialog-muted text-sm">{text.yourAnswer} · {surahName(pickedCompletion.verse.surah)}</p>
                                                <p lang="ar" dir="rtl" className="font-quran text-lg leading-loose">{pickedCompletion.text}</p>
                                            </div>
                                        )}
                                        <p lang="ar" dir="rtl" className="mt-2 font-quran text-xl leading-loose" data-locate-correct-verse>
                                            {question.correct.verse.text.slice(0, question.correct.at)}
                                            <mark className="rounded bg-[var(--accent-color)]/15 px-1 text-inherit">{question.correct.text}</mark>
                                            {question.correct.verse.text.slice(question.correct.at + question.correct.text.length)}
                                        </p>
                                        <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                                            <span className="dialog-muted text-sm">{surahName(question.correct.verse.surah)} · {number(question.correct.verse.ayah)}</span>
                                            <button type="button" data-locate-navigate className="dialog-action min-h-10 px-2"
                                                onClick={() => {
                                                    const verse = question.correct.verse;
                                                    onNavigate(verse.page, verse.surah, verse.ayah);
                                                }}>{t.goToVerse}</button>
                                        </div>
                                    </div>
                                    <button type="button" data-locate-next className="dialog-action dialog-action--primary min-h-11 w-full"
                                        onClick={() => moveTo(position + 1, completionOnly ? 'complete' : 'locate')}>{position + 1 === entries.length ? text.viewResults : t.next}</button>
                                </div>
                            )}
                        </>
                    )}
                </div>
            </section>
        </div>
    );
}
