import dialogLabels from '../i18n/webDialogLabels.json';
import { ArrowLeft, ArrowRight, BookOpenText, Check, ChevronDown, ChevronLeft, ChevronRight, ListChecks, Square, Volume2, X } from 'lucide-react';
import { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react';
import { useWebShelfDialogPolicy } from './WebShelfDialogs';
import { SURAHS } from '../constants/surahData';
import { useTajweedLessonAudio } from '../hooks/useTajweedLessonAudio';
import { tajweedAridLesson } from '../i18n/tajweedAridLesson';
import { tajweedConsonantLessons } from '../i18n/tajweedConsonantLessons';
import { ikhfaLetters, tajweedLearningText, type TajweedLearningText } from '../i18n/tajweedLearningText';
import { tajweedLeenLesson } from '../i18n/tajweedLeenLesson';
import { tajweedMaddLessons } from '../i18n/tajweedMaddLessons';
import { tajweedLessonSources } from '../i18n/tajweedLessonSources';
import { addTajweedLessonTranslations, localizedTajweedWitnessReason } from '../i18n/tajweedLessonTranslations';
import { tajweedReadingMarkLessons } from '../i18n/tajweedReadingMarkLessons';
import AyahDialogButton from './AyahDialogButton';
import IkhfaPractice, { TajweedRulePractice } from './IkhfaPractice';
import QuizAiNotice from './QuizAiNotice';
import { buildIkhfaPagePracticeQuestions } from './ikhfaPagePracticeQuestions';
import { getIkhfaPageWitnesses, ikhfaWitnessExplanation, type IkhfaPageWitness } from './ikhfaPageWitnesses';
import { ikhfaQuizExamples } from './ikhfaQuizExamples';
import ModalTitleIcon from './ModalTitleIcon';
import { isPageWitnessRule, loadTajweedPageWitnesses, type PageWitness, type PageWitnessRule } from './tajweedPageWitnesses';
import type { PagePracticeQuestion } from './tajweedPagePracticeQuestion';
import { buildRulePagePracticeQuestions } from './tajweedRulePagePractice';
import { loadTajweedSurahWitnesses, type SurahWitnessRule } from './tajweedSurahWitnesses';
import { getIkhfaWitnessFilters, getRuleWitnessFilters, type WitnessFilter, type WitnessFilterId,
    type WitnessGroups } from './tajweedWitnessFilters';
import TajweedLessonExcerpt, { TajweedMappedExcerpt, TajweedPronunciationLanguage } from './TajweedLessonExcerpt';
import TajweedRuleLesson, { lessonVerseReference } from './TajweedRuleLesson';
import TajweedSurahWitnessList, { getTajweedSurahName, TajweedOpenWitnessButton } from './TajweedSurahWitnessList';
import { hasTajweedLearningLanguage, isAlternateTajweedLanguage, localizedLessonText, tajweedLearningLanguages,
    type LessonPassage, type TajweedLearningLanguage, type TajweedRuleLesson as RuleLesson } from '../i18n/tajweedLessonTypes';
import { LANGUAGE_NAMES, translations, type Language } from '../i18n/translations';
import type editionText from '../i18n/webReadingEditionText.json';
import './tajweedLearningSheet.css';

const swatches = [
    ['#a5a5a5', '#999999'], ['#ce9e00', '#ffc1e0'], ['#ff7b00', '#ff8e3b'],
    ['#f40000', '#ff5e8e'], ['#b50000', '#e30000'], ['#09b000', '#26b55d'],
    ['#2fadff', '#00deff'], ['#3f48e6', '#3c84d5'],
] as const;
const baseRuleLessons: Record<PageWitnessRule, RuleLesson> = {
    ...tajweedReadingMarkLessons, ...tajweedMaddLessons, ...tajweedConsonantLessons,
    arid: tajweedAridLesson, leen: tajweedLeenLesson,
};
const ruleLessons = Object.fromEntries((Object.keys(baseRuleLessons) as PageWitnessRule[])
    .map(rule => [rule, addTajweedLessonTranslations(rule, baseRuleLessons[rule])])) as Record<PageWitnessRule, RuleLesson>;
type Rule = 'ikhfa' | keyof typeof ruleLessons;
const catalogSections: readonly { color: number | null; rules: readonly Rule[] }[] = [
    { color: 0, rules: ['silent'] },
    { color: 1, rules: ['natural'] },
    { color: 2, rules: ['arid', 'leen'] },
    { color: 3, rules: ['connected', 'separated', 'silah-kubra'] },
    { color: 4, rules: ['necessary'] },
    { color: 5, rules: ['ikhfa', 'ghunnah'] },
    { color: 6, rules: ['qalqalah'] },
    { color: 7, rules: ['tafkhim'] },
    { color: null, rules: ['stop-frame'] },
];

function TajweedColorSwatch({ index }: { index: number | null }) {
    if (index === null) return <span className="tajweed-swatch tajweed-frame" aria-hidden="true" />;
    const [light, dark] = swatches[index];
    return <span className="tajweed-swatch" aria-hidden="true" style={{ backgroundColor: `light-dark(${light}, ${dark})` }} />;
}

const dockColorKeys = [
    'silent', 'naturalMadd', 'stopMadd', 'hamzahMadd',
    'necessaryMadd', 'ghunnahIkhfa', 'qalqalah', 'tafkhim',
] as const;

export function TajweedColorDock({ text, onOpenLessons, onClose }: {
    text: typeof editionText.en.colors;
    onOpenLessons: () => void;
    onClose: () => void;
}) {
    return <section className="tajweed-color-dock" aria-label={text.title} data-tajweed-color-dock>
        <button type="button" className="tajweed-color-dock-lessons" data-tajweed-dock-lessons
            aria-label={text.openLessons} aria-haspopup="dialog" onClick={onOpenLessons}>
            {dockColorKeys.map((code, index) => <span className="tajweed-color-dock-item" key={code}>
                <TajweedColorSwatch index={index} /><span>{text.labels[code]}</span>
            </span>)}
        </button>
        <button type="button" className="tajweed-color-dock-close" data-tajweed-dock-close aria-label={text.hide} onClick={onClose}>
            <span aria-hidden="true"><X size={15} /></span>
        </button>
    </section>;
}

// Use the page-matched QCF V2 glyphs for the marks the Unicode fallback cannot draw.
// Keep the original Arabic text alongside each glyph for assistive technologies.
const withinWord = [{ text: 'أَندَادٗا', glyph: '\uFCAD' }];
const acrossWords = [{ text: 'مِن', glyph: '\uFC93' }, { text: 'قَبۡلِكُمۡ', glyph: '\uFC94' }];
const listeningWords = [
    { text: 'دِينٗاۚ', glyph: '\uFC75\uFC76', className: 'tajweed-example-mark' },
    { text: 'فَمَنِ', glyph: '\uFC77', className: 'tajweed-example-next' },
    { text: 'ٱضۡطُرَّ', glyph: '\uFC78', className: 'tajweed-example-after' },
];
type LessonDetail = 'quiz' | 'witnesses' | 'surah-witnesses';
type OpenPagePractice = (filter: WitnessFilterId, questions: readonly PagePracticeQuestion[]) => void;
type OpenWitness = (passage: LessonPassage) => void;
type LessonRoute = { rule: Rule } & (
    | { detail?: 'quiz' }
    | { detail: 'witnesses'; page: number; filter?: WitnessFilterId }
    | { detail: 'surah-witnesses' }
    | { detail: 'page-quiz'; page: number; filter: WitnessFilterId; questions: readonly PagePracticeQuestion[] }
);
export type TajweedLearningScreen = 'catalog' | LessonRoute;

export function tajweedLearningBack(screen: TajweedLearningScreen): TajweedLearningScreen | null {
    if (screen === 'catalog') return null;
    if (!screen.detail) return 'catalog';
    if (screen.detail === 'page-quiz') {
        const { rule, page, filter } = screen;
        return { rule, detail: 'witnesses', page, filter };
    }
    return { rule: screen.rule };
}

function IkhfaPosition({ text, sound, letter }: {
    text: TajweedLearningText;
    sound: 'nun' | 'tanwin';
    letter: string;
}) {
    return <dl className="tajweed-position">
        <div>
            <dt>{text.hiddenSound}</dt>
            <dd>{sound === 'nun' ? <bdi className="font-quran" lang="ar">نْ</bdi> : text.tanwin}</dd>
        </div>
        <div>
            <dt>{text.causeLetter}</dt>
            <dd><bdi className="font-quran" lang="ar">{letter}</bdi></dd>
        </div>
    </dl>;
}

function witnessCount<T>(groups: WitnessGroups<T>) {
    return groups.reduce((total, verse) => total + verse.length, 0);
}

function witnessStyle(rule: SurahWitnessRule): CSSProperties | undefined {
    const color = catalogSections.find(section => section.rules.includes(rule))?.color;
    if (color == null) return undefined;
    const [light, dark] = swatches[color];
    return { '--tajweed-witness-swatch': `light-dark(${light}, ${dark})` } as CSSProperties;
}

function ikhfaJoinNote(groups: WitnessGroups<IkhfaPageWitness>, text: TajweedLearningText) {
    return groups.some(group => group.some(({ kind }) => kind === 'across' || kind === 'tanwin' || kind === 'sin-join'))
        && <p className="tajweed-learning-secondary">{text.pageWitnesses.joinNote}</p>;
}

function ruleStopNote(groups: WitnessGroups<PageWitness>, text: TajweedLearningText) {
    return groups.some(group => group.some(({ reason }) => reason.mode === 'stop'))
        && <p className="tajweed-learning-secondary">{text.ruleWitnesses.stopContext}</p>;
}

function renderIkhfaWitness(witness: IkhfaPageWitness, text: TajweedLearningText, action: ReactNode) {
    const { passage, following, kind, trigger } = witness;
    const id = `${passage.verse}:${passage.focus[0]}`;
    return <li key={`${id}:${kind}:${trigger}`} className="tajweed-example tajweed-witness"
        data-ikhfa-witness={id} data-ikhfa-kind={kind} data-ikhfa-letter={trigger}
        data-ikhfa-following={following?.verse}>
        <TajweedMappedExcerpt passage={passage} following={following} errorText={text.excerptError} colored />
        <p>{ikhfaWitnessExplanation(witness, text)}</p>
        {following && following.page !== passage.page && <p className="tajweed-learning-secondary">
            {text.pageWitnesses.continuesOnPage(following.page)}
        </p>}
        {action}
    </li>;
}

function renderRuleWitness(
    witness: PageWitness,
    index: number, rule: PageWitnessRule, language: TajweedLearningLanguage, text: TajweedLearningText, action: ReactNode,
) {
    const { passage, caseId, letter, reason, following } = witness;
    const labels = text.ruleWitnesses;
    const id = `${passage.verse}:${passage.focus[0]}`;
    const { mode } = reason;
    const timing = rule === 'qalqalah' && mode === 'stop' ? labels.sukunStop : labels.modes[mode];
    const symbol = letter && (rule === 'qalqalah' && Object.hasOwn(labels.qalqalahLetters, letter)
        ? labels.qalqalahLetters[letter as keyof typeof labels.qalqalahLetters]
        : <bdi lang="ar" dir="rtl">{letter}</bdi>);
    const ruleAttributes = { [`data-${rule}-witness`]: id, [`data-${rule}-letter`]: letter || undefined,
        [`data-${rule}-mode`]: mode };
    return <li key={`${id}:${caseId}:${letter ?? ''}:${index}`}
        className="tajweed-example tajweed-witness" {...ruleAttributes}
        data-rule-witness={id} data-witness-mode={mode}>
        <TajweedMappedExcerpt passage={passage} following={following} errorText={text.excerptError} colored />
        {(symbol || timing) && <p className="font-bold">{symbol}{symbol && timing && ' · '}{timing}</p>}
        <p>{localizedTajweedWitnessReason(rule, witness, language)}</p>
        {following && following.page !== passage.page && <p className="tajweed-learning-secondary">
            {text.pageWitnesses.continuesOnPage(following.page)}
        </p>}
        {action}
    </li>;
}

function PageWitnesses<T extends { passage: LessonPassage }>({
    text, page, rule, groups, filters, summary, note, renderWitness, initialFilter = 'all', buildPractice, onStartPagePractice, onOpenWitness,
}: {
    text: TajweedLearningText;
    page: number;
    rule: 'ikhfa' | PageWitnessRule;
    groups: WitnessGroups<T>;
    filters?: readonly WitnessFilter<T>[];
    summary: ReactNode;
    note?: (visible: WitnessGroups<T>) => ReactNode;
    renderWitness: (witness: T, index: number, action: ReactNode) => ReactNode;
    initialFilter?: WitnessFilterId;
    buildPractice: (visible: WitnessGroups<T>) => readonly PagePracticeQuestion[];
    onStartPagePractice: OpenPagePractice;
    onOpenWitness: OpenWitness;
}) {
    const [selected, setSelected] = useState(initialFilter);
    const visible = filters?.find(filter => filter.id === selected)?.groups ?? groups;
    const labels = text.ruleWitnesses.filters;
    const emptyLabel = rule === 'qalqalah' && (selected === 'join' || selected === 'stop')
        ? labels.empty[selected] : labels.noMatches;
    return <div className="tajweed-page-witnesses" data-witnesses-page={page} data-witnesses-rule={rule} style={witnessStyle(rule)}>
        <div className="tajweed-witness-summary">
            <h3 className="tajweed-lesson-heading">{text.pageWitnesses.page(page)}</h3>
            {summary}
            {filters && <>
                <div className="tajweed-witness-filters" data-grid={filters.length > 3 ? 'two' : undefined}
                    role="group" aria-label={labels.label}>
                    {filters.map(({ id, groups: matches }) => <button type="button" key={id}
                        className="tajweed-learning-button" data-witness-filter={id}
                        aria-pressed={selected === id} onClick={() => setSelected(id)}>
                        {labels.options[id]} ({labels.count(witnessCount(matches))})
                    </button>)}
                </div>
                <span className="sr-only" role="status">{labels.status(witnessCount(visible))}</span>
                {groups.length >0 && visible.length === 0 && <p className="tajweed-learning-secondary">{emptyLabel}</p>}
            </>}
            {note?.(visible)}
            {visible.length > 0 && <button type="button"
                className="tajweed-learning-button tajweed-page-practice-action"
                data-start-page-quiz onClick={() => onStartPagePractice(selected, buildPractice(visible))}>
                <ListChecks size={17} aria-hidden="true" />
                {text.pagePractice}
            </button>}
        </div>
        {visible.map(group => {
            const { passage: first } = group[0];
            return <section key={first.verse} className="tajweed-witness-group" data-witness-verse={first.verse}>
                <h3 className="tajweed-lesson-heading">{lessonVerseReference(first, text)}</h3>
                <ul>{group.map((witness, index) => renderWitness(witness, index,
                    <TajweedOpenWitnessButton passage={witness.passage} text={text} onOpenWitness={onOpenWitness} />))}</ul>
            </section>;
        })}
    </div>;
}

function IkhfaPageWitnesses({ text, language, page, filter, onStartPagePractice, onOpenWitness }: {
    text: TajweedLearningText;
    language: TajweedLearningLanguage;
    page: number;
    filter?: WitnessFilterId;
    onStartPagePractice: OpenPagePractice;
    onOpenWitness: OpenWitness;
}) {
    const groups = getIkhfaPageWitnesses(page);
    if (!groups) return null;
    const count = witnessCount(groups);
    return <PageWitnesses text={text} page={page} rule="ikhfa" groups={groups} filters={getIkhfaWitnessFilters(groups)}
        initialFilter={filter} buildPractice={visible => buildIkhfaPagePracticeQuestions(visible,
            isAlternateTajweedLanguage(language) ? language : undefined)}
        onStartPagePractice={onStartPagePractice} onOpenWitness={onOpenWitness}
        summary={<p>{count > 0 ? text.pageWitnesses.summary(count, groups.length) : text.pageWitnesses.empty}</p>}
        note={visible => ikhfaJoinNote(visible, text)}
        renderWitness={(witness, _, action) => renderIkhfaWitness(witness, text, action)} />;
}

function useRulePageWitnessGroups(rule: PageWitnessRule | undefined, page: number | undefined) {
    const [result, setResult] = useState<{ rule: PageWitnessRule; page: number; groups: PageWitness[][] | null }>();
    useEffect(() => {
        if (rule === undefined || page === undefined) return;
        let active = true;
        loadTajweedPageWitnesses(rule, page).then(groups => {
            if (active) setResult({ rule, page, groups });
        }).catch(() => {
            if (active) setResult({ rule, page, groups: null });
        });
        return () => { active = false; };
    }, [rule, page]);
    return result && result.rule === rule && result.page === page ? result.groups : undefined;
}

function RulePageWitnesses({ text, page, rule, language, groups, filter, onStartPagePractice, onOpenWitness }: {
    text: TajweedLearningText;
    page: number;
    rule: PageWitnessRule;
    language: TajweedLearningLanguage;
    groups: PageWitness[][] | null | undefined;
    filter?: WitnessFilterId;
    onStartPagePractice: OpenPagePractice;
    onOpenWitness: OpenWitness;
}) {
    const labels = text.ruleWitnesses;
    if (groups === undefined) return <p role="status">{labels.loading}</p>;
    if (!groups) return <p role="alert">{labels.error}</p>;
    const name = localizedLessonText(ruleLessons[rule].title, language);
    const count = witnessCount(groups);
    const filters = getRuleWitnessFilters(rule, groups);
    return <PageWitnesses text={text} page={page} rule={rule} groups={groups} filters={filters}
        initialFilter={filter} buildPractice={visible => buildRulePagePracticeQuestions(rule, visible,
            isAlternateTajweedLanguage(language) ? { language, lessons: ruleLessons } : undefined)}
        onStartPagePractice={onStartPagePractice} onOpenWitness={onOpenWitness}
        summary={<p>{count > 0 ? labels.summary(name, count) : labels.empty(name)}</p>}
        note={visible => ruleStopNote(visible, text)}
        renderWitness={(witness, index, action) => renderRuleWitness(witness, index, rule, language, text, action)} />;
}

type SurahWitnessResult = { surah: number } & (
    | { rule: 'ikhfa'; groups: WitnessGroups<IkhfaPageWitness> | null }
    | { rule: PageWitnessRule; groups: WitnessGroups<PageWitness> | null }
);

function SurahWitnesses({ rule, surah, onSurahChange, text, language, onOpenWitness }: {
    rule: SurahWitnessRule;
    surah: number;
    onSurahChange: (surah: number) => void;
    text: TajweedLearningText;
    language: TajweedLearningLanguage;
    onOpenWitness: OpenWitness;
}) {
    const [result, setResult] = useState<SurahWitnessResult>();
    useEffect(() => {
        let active = true;
        const request: Promise<SurahWitnessResult> = rule === 'ikhfa'
            ? loadTajweedSurahWitnesses(rule, surah).then(groups => ({ rule, surah, groups }))
            : loadTajweedSurahWitnesses(rule, surah).then(groups => ({ rule, surah, groups }));
        request.then(value => {
            if (active) setResult(value);
        }).catch(() => {
            if (active) setResult({ rule, surah, groups: null });
        });
        return () => { active = false; };
    }, [rule, surah]);

    const current = result?.rule === rule && result.surah === surah ? result : undefined;
    const shared = { text, language, surah, onSurahChange, style: witnessStyle(rule), onOpenWitness };
    if (rule === 'ikhfa') {
        return <TajweedSurahWitnessList {...shared} rule={rule} ruleName={text.ikhfa}
            groups={current?.rule === 'ikhfa' ? current.groups : undefined} getFilters={getIkhfaWitnessFilters}
            renderWitness={(witness, _, action) => renderIkhfaWitness(witness, text, action)}
            note={groups => ikhfaJoinNote(groups, text)} />;
    }
    return <TajweedSurahWitnessList {...shared} rule={rule} ruleName={localizedLessonText(ruleLessons[rule].title, language)}
        groups={current && current.rule !== 'ikhfa' ? current.groups : undefined}
        getFilters={groups => getRuleWitnessFilters(rule, groups)}
        renderWitness={(witness, index, action) => renderRuleWitness(witness, index, rule, language, text, action)}
        note={groups => ruleStopNote(groups, text)} />;
}

function IkhfaLesson({ text, onStartQuiz, witnessActions }: {
    text: TajweedLearningText;
    onStartQuiz: () => void;
    witnessActions?: ReactNode;
}) {
    const { playback, listen, stop } = useTajweedLessonAudio();
    const [mode, setMode] = useState<'join' | 'stop'>('join');
    const playing = playback === 'loading' || playback === 'playing';
    const silentNunExamples = [
        { title: text.withinWord, reference: text.withinRef, words: withinWord, letter: 'د', explanation: text.withinWhy },
        { title: text.acrossWords, reference: text.acrossRef, words: acrossWords, letter: 'ق', explanation: text.acrossWhy },
    ];

    return <div className="tajweed-lesson">
        {witnessActions}
        <section className="tajweed-lesson-rule" aria-labelledby="tajweed-rule-heading">
            <h3 id="tajweed-rule-heading" className="tajweed-lesson-heading">{text.ruleHeading}</h3>
            <div className="tajweed-rule-pattern">
                <div>
                    <p className="tajweed-learning-caption">{text.findFirst}</p>
                    <p className="font-bold">{text.first}</p>
                    <bdi className="font-quran tajweed-rule-symbols" lang="ar" dir="rtl">نْ · ـً ـٍ ـٌ</bdi>
                </div>
                <div>
                    <p className="tajweed-learning-caption">{text.lookNext}</p>
                    <p className="font-bold">{text.next}</p>
                </div>
            </div>
            <p>{text.rule}</p>
            <p className="tajweed-learning-secondary">{text.terms}</p>
            <h4 className="font-bold">{text.lettersHeading}</h4>
            <ul className="tajweed-letter-grid font-quran" lang="ar" dir="rtl" data-ikhfa-letters>
                {ikhfaLetters.map(letter => <li key={letter}>{letter}</li>)}
            </ul>
            <details className="tajweed-mnemonic">
                <summary>{text.mnemonicHeading}<ChevronDown size={16} aria-hidden="true" /></summary>
                <p className="tajweed-mnemonic-verse" lang="ar" dir="rtl">
                    <span>صِفْ ذَا ثَنَا كَمْ جَادَ شَخْصٌ قَدْ سَمَا</span>
                    <span>دُمْ طَيِّبًا زِدْ فِي تُقًى ضَعْ ظَالِمًا</span>
                </p>
                <p className="tajweed-learning-caption">{text.mnemonicHint}</p>
            </details>
            <h4 className="font-bold">{text.howHeading}</h4>
            <p>{text.how}</p>
        </section>
        <section className="tajweed-lesson-examples" aria-labelledby="tajweed-examples-heading">
            <h3 id="tajweed-examples-heading" className="tajweed-lesson-heading">{text.examplesHeading}</h3>
            <p className="tajweed-learning-secondary">{text.scriptNote}</p>
            {silentNunExamples.map(item => <article key={item.title} className="tajweed-example tajweed-worked-example">
                <h4 className="font-bold">{item.title}</h4>
                <p className="tajweed-learning-caption">{item.reference}</p>
                <TajweedLessonExcerpt page={4} words={item.words} errorText={text.excerptError} />
                <IkhfaPosition text={text} sound="nun" letter={item.letter} />
                <p>{item.explanation}</p>
            </article>)}
            <article className="tajweed-example tajweed-worked-example">
                <h4 className="font-bold">{text.listenHeading}</h4>
                <p className="tajweed-learning-caption">{text.example}</p>
                <TajweedLessonExcerpt page={107} words={listeningWords} errorText={text.excerptError} mode={mode} />
                {mode === 'join' ? <IkhfaPosition text={text} sound="tanwin" letter="ف" />
                    : <p className="tajweed-stop-point">{text.stopPoint}</p>}
                <div className="tajweed-lesson-buttons">
                    <button type="button" className="tajweed-learning-button" data-selected={mode === 'join'}
                        aria-pressed={mode === 'join'} onClick={() => { stop(); setMode('join'); }}>
                        <BookOpenText size={16} aria-hidden="true" />{text.join}
                    </button>
                    <button type="button" className="tajweed-learning-button" data-lesson-audio="stop" data-selected={mode === 'stop'}
                        aria-pressed={playing} aria-label={playing ? `${text.stopPlayback} · ${text.stop}` : text.stop}
                        onClick={() => { setMode('stop'); listen(); }}>
                        {playing ? <Square size={16} aria-hidden="true" /> : <Volume2 size={16} aria-hidden="true" />}
                        {text.stop}
                    </button>
                </div>
                <div aria-live="polite" className="space-y-1">
                    {playback === 'loading' && <p className="tajweed-learning-caption">{text.loading}</p>}
                    {playback === 'error' && <p className="tajweed-learning-feedback" role="alert">{text.error}</p>}
                    <p>{mode === 'join' ? text.joinWhy : text.stopWhy}</p>
                </div>
                {mode === 'join' ? <p className="tajweed-learning-caption">{text.joinAudioPending}</p> : <>
                    <p className="tajweed-learning-caption">{text.audioContext}</p>
                    <p className="tajweed-learning-caption">{text.recording}</p>
                </>}
            </article>
        </section>
        <section className="tajweed-practice" aria-labelledby="tajweed-practice-title">
            <h3 id="tajweed-practice-title" className="tajweed-lesson-heading">{text.practice}</h3>
            <p>{text.quiz.intro(ikhfaQuizExamples.length)}</p>
            <button type="button" className="tajweed-learning-button tajweed-practice-action" data-start-quiz
                onClick={onStartQuiz}>{text.quiz.start}</button>
        </section>
    </div>;
}

export default function TajweedLearningSheet({
    screen, language, currentPage, currentSurah, onNavigate, onOpenWitness,
}: {
    screen: TajweedLearningScreen;
    language: string;
    currentPage: number;
    currentSurah?: number;
    onNavigate: (screen: TajweedLearningScreen | null) => void;
    onOpenWitness: OpenWitness;
}) {
    const [locale, setLocale] = useState<TajweedLearningLanguage>(() =>
        hasTajweedLearningLanguage(language) ? language : 'en');
    const [languageOptionsOpen, setLanguageOptionsOpen] = useState(false);
    const languageId = useId();
    const languageTrigger = useRef<HTMLButtonElement>(null);
    const text = tajweedLearningText(locale);
    const uiText = translations[language as Language] ?? translations[locale];
    const sources = tajweedLessonSources[locale];
    const readingSurah = currentSurah ?? SURAHS.filter(surah => surah.startPage <= currentPage).at(-1)?.number ?? 1;
    const [selectedSurah, setSelectedSurah] = useState(readingSurah);
    const { docked } = useWebShelfDialogPolicy();
    const ar = locale === 'ar';
    const BackIcon = ar ? ArrowRight : ArrowLeft;
    const ForwardIcon = ar ? ChevronLeft : ChevronRight;
    const previous = tajweedLearningBack(screen);
    const dialog = useRef<HTMLElement>(null);
    const heading = useRef<HTMLHeadingElement>(null);
    const lessonContent = useRef<HTMLDivElement>(null);
    const lessonReturn = useRef<{ detail: LessonDetail; scrollTop: number } | null>(null);
    const witnessReturn = useRef<number | null>(null);
    const listReturn = useRef<{ rule: Rule; scrollTop: number } | null>(null);
    const catalog = screen === 'catalog';
    const route = catalog ? null : screen;
    const pageQuiz = route?.detail === 'page-quiz' ? route : null;
    const quiz = route?.detail === 'quiz' || pageQuiz !== null;
    const witnesses = route?.detail === 'witnesses' ? route : null;
    const surahWitnesses = route?.detail === 'surah-witnesses' ? route : null;
    const witnessContext = witnesses ?? pageQuiz;
    const witnessRule = witnessContext && isPageWitnessRule(witnessContext.rule) ? witnessContext.rule : undefined;
    const ruleWitnessGroups = useRulePageWitnessGroups(witnessRule, witnessContext?.page);
    const lesson = route && !route.detail ? route : null;
    const ruleLesson = route && route.rule !== 'ikhfa' ? ruleLessons[route.rule] : null;
    const hasPageWitnesses = lesson && Number.isInteger(currentPage) && currentPage >= 1 && currentPage <= 604
        && (lesson.rule === 'ikhfa' || isPageWitnessRule(lesson.rule));
    const witnessActions = hasPageWitnesses ? <div className="tajweed-witness-actions">
        <button type="button" className="tajweed-learning-button tajweed-page-witness-action"
            data-start-witnesses onClick={() => openLessonDetail('witnesses')}>
            <ListChecks size={17} aria-hidden="true" />
            <span>{text.pageWitnesses.title}</span>
            <span className="tajweed-learning-caption">{text.pageWitnesses.page(currentPage)}</span>
        </button>
        <button type="button" className="tajweed-learning-button tajweed-page-witness-action"
            data-start-surah-witnesses onClick={() => openLessonDetail('surah-witnesses')}>
            <BookOpenText size={17} aria-hidden="true" />
            <span>{text.surahWitnesses.title(getTajweedSurahName(readingSurah, locale))}</span>
        </button>
    </div> : undefined;
    function ruleTitle(rule: Rule) {
        return rule === 'ikhfa' ? <>{text.ikhfa}{!ar && <> <bdi lang="ar">الإخفاء الحقيقي</bdi></>}</>
            : localizedLessonText(ruleLessons[rule].title, locale);
    }
    const title = screen === 'catalog' ? text.catalog
        : pageQuiz ? text.pagePractice : quiz ? text.practice : witnesses ? text.pageWitnesses.title
        : surahWitnesses ? text.surahWitnesses.title(getTajweedSurahName(selectedSurah, locale)) : ruleTitle(screen.rule);

    function openListedRule(rule: Rule) {
        setLanguageOptionsOpen(false);
        listReturn.current = { rule, scrollTop: lessonContent.current?.scrollTop ?? 0 };
        onNavigate({ rule });
    }

    function openLessonDetail(detail: LessonDetail) {
        if (!route) return;
        if (detail === 'surah-witnesses') setSelectedSurah(readingSurah);
        lessonReturn.current = { detail, scrollTop: lessonContent.current?.scrollTop ?? 0 };
        const { rule } = route;
        onNavigate(detail === 'witnesses' ? { rule, detail, page: currentPage } : { rule, detail });
    }

    function openPagePractice(filter: WitnessFilterId, questions: readonly PagePracticeQuestion[]) {
        if (!witnesses || !questions.length) return;
        witnessReturn.current = lessonContent.current?.scrollTop ?? 0;
        const { rule, page } = witnesses;
        onNavigate({ rule, detail: 'page-quiz', page, filter, questions });
    }

    useLayoutEffect(() => {
        if (quiz) return;
        const content = lessonContent.current;
        if (witnesses && content && witnessReturn.current !== null) {
            content.scrollTop = witnessReturn.current;
            witnessReturn.current = null;
            const trigger = content.querySelector<HTMLButtonElement>('[data-start-page-quiz]');
            if (trigger) {
                trigger.focus({ preventScroll: true });
                return;
            }
        }
        const detailReturn = lessonReturn.current;
        if (lesson && content && detailReturn) {
            content.scrollTop = detailReturn.scrollTop;
            lessonReturn.current = null;
            const trigger = content.querySelector<HTMLButtonElement>(`[data-start-${detailReturn.detail}]`);
            if (trigger) {
                trigger.focus({ preventScroll: true });
                return;
            }
        }
        const returnTo = listReturn.current;
        if (catalog && content && returnTo) {
            content.scrollTop = returnTo.scrollTop;
            listReturn.current = null;
            const entry = content.querySelector<HTMLButtonElement>(`[data-lesson-rule="${returnTo.rule}"]`);
            if (entry) {
                entry.focus({ preventScroll: true });
                return;
            }
        }
        heading.current?.focus({ preventScroll: true });
    }, [screen, catalog, lesson, quiz, witnesses]);

    function closeLanguageOptions() {
        setLanguageOptionsOpen(false);
        languageTrigger.current?.focus({ preventScroll: true });
    }

    function handleKey(event: KeyboardEvent<HTMLElement>) {
        if (event.key === 'Escape') {
            event.stopPropagation();
            if (catalog && languageOptionsOpen) closeLanguageOptions();
            else onNavigate(previous);
            return;
        }
        if (event.key !== 'Tab' || docked) return;
        const controls = Array.from(dialog.current?.querySelectorAll<HTMLElement>('button:not(:disabled), select:not(:disabled), summary') ?? []);
        const focused = document.activeElement;
        const first = controls[0], last = controls[controls.length - 1];
        if (event.shiftKey && (focused === first || focused === heading.current)) {
            event.preventDefault();
            last?.focus();
        } else if (!event.shiftKey && focused === last) {
            event.preventDefault();
            first?.focus();
        }
    }

    return <div className="app-modal dialog-harmonized tajweed-learning-backdrop fixed inset-0 z-[1250] flex"
        data-catalog-open={catalog || undefined} data-quiz-open={quiz || undefined} onClick={event => {
        if (event.target === event.currentTarget) onNavigate(null);
    }}>
        <section className="tajweed-learning-sheet" ref={dialog} role="dialog" aria-modal={!docked}
            aria-labelledby="tajweed-learning-heading" lang={locale} dir={ar ? 'rtl' : 'ltr'}
            data-catalog-open={catalog || undefined} data-quiz-open={quiz || undefined} onKeyDown={handleKey}>
            <header className="tajweed-learning-header">
                {previous && <button type="button" className="modal-standard-close" onClick={() => onNavigate(previous)} aria-label={text.back}>
                    <BackIcon size={20} aria-hidden="true" />
                </button>}
                <h2 className="modal-branded-title min-w-0 flex-1 font-bold" ref={heading} tabIndex={-1} id="tajweed-learning-heading">
                    <ModalTitleIcon icon={BookOpenText} />
                    <span>{title}</span>
                </h2>
                <AyahDialogButton language={language} label={text.close} onClick={() => onNavigate(null)} />
            </header>
            {quiz && <div className="px-4 py-2"><QuizAiNotice language={locale} /></div>}
            {pageQuiz ? <TajweedRulePractice questions={pageQuiz.questions} text={text} language={locale} />
            : quiz ? ruleLesson
                ? <TajweedRulePractice questions={ruleLesson.questions} text={text} language={locale} />
                : <IkhfaPractice text={text} />
            : <TajweedPronunciationLanguage.Provider value={language}><div className="tajweed-learning-content" key={route?.detail ?? route?.rule ?? 'catalog'} ref={lessonContent}>
                {witnesses?.rule === 'ikhfa' && <IkhfaPageWitnesses key={witnesses.page} text={text} language={locale} page={witnesses.page}
                    filter={witnesses.filter} onStartPagePractice={openPagePractice} onOpenWitness={onOpenWitness} />}
                {witnesses && isPageWitnessRule(witnesses.rule) && <RulePageWitnesses
                    key={`${witnesses.rule}:${witnesses.page}`} text={text} page={witnesses.page}
                    rule={witnesses.rule} language={locale} groups={ruleWitnessGroups}
                    filter={witnesses.filter} onStartPagePractice={openPagePractice} onOpenWitness={onOpenWitness} />}
                {surahWitnesses && <SurahWitnesses rule={surahWitnesses.rule} text={text} language={locale}
                    surah={selectedSurah} onSurahChange={setSelectedSurah} onOpenWitness={onOpenWitness} />}
                {catalog && <div className="tajweed-rule-list">
                    <div className="tajweed-lesson-language" lang={language} dir={uiText.dir}>
                        <span className="tajweed-lesson-language-label" id={`${languageId}-label`}>{uiText.language}</span>
                        <div>
                            <button type="button" ref={languageTrigger} className="tajweed-surah-select tajweed-lesson-language-trigger"
                                data-tajweed-lesson-language aria-expanded={languageOptionsOpen} aria-controls={`${languageId}-options`}
                                aria-labelledby={`${languageId}-label ${languageId}-value`}
                                onClick={() => setLanguageOptionsOpen(open => !open)}>
                                <bdi id={`${languageId}-value`} lang={locale}>{LANGUAGE_NAMES[locale]}</bdi>
                                <ChevronDown size={16} aria-hidden="true" />
                            </button>
                            <ul className="tajweed-lesson-language-options" id={`${languageId}-options`}
                                data-tajweed-lesson-language-options hidden={!languageOptionsOpen}>
                                {tajweedLearningLanguages.map(code => <li key={code}>
                                    <button type="button" data-tajweed-language-option={code} aria-pressed={locale === code}
                                        onClick={() => {
                                            setLocale(code);
                                            closeLanguageOptions();
                                        }}>
                                        <bdi lang={code}>{LANGUAGE_NAMES[code]}</bdi>
                                        {locale === code && <Check size={16} aria-hidden="true" />}
                                    </button>
                                </li>)}
                            </ul>
                        </div>
                    </div>
                    {catalogSections.map(({ color, rules }) => <div key={rules[0]} className="tajweed-rule-card">
                        {color !== null && rules.length > 1 && (
                            <h3 className="tajweed-rule-group-title">{text.colors[color][0]}</h3>
                        )}
                        <ul>
                            {rules.map(rule => <li key={rule}>
                                <button type="button" className="tajweed-rule-entry" data-lesson-rule={rule}
                                    onClick={() => openListedRule(rule)}>
                                    <TajweedColorSwatch index={color} />
                                    <span>{rule === 'silent' ? text.colors[0][0] : rule === 'stop-frame' ? text.stopFrame : ruleTitle(rule)}</span>
                                    <ForwardIcon size={16} aria-hidden="true" />
                                </button>
                            </li>)}
                        </ul>
                    </div>)}
                    {sources && <div className="tajweed-lesson-references">
                        <p className="font-bold">{dialogLabels[locale].tajweedSources}</p>
                        <ul>
                            {sources.map(source => <li key={source.url}>
                                <a href={source.url} target="_blank" rel="noopener noreferrer">{source.title}</a>
                            </li>)}
                            <li><a href="https://api-docs.quran.foundation/docs/tutorials/fonts/font-rendering/"
                                target="_blank" rel="noopener noreferrer" lang="en" dir="ltr">
                                Quran Foundation · QCF Tajweed
                            </a></li>
                        </ul>
                    </div>}
                </div>}
                {lesson && (ruleLesson ? <TajweedRuleLesson lesson={ruleLesson} language={locale} text={text}
                    onStartQuiz={() => openLessonDetail('quiz')} witnessActions={witnessActions} />
                    : <IkhfaLesson text={text} onStartQuiz={() => openLessonDetail('quiz')} witnessActions={witnessActions} />)}
            </div></TajweedPronunciationLanguage.Provider>}
        </section>
    </div>;
}
