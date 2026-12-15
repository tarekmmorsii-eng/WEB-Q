import ModalTitleIcon from './ModalTitleIcon';
import QuizAiNotice from './QuizAiNotice';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, BookOpen, Check, Lightbulb, X } from 'lucide-react';
import type { Translations } from '../i18n/translations';
import type practiceText from '../i18n/mutashabihatPracticeText.json';
import type { Mutashabiha } from '../types';
import {
    buildQuizBank, buildQuizItems, buildQuizQuestion, buildSurahQuizQuestions, getQuizMemoryAid,
    selectQuizPairs, type QuizConfig, type QuizItem, type QuizMode, type QuizPreset,
} from '../services/mutashabihatPractice';
import { getQuizVerses, shuffleQuiz, type QuizVerse } from '../services/locateCompleteQuiz';
import { handleWebQuizKeys } from './webQuizKeyboard';
import { useWebShelfDialogPolicy } from './WebShelfDialogs';
import { isInQuizBoundary, quizBoundaries, useQuizRounds } from '../services/mutashabihatQuizRounds';
import { formatNumber } from '../utils/quranUtils';
import './webMutashabihatPractice.css';
import QuizRoundPicker from './QuizRoundPicker';

interface Props {
    page: number;
    preset: QuizPreset;
    title: string;
    data: Mutashabiha[];
    config: QuizConfig;
    t: Translations;
    labels: typeof practiceText.en;
    language: string;
    onBack: () => void;
    onClose: () => void;
    onNavigate: (page: number, surah: number, ayah: number) => void;
}

function highlightDifference(verse: QuizVerse, excerpt: string, start: number) {
    return <>{verse.text.slice(0, start)}<mark className="rounded bg-[var(--accent-color)]/15 px-1 text-inherit">
        {excerpt}</mark>{verse.text.slice(start + excerpt.length)}</>;
}

