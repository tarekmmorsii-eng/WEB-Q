import { ArrowLeft, ArrowRight, BookOpenText, ChevronDown, ChevronLeft, ChevronRight, Minus, Palette, Square, Volume2, X } from 'lucide-react';
import { useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react';
import { useTajweedLessonAudio } from '../hooks/useTajweedLessonAudio';
import { tajweedAridLesson } from '../i18n/tajweedAridLesson';
import { tajweedConsonantLessons } from '../i18n/tajweedConsonantLessons';
import { ikhfaLetters, tajweedLearningText, type TajweedLearningText } from '../i18n/tajweedLearningText';
import { tajweedLeenLesson } from '../i18n/tajweedLeenLesson';
import { tajweedMaddLessons } from '../i18n/tajweedMaddLessons';
import { tajweedReadingMarkLessons } from '../i18n/tajweedReadingMarkLessons';
import AyahDialogButton from './AyahDialogButton';
import IkhfaPractice, { TajweedRulePractice } from './IkhfaPractice';
import { ikhfaQuizExamples } from './ikhfaQuizExamples';
import ModalTitleIcon from './ModalTitleIcon';
import TajweedLessonExcerpt from './TajweedLessonExcerpt';
import TajweedRuleLesson from './TajweedRuleLesson';
import './tajweedLearningSheet.css';

const swatches = [
    ['#a5a5a5', '#999999'], ['#ce9e00', '#ffc1e0'], ['#ff7b00', '#ff8e3b'],
    ['#f40000', '#ff5e8e'], ['#b50000', '#e30000'], ['#09b000', '#26b55d'],
    ['#2fadff', '#00deff'], ['#3f48e6', '#3c84d5'],
] as const;
const ruleLessons = {
    ...tajweedReadingMarkLessons, ...tajweedMaddLessons, ...tajweedConsonantLessons,
    arid: tajweedAridLesson, leen: tajweedLeenLesson,
};
type Rule = 'ikhfa' | keyof typeof ruleLessons;
const groupRules = {
    orange: ['arid', 'leen'],
    red: ['connected', 'separated', 'silah-kubra'],
    green: ['ikhfa', 'ghunnah'],
} as const satisfies Record<string, readonly Rule[]>;
type RuleGroup = keyof typeof groupRules;
type Origin = 'guide' | 'catalog' | RuleGroup;
const colorRules = ['silent', 'natural', 'orange', 'red', 'necessary', 'green', 'qalqalah', 'tafkhim'] as const;
function isRuleGroup(section: string): section is RuleGroup {
    return Object.hasOwn(groupRules, section);
}
const catalogSections: readonly { id: string; color: number | null; rules: readonly Rule[] }[] = [
    ...colorRules.map((rule, index) => ({
        id: rule,
        color: index,
        rules: isRuleGroup(rule) ? groupRules[rule] : [rule],
    })),
    { id: 'stop-frame', color: null, rules: ['stop-frame'] },
];

function TajweedColorSwatch({ index }: { index: number | null }) {
    if (index === null) return <span className="tajweed-swatch tajweed-frame" aria-hidden="true" />;
    const [light, dark] = swatches[index];
    return <span className="tajweed-swatch" aria-hidden="true" style={{ backgroundColor: `light-dark(${light}, ${dark})` }} />;
}

export function TajweedGuideDock({ text, onExpand, onClose }: {
    text: TajweedLearningText;
    onExpand: () => void;
    onClose: () => void;
}) {
    return <section className="tajweed-guide-dock" aria-label={text.guide} data-tajweed-guide-dock>
        <button
            type="button"
            className="tajweed-guide-dock-open"
            data-tajweed-guide-expand
            aria-label={text.expandGuide}
            aria-haspopup="dialog"
            onClick={onExpand}
        />
        <ul className="tajweed-guide-dock-colors">
            {text.colors.map(([name, , short], index) => <li key={name}>
                <TajweedColorSwatch index={index} />
                <span>{short}</span>
            </li>)}
        </ul>
        <button type="button" className="tajweed-guide-dock-close" data-tajweed-guide-close aria-label={text.close} onClick={onClose}>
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
type LessonRoute = { rule: Rule; origin: Origin; quiz?: true };
export type TajweedLearningScreen = Origin | LessonRoute;

export function tajweedLearningBack(screen: TajweedLearningScreen): TajweedLearningScreen | null {
    if (typeof screen === 'string') return isRuleGroup(screen) ? 'guide' : null;
    if (!screen.quiz) return screen.origin;
    return { rule: screen.rule, origin: screen.origin };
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

function IkhfaLesson({ text, onStartQuiz }: { text: TajweedLearningText; onStartQuiz: () => void }) {
    const { playback, listen, stop } = useTajweedLessonAudio();
    const [mode, setMode] = useState<'join' | 'stop'>('join');
    const playing = playback === 'loading' || playback === 'playing';
    const silentNunExamples = [
        { title: text.withinWord, reference: text.withinRef, words: withinWord, letter: 'د', explanation: text.withinWhy },
        { title: text.acrossWords, reference: text.acrossRef, words: acrossWords, letter: 'ق', explanation: text.acrossWhy },
    ];

    return <div className="tajweed-lesson">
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

export default function TajweedLearningSheet({ screen, language, onNavigate, onMinimizeGuide }: {
    screen: TajweedLearningScreen;
    language: string;
    onNavigate: (screen: TajweedLearningScreen | null) => void;
    onMinimizeGuide: () => void;
}) {
    const text = tajweedLearningText(language);
    const locale = language === 'ar' ? 'ar' : 'en';
    const ar = locale === 'ar';
    const BackIcon = ar ? ArrowRight : ArrowLeft;
    const ForwardIcon = ar ? ChevronLeft : ChevronRight;
    const previous = tajweedLearningBack(screen);
    const dialog = useRef<HTMLElement>(null);
    const heading = useRef<HTMLHeadingElement>(null);
    const lessonContent = useRef<HTMLDivElement>(null);
    const lessonScroll = useRef<number | null>(null);
    const listReturn = useRef<{ origin: Origin; rule: Rule; scrollTop: number } | null>(null);
    const route = typeof screen !== 'string' ? screen : null;
    const catalog = screen === 'catalog';
    const sections = catalog ? catalogSections
        : typeof screen === 'string' && isRuleGroup(screen) ? catalogSections.filter(section => section.id === screen) : null;
    const quiz = route?.quiz === true;
    const lesson = route && !quiz;
    const ruleLesson = route && route.rule !== 'ikhfa' ? ruleLessons[route.rule] : null;
    function ruleTitle(rule: Rule) {
        return rule === 'ikhfa' ? <>{text.ikhfa}{!ar && <> <bdi lang="ar">الإخفاء الحقيقي</bdi></>}</>
            : ruleLessons[rule].title[locale];
    }
    const title = typeof screen === 'string' ? text[screen]
        : quiz ? text.practice : ruleTitle(screen.rule);

    function openListedRule(rule: Rule, origin: Origin) {
        listReturn.current = { rule, origin, scrollTop: lessonContent.current?.scrollTop ?? 0 };
        onNavigate({ rule, origin });
    }

    function startQuiz() {
        if (!route) return;
        lessonScroll.current = lessonContent.current?.scrollTop ?? null;
        onNavigate({ ...route, quiz: true });
    }

    useLayoutEffect(() => {
        if (quiz) return;
        const content = lessonContent.current;
        if (lesson && content && lessonScroll.current !== null) {
            content.scrollTop = lessonScroll.current;
            lessonScroll.current = null;
            content.querySelector<HTMLButtonElement>('[data-start-quiz]')?.focus({ preventScroll: true });
            return;
        }
        const returnTo = listReturn.current;
        if (content && returnTo?.origin === screen) {
            content.scrollTop = returnTo.scrollTop;
            listReturn.current = null;
            const entry = content.querySelector<HTMLButtonElement>(`[data-lesson-rule="${returnTo.rule}"]`);
            if (entry) {
                entry.focus({ preventScroll: true });
                return;
            }
        }
        heading.current?.focus({ preventScroll: true });
    }, [screen, lesson, quiz]);

    function handleKey(event: KeyboardEvent<HTMLElement>) {
        if (event.key === 'Escape') {
            event.stopPropagation();
            onNavigate(previous);
        }
        if (event.key !== 'Tab') return;
        const controls = Array.from(dialog.current?.querySelectorAll<HTMLElement>('button:not(:disabled), summary') ?? []);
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

    return <div className="app-modal tajweed-learning-backdrop fixed inset-0 z-50 flex"
        data-catalog-open={catalog || undefined} data-quiz-open={quiz || undefined} onClick={event => {
        if (event.target === event.currentTarget) onNavigate(null);
    }}>
        <section className="tajweed-learning-sheet" ref={dialog} role="dialog" aria-modal="true"
            aria-labelledby="tajweed-learning-heading" lang={ar ? 'ar' : 'en'} dir={ar ? 'rtl' : 'ltr'}
            data-catalog-open={catalog || undefined} data-quiz-open={quiz || undefined} onKeyDown={handleKey}>
            <header className="tajweed-learning-header">
                {previous && <button type="button" className="modal-standard-close" onClick={() => onNavigate(previous)} aria-label={text.back}>
                    <BackIcon size={20} aria-hidden="true" />
                </button>}
                <h2 className="modal-branded-title min-w-0 flex-1 font-bold" ref={heading} tabIndex={-1} id="tajweed-learning-heading">
                    <ModalTitleIcon icon={screen === 'guide' ? Palette : BookOpenText} />
                    <span>{title}</span>
                </h2>
                {screen === 'guide' && <button type="button" className="tajweed-learning-button tajweed-guide-minimize"
                    onClick={onMinimizeGuide}>
                    <Minus size={16} aria-hidden="true" /> {text.minimizeGuide}
                </button>}
                <AyahDialogButton language={language} label={text.close} onClick={() => onNavigate(null)} />
            </header>
            {quiz ? ruleLesson
                ? <TajweedRulePractice questions={ruleLesson.questions} text={text} language={locale} />
                : <IkhfaPractice text={text} />
            : <div className="tajweed-learning-content" key={route?.rule ?? String(screen)} ref={lessonContent}>
                {screen === 'guide' && <ul className="tajweed-color-guide">
                    {colorRules.map((rule, index) => {
                        const [name, description] = text.colors[index];
                        const group = isRuleGroup(rule);
                        const explain = group ? text.rules : text.lesson.explain;
                        return <li key={rule} className="tajweed-color-row" data-green={rule === 'green'}>
                            <TajweedColorSwatch index={index} />
                            <div>
                                <h3 className="font-bold">{name}</h3>
                                <p className="tajweed-learning-secondary">{description}</p>
                                <button type="button" className="tajweed-learning-button" data-guide-rule={rule}
                                    aria-label={`${explain} · ${name}`}
                                    onClick={() => onNavigate(group ? rule : { rule, origin: 'guide' })}>
                                    {explain}
                                </button>
                            </div>
                        </li>;
                    })}
                    <li className="tajweed-color-row">
                        <TajweedColorSwatch index={null} />
                        <div>
                            <h3 className="font-bold">{text.stopFrame}</h3>
                            <p className="tajweed-learning-secondary">{text.stopFrameInfo}</p>
                            <button type="button" className="tajweed-learning-button" data-guide-rule="stop-frame"
                                aria-label={`${text.lesson.explain} · ${text.stopFrame}`}
                                onClick={() => onNavigate({ rule: 'stop-frame', origin: 'guide' })}>{text.lesson.explain}</button>
                        </div>
                    </li>
                </ul>}
                {sections && typeof screen === 'string' && <div className="tajweed-rule-list">
                    {sections.map(({ id, color, rules }) => <div key={id} className="tajweed-rule-card">
                        {catalog && color !== null && rules.length > 1 && (
                            <h3 className="tajweed-rule-group-title">{text.colors[color][0]}</h3>
                        )}
                        <ul>
                            {rules.map(rule => <li key={rule}>
                                <button type="button" className="tajweed-rule-entry" data-lesson-rule={rule}
                                    onClick={() => openListedRule(rule, screen)}>
                                    <TajweedColorSwatch index={color} />
                                    <span>{rule === 'silent' ? text.colors[0][0] : rule === 'stop-frame' ? text.stopFrame : ruleTitle(rule)}</span>
                                    <ForwardIcon size={16} aria-hidden="true" />
                                </button>
                            </li>)}
                        </ul>
                    </div>)}
                </div>}
                {lesson && (ruleLesson ? <TajweedRuleLesson lesson={ruleLesson} language={locale} text={text} onStartQuiz={startQuiz} />
                    : <IkhfaLesson text={text} onStartQuiz={startQuiz} />)}
            </div>}
        </section>
    </div>;
}