export default function WebMutashabihatPractice({ page, preset, title, data, config, t, labels, language, onBack, onClose, onNavigate }: Props) {
    const { docked } = useWebShelfDialogPolicy();
    const { shared, practice, round, memoryAids } = labels;
    const text = { ...shared, ...practice };
    const number = (value: number) => formatNumber(value, language);
    const { scope } = preset;
    const [mode, setMode] = useState<QuizMode>(preset.mode);
    const [chosenSurah, setChosenSurah] = useState<number>();
    const [otherSurah, setOtherSurah] = useState<number>();
    const [chosenSection, setChosenSection] = useState<number>();
    const [verses, setVerses] = useState<Awaited<ReturnType<typeof getQuizVerses>>>();
    const [loadError, setLoadError] = useState(false);
    const [attempt, setAttempt] = useState(0);
    const [session, setSession] = useState<QuizItem[]>();
    const [position, setPosition] = useState(0);
    const [answer, setAnswer] = useState<number>();
    const [matches, setMatches] = useState<(number | undefined)[]>([]);
    const [selectedSurahs, setSelectedSurahs] = useState<number[]>([]);
    const [submitted, setSubmitted] = useState(false);
    const [missed, setMissed] = useState<QuizItem[]>([]);
    const [correctCount, setCorrectCount] = useState(0);
    const [scoreSaveError, setScoreSaveError] = useState(false);
    const saveRoundScore = useRef<((correct: number) => boolean) | undefined>(undefined);
    const heading = useRef<HTMLHeadingElement>(null);
    const stepHeading = useRef<HTMLHeadingElement>(null);
    const feedback = useRef<HTMLParagraphElement>(null);
    const content = useRef<HTMLDivElement>(null);

    useEffect(() => {
        let active = true;
        void getQuizVerses().then(value => { if (active) setVerses(value); })
            .catch(() => { if (active) setLoadError(true); });
        return () => { active = false; };
    }, [attempt]);
    useEffect(() => {
        content.current?.scrollTo(0, 0);
        (session ? stepHeading.current : heading.current)?.focus({ preventScroll: true });
    }, [position, session]);

    const firstPageVerse = useMemo(() => verses && [...verses.values()].find(verse => verse.page === page), [page, verses]);
    const selectedSurah = chosenSurah ?? firstPageVerse?.surah ?? 1;
    const comparisonSurah = otherSurah ?? selectedSurah;
    const effectiveMode = scope === 'surah' ? (comparisonSurah === selectedSurah ? 'inside' : 'between') : mode;
    const boundaries = scope === 'page' || scope === 'surah' ? undefined : quizBoundaries[scope];
    const pageSection = boundaries && firstPageVerse
        ? boundaries.findIndex(boundary => boundary && isInQuizBoundary(firstPageVerse, boundary)) : -1;
    const section = chosenSection ?? Math.max(0, pageSection);
    const boundary = boundaries?.[section];
    const bank = useMemo(() => verses ? buildQuizBank(data, verses, config.pairs) : undefined, [config, data, verses]);
    const eligiblePairs = useMemo(() => {
        if (!bank) return [];
        return selectQuizPairs(bank, effectiveMode, verse => {
            if (scope === 'page') return verse.page === page;
            if (scope === 'surah') return verse.surah === selectedSurah;
            return !!boundary && isInQuizBoundary(verse, boundary);
        }, scope === 'surah' ? comparisonSurah : undefined);
    }, [bank, boundary, comparisonSurah, effectiveMode, page, scope, selectedSurah]);
    const includeSurahQuestions = effectiveMode !== 'inside' && (scope !== 'surah' || !comparisonSurah);
    const surahQuestions = useMemo(() => bank && verses && includeSurahQuestions
        ? buildSurahQuizQuestions(bank, verses, config.surahPrompts) : [], [bank, config, includeSurahQuestions, verses]);
    const eligible = useMemo(() => verses && eligiblePairs.length
        ? buildQuizItems(eligiblePairs, verses, config.matches, surahQuestions) : [], [config, eligiblePairs, surahQuestions, verses]);
    const scopeKey = JSON.stringify([scope, scope === 'page' ? page : scope === 'surah' ? selectedSurah : section,
        effectiveMode, scope === 'surah' ? comparisonSurah : null]);
    const rounds = useQuizRounds(eligible, scopeKey);
    const item = session?.[position];
    const match = item && 'options' in item ? item : undefined;
    const surahQuestion = item && 'correctSurahs' in item ? item : undefined;
    const question = useMemo(() => item && 'first' in item && verses
        ? buildQuizQuestion(item, verses) : undefined, [item, verses]);
    const order = useMemo(() => shuffleQuiz(match ? match.options.map((_, index) => index) : [0, 1]), [item, match, session]);
    const offeredSurahs = useMemo(() => surahQuestion ? shuffleQuiz(surahQuestion.offeredSurahs) : [], [surahQuestion, session]);
    const answered = match || surahQuestion ? submitted : answer !== undefined;
    useEffect(() => {
        if (answered) feedback.current?.focus({ preventScroll: true });
    }, [answered]);
    const correct = surahQuestion
        ? selectedSurahs.length === surahQuestion.correctSurahs.length && selectedSurahs.every(value => surahQuestion.correctSurahs.includes(value))
        : match ? match.options.every((_, index) => matches[index] === index) : answer === 0;
    const feedbackOptions = surahQuestion?.occurrences ?? match?.options ?? question?.choices;
    const memoryAid = useMemo(() => answered && feedbackOptions && verses
        ? getQuizMemoryAid(config, feedbackOptions, verses, memoryAids, question?.anchors)
        : undefined, [answered, config, feedbackOptions, memoryAids, question, verses]);
    const name = (value: number) => t.surahNames[value - 1];
    const reference = (verse: Pick<QuizVerse, 'surah' | 'ayah'>) => name(verse.surah) + ' · ' + number(verse.ayah);
    const modeLabels = { inside: t.insideSurah, between: text.between, mixed: text.mixed };
    const divisionLabels = { juz: text.juz, hizb: text.hizb, rub: text.rub };
    const sectionTitle = (index: number) => {
        if (scope === 'rub') return t.hizbType + ' ' + number(Math.floor(index / 4) + 1) + ' · ' + t.rubType + ' ' + number(index % 4 + 1);
        return (scope === 'juz' ? t.juzType : t.hizbType) + ' ' + number(index + 1);
    };

    const clearAnswer = () => {
        setAnswer(undefined);
        setMatches([]);
        setSelectedSurahs([]);
        setSubmitted(false);
    };
    const start = (items: QuizItem[], saveScore?: (correct: number) => boolean) => {
        setSession(items);
        saveRoundScore.current = saveScore;
        setScoreSaveError(false);
        setPosition(0);
        clearAnswer();
        setMissed([]);
        setCorrectCount(0);
    };
    const submit = (isCorrect: boolean) => {
        if (!item || answered) return;
        if (saveRoundScore.current && position + 1 === session?.length) {
            setScoreSaveError(!saveRoundScore.current(correctCount + Number(isCorrect)));
        }
        if (isCorrect) setCorrectCount(count => count + 1);
        else setMissed(items => [...items, item]);
    };
    const startSelection = () => {
        if (rounds.selected === undefined) return;
        rounds.select(rounds.selected);
        start(rounds.questions(), rounds.save);
    };

    return (
        <div className="app-modal dialog-harmonized fixed inset-0 z-[1250] flex" dir={t.dir}>
            <section role="dialog" aria-modal={!docked} aria-labelledby="mutashabihat-quiz-title" lang={language}
                data-mutashabihat-quiz onKeyDown={event => handleWebQuizKeys(event, onClose)} className="app-modal-panel modal-size-large modal-fit-content flex flex-col overflow-hidden">
                <header className="modal-standard-header">
                    <button type="button" className="modal-standard-close" onClick={onBack} aria-label={t.webMutashabihatQuiz.entry}>
                        <ArrowLeft size={21} className={t.dir === 'rtl' ? 'rotate-180' : undefined} aria-hidden="true" />
                    </button>
                    <ModalTitleIcon icon={BookOpen} />
                    <h2 id="mutashabihat-quiz-title" ref={heading} tabIndex={-1} className="min-w-0 flex-1 text-xl font-bold">
                        {title}
                    </h2>
                    <button type="button" className="modal-standard-close" onClick={onClose} aria-label={t.close}><X size={24} /></button>
                </header>
                <div className="px-4 pt-2"><QuizAiNotice language={language} /></div>
                <div ref={content} className="min-h-0 overflow-y-auto space-y-4 px-4 pb-5 pt-3">
                    {!session ? (
                        <>
                            {scope === 'page' && <p className="font-semibold">{text.page} · {number(page)}</p>}
                            {scope === 'surah' ? (
                                <div className="space-y-3">
                                    <label className="block space-y-1">
                                        <span className="font-semibold">{text.firstSurah}</span>
                                        <select data-quiz-source-surah-select className="dialog-selection min-h-11 w-full px-2" value={selectedSurah}
                                            onChange={event => { setChosenSurah(Number(event.target.value)); setOtherSurah(undefined); }}>
                                            {t.surahNames.map((label, index) => <option key={index + 1} value={index + 1}>{label}</option>)}
                                        </select>
                                    </label>
                                    <label className="block space-y-1">
                                        <span className="font-semibold">{text.otherSurah}</span>
                                        <select data-quiz-other-surah className="dialog-selection min-h-11 w-full px-2" value={comparisonSurah}
                                            onChange={event => setOtherSurah(Number(event.target.value))}>
                                            <option value={selectedSurah}>{text.sameSurah} · {name(selectedSurah)}</option>
                                            <option value={0}>{text.anyOtherSurah}</option>
                                            {t.surahNames.map((label, index) => index + 1 !== selectedSurah
                                                && <option key={index + 1} value={index + 1}>{label}</option>)}
                                        </select>
                                    </label>
                                </div>
                            ) : (
                                <>
                                    {scope !== 'page' && boundaries && (
                                        <label className="block space-y-1">
                                            <span className="font-semibold">{divisionLabels[scope]}</span>
                                            <select data-quiz-division={scope} className="dialog-selection min-h-11 w-full px-2" value={section}
                                                onChange={event => setChosenSection(Number(event.target.value))}>
                                                {boundaries.map((value, index) => value && (
                                                    <option key={index} value={index}>{sectionTitle(index)} · {reference(value.start)}</option>
                                                ))}
                                            </select>
                                        </label>
                                    )}
                                    <label className="block space-y-1">
                                        <span className="font-semibold">{text.mode}</span>
                                        <select data-quiz-mode className="dialog-selection min-h-11 w-full px-2" value={mode}
                                            onChange={event => setMode(event.target.value as QuizMode)}>
                                            {(['mixed', 'inside', 'between'] as const).map(value =>
                                                <option key={value} value={value}>{modeLabels[value]}</option>)}
                                        </select>
                                    </label>
                                </>
                            )}
                            <p className="dialog-muted text-sm" role="status" data-quiz-count={bank ? eligible.length : undefined}>
                                {loadError ? t.dataError : !bank ? t.loadingTexts : eligible.length
                                    ? text.available + ' · ' + number(eligible.length) : text.empty}
                            </p>
                            <QuizRoundPicker language={language} text={round} options={rounds.options} selected={rounds.selected} onSelect={rounds.select} />
                            {loadError && <button type="button" className="dialog-action w-full" onClick={() => {
                                setLoadError(false);
                                setAttempt(value => value + 1);
                            }}>{t.retry}</button>}
                            <button type="button" data-quiz-start disabled={rounds.selected === undefined}
                                className="dialog-action dialog-action--primary w-full min-h-11 disabled:opacity-50"
                                onClick={startSelection}>{text.start}</button>
                        </>
                    ) : item && (question || match || surahQuestion) ? (
                        <>
                            <p className="dialog-muted text-sm" role="status" data-quiz-progress={position + 1}>
                                {number(position + 1)} / {number(session.length)} · {modeLabels['first' in item && item.first.surah === item.second.surah ? 'inside' : 'between']}
                            </p>
                            <div className="dialog-surface-subtle rounded-xl p-4 space-y-2">
                                <h3 ref={stepHeading} tabIndex={-1} className="font-semibold">
                                    {surahQuestion ? text.findSurahs : match ? text.match : text.phrase}
                                </h3>
                                {question && <p className="dialog-muted text-sm">{name(question.choices[0].verse.surah)}</p>}
                                {question?.clues.filter(clue => clue.offset < 0).map(clue => (
                                    <div key={clue.offset}>
                                        <p className="dialog-muted text-xs">{text.before}</p>
                                        <p lang="ar" dir="rtl" className="font-quran text-lg leading-loose">{clue.verse.text}</p>
                                    </div>
                                ))}
                                {surahQuestion ? (
                                    <p lang="ar" dir="rtl" className="font-quran text-xl leading-loose" data-quiz-surah-anchor>{surahQuestion.anchor}</p>
                                ) : match ? (
                                    <p lang="ar" dir="rtl" className="font-quran text-xl leading-loose" data-quiz-match-anchor>{match.anchor}</p>
                                ) : question && (
                                    <p lang="ar" dir="rtl" className="font-quran text-xl leading-loose" data-quiz-prompt>
                                        {question.before}{' '}<span className="dialog-selection rounded-md px-2" aria-label={text.blank}>…</span>{' '}{question.after}
                                    </p>
                                )}
                                {question?.clues.filter(clue => clue.offset > 0).map(clue => (
                                    <div key={clue.offset}>
                                        <p className="dialog-muted text-xs">{text.after}</p>
                                        <p lang="ar" dir="rtl" className="font-quran text-lg leading-loose">{clue.verse.text}</p>
                                    </div>
                                ))}
                            </div>
                            {surahQuestion ? (
                                <fieldset aria-label={text.findSurahs} className="grid gap-2">
                                    {offeredSurahs.map(surah => {
                                        const selected = selectedSurahs.includes(surah);
                                        const isAnswer = surahQuestion.correctSurahs.includes(surah);
                                        const state = answered && (isAnswer ? (selected ? 'right' : 'missed') : selected ? 'extra' : undefined);
                                        return (
                                            <label key={surah} data-quiz-answer-state={state || undefined}
                                                className={'dialog-selection flex min-h-11 items-center gap-3 rounded-xl border px-3 py-2 ' + (
                                                    state === 'right' ? 'border-emerald-500' : state === 'extra' ? 'border-red-500' :
                                                    state === 'missed' ? 'border-amber-500' : ''
                                                )}>
                                                <input type="checkbox" data-quiz-surah-option={surah} checked={selected} disabled={answered}
                                                    className="size-5 shrink-0 accent-[var(--accent-color)]"
                                                    onChange={event => {
                                                        const checked = event.target.checked;
                                                        setSelectedSurahs(previous => checked ? [...previous, surah] : previous.filter(value => value !== surah));
                                                    }} />
                                                <span className="flex-1">{name(surah)}</span>
                                                {state && <span className="text-xs font-semibold">
                                                    {state === 'right' ? text.rightSurah : state === 'missed' ? text.missedSurah : text.extraSurah}
                                                </span>}
                                            </label>
                                        );
                                    })}
                                    {!answered && <button type="button" data-quiz-surah-submit disabled={!selectedSurahs.length}
                                        className="dialog-action dialog-action--primary min-h-11 disabled:opacity-50"
                                        onClick={() => { submit(correct); setSubmitted(true); }}>{text.check}</button>}
                                </fieldset>
                            ) : match ? (
                                <div className="grid gap-2">
                                    {match.options.map(({ verse }, row) => (
                                        <label key={verse.surah} className="dialog-surface-subtle grid gap-1 rounded-xl px-3 py-2">
                                            <span className="text-sm font-semibold">{name(verse.surah)}</span>
                                            <select data-quiz-match={row} dir="rtl" lang="ar"
                                                className="dialog-selection min-h-11 w-full px-2 font-quran text-lg"
                                                disabled={answered} value={matches[row] ?? ''}
                                                onChange={event => {
                                                    const value = event.target.value;
                                                    setMatches(old => Array.from({ length: match.options.length }, (_, i) =>
                                                        i === row ? (value === '' ? undefined : Number(value)) : old[i]));
                                                }}>
                                                <option value="">{text.choosePhrase}</option>
                                                {order.map(index => <option key={index} value={index}
                                                    disabled={matches[row] !== index && matches.includes(index)}>{match.options[index].text}</option>)}
                                            </select>
                                        </label>
                                    ))}
                                    {!answered && <button type="button" data-quiz-match-submit disabled={matches.filter(value => value !== undefined).length < match.options.length}
                                        className="dialog-action dialog-action--primary min-h-11 disabled:opacity-50"
                                        onClick={() => { submit(correct); setSubmitted(true); }}>{text.check}</button>}
                                </div>
                            ) : question && (
                                <div className="grid gap-2">
                                    {order.map(choice => (
                                        <button key={choice} type="button" data-quiz-choice={choice}
                                            disabled={answered} aria-pressed={answer === choice}
                                            className={'dialog-action flex w-full items-center justify-between gap-2 rounded-xl border px-3 py-2 text-start min-h-12 ' +
                                                (answered && choice === 0 ? 'border-emerald-500' : answer === choice ? 'border-red-500' : '')}
                                            onClick={() => { submit(choice === 0); setAnswer(choice); }}>
                                            <span lang="ar" dir="rtl" className="min-w-0 flex-1 break-words font-quran text-xl leading-loose">{question.choices[choice].text}</span>
                                            {answered && choice === 0 && <Check size={19} className="shrink-0 text-emerald-600" aria-hidden />}
                                            {answer === choice && choice !== 0 && <X size={19} className="shrink-0 text-red-600" aria-hidden />}
                                        </button>
                                    ))}
                                </div>
                            )}
                            {answered && (
                                <div className="space-y-3" data-quiz-feedback>
                                    <p ref={feedback} tabIndex={-1} className="font-bold" role="status">
                                        {correct ? text.correct : surahQuestion ? text.reviewSurahs : text.incorrect}
                                    </p>
                                    {memoryAid && (memoryAid.note || memoryAid.cues.length > 0) && (
                                        <section className="dialog-surface-subtle rounded-xl p-3 space-y-2" data-quiz-memory-aid>
                                            <h3 className="flex items-center gap-2 font-semibold">
                                                <Lightbulb size={18} aria-hidden="true" />{text.memoryAid}
                                            </h3>
                                            {memoryAid.note ? <p>{memoryAid.note}</p> : (
                                                <ul className="space-y-2">
                                                    {memoryAid.cues.map(cue => (
                                                        <li key={reference(cue.choice.verse)} className="space-y-1">
                                                            <p className="text-sm">
                                                                <strong>{reference(cue.choice.verse)}</strong>{' · '}
                                                                {cue.adjacent ? (cue.after ? text.nextAyah : text.previousAyah) :
                                                                    (cue.after ? text.afterWords : text.beforeWords)}
                                                            </p>
                                                            <p lang="ar" dir="rtl" className="font-quran text-lg leading-loose">{cue.text}</p>
                                                        </li>
                                                    ))}
                                                </ul>
                                            )}
                                        </section>
                                    )}
                                    {feedbackOptions?.map(({ verse, text: excerpt, at }, i) => (
                                        <div key={i} className="dialog-surface-subtle rounded-xl p-3">
                                            {question?.anchors && <p className="dialog-muted text-sm">
                                                {reference(question.anchors[i])}
                                            </p>}
                                            <div className="flex flex-wrap items-center justify-between gap-2">
                                                <span className="text-sm font-semibold">{reference(verse)}</span>
                                                <button type="button" className="dialog-action min-h-10 px-2"
                                                    onClick={() => onNavigate(verse.page, verse.surah, verse.ayah)}>{t.goToVerse}</button>
                                            </div>
                                            <p lang="ar" dir="rtl" className="mt-2 font-quran text-xl leading-loose">{highlightDifference(verse, excerpt, at)}</p>
                                        </div>
                                    ))}
                                    <button type="button" data-quiz-next className="dialog-action dialog-action--primary w-full min-h-11"
                                        onClick={() => { setPosition(value => value + 1); clearAnswer(); }}>
                                        {position + 1 === session.length ? text.viewResults : t.next}
                                    </button>
                                </div>
                            )}
                        </>
                    ) : (
                        <div data-quiz-results className="space-y-4 text-center">
                            <h3 ref={stepHeading} tabIndex={-1} className="text-lg font-bold">{text.results}</h3>
                            <p className="text-3xl font-bold">{number(correctCount)} / {number(session.length)}</p>
                            {scoreSaveError && <p className="dialog-muted text-sm" role="status">{text.scoreError}</p>}
                            {missed.length > 0 && <button type="button" data-quiz-retry className="dialog-action w-full min-h-11" onClick={() => start(missed)}>{text.retry}</button>}
                            <button type="button" className="dialog-action dialog-action--primary w-full min-h-11" onClick={() => { rounds.next(); setSession(undefined); }}>{round.choose}</button>
                        </div>
                    )}
                </div>
            </section>
        </div>
    );
}
