import { ArrowLeft, ArrowRight, BookOpenText, ChevronDown, Palette, Square, Volume2 } from 'lucide-react';
import { useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react';
import { useTajweedLessonAudio } from '../hooks/useTajweedLessonAudio';
import { ikhfaLetters, tajweedLearningText, type TajweedLearningText } from '../i18n/tajweedLearningText';
import AyahDialogButton from './AyahDialogButton';
import IkhfaPractice from './IkhfaPractice';
import ModalTitleIcon from './ModalTitleIcon';
import TajweedLessonExcerpt from './TajweedLessonExcerpt';
import './tajweedLearningSheet.css';

const swatches = [
    ['#a5a5a5', '#999999'], ['#ce9e00', '#ffc1e0'], ['#ff7b00', '#ff8e3b'],
    ['#f40000', '#ff5e8e'], ['#b50000', '#e30000'], ['#09b000', '#26b55d'],
    ['#2fadff', '#00deff'], ['#3f48e6', '#3c84d5'],
] as const;
const greenIndex = 5;
// Use the page-matched QCF V2 glyphs for the marks the Unicode fallback cannot draw.
// Keep the original Arabic text alongside each glyph for assistive technologies.
const withinWord = [{ text: 'أَندَادٗا', glyph: '\uFCAD' }];
const acrossWords = [{ text: 'مِن', glyph: '\uFC93' }, { text: 'قَبۡلِكُمۡ', glyph: '\uFC94' }];
const listeningWords = [
    { text: 'دِينٗاۚ', glyph: '\uFC75\uFC76', className: 'tajweed-example-mark' },
    { text: 'فَمَنِ', glyph: '\uFC77', className: 'tajweed-example-next' },
    { text: 'ٱضۡطُرَّ', glyph: '\uFC78', className: 'tajweed-example-after' },
];
export type TajweedLearningScreen = 'guide' | 'catalog' | 'green' | 'ikhfa-guide' | 'ikhfa-catalog';

export const tajweedLearningBack: Record<TajweedLearningScreen, TajweedLearningScreen | null> = {
    guide: null,
    catalog: null,
    green: 'guide',
    'ikhfa-guide': 'green',
    'ikhfa-catalog': 'catalog',
};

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

function IkhfaLesson({ text }: { text: TajweedLearningText }) {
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
        <IkhfaPractice text={text} />
    </div>;
}

export default function TajweedLearningSheet({ screen, language, onNavigate }: {
    screen: TajweedLearningScreen;
    language: string;
    onNavigate: (screen: TajweedLearningScreen | null) => void;
}) {
    const text = tajweedLearningText(language);
    const ar = language === 'ar';
    const BackIcon = ar ? ArrowRight : ArrowLeft;
    const previous = tajweedLearningBack[screen];
    const dialog = useRef<HTMLElement>(null);
    const heading = useRef<HTMLHeadingElement>(null);
    const lesson = screen === 'ikhfa-guide' || screen === 'ikhfa-catalog';
    const title = lesson ? text.ikhfa : text[screen as 'guide' | 'green' | 'catalog'];
    const ruleTitle = <>{text.ikhfa}{!ar && <> <bdi lang="ar">الإخفاء الحقيقي</bdi></>}</>;

    useLayoutEffect(() => {
        heading.current?.focus({ preventScroll: true });
    }, [screen]);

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

    return <div className="app-modal tajweed-learning-backdrop fixed inset-0 z-50 flex" onClick={event => {
        if (event.target === event.currentTarget) onNavigate(null);
    }}>
        <section className="tajweed-learning-sheet" ref={dialog} role="dialog" aria-modal="true"
            aria-labelledby="tajweed-learning-heading" lang={ar ? 'ar' : 'en'} dir={ar ? 'rtl' : 'ltr'} onKeyDown={handleKey}>
            <header className="tajweed-learning-header">
                {previous && <button type="button" className="modal-standard-close" onClick={() => onNavigate(previous)} aria-label={text.back}>
                    <BackIcon size={20} aria-hidden="true" />
                </button>}
                <h2 className="modal-branded-title min-w-0 flex-1 font-bold" ref={heading} tabIndex={-1} id="tajweed-learning-heading">
                    <ModalTitleIcon icon={screen === 'guide' ? Palette : BookOpenText} />
                    <span>{lesson ? ruleTitle : title}</span>
                </h2>
                <AyahDialogButton language={language} label={text.close} onClick={() => onNavigate(null)} />
            </header>
            <div className="tajweed-learning-content" key={screen}>
                {screen === 'guide' && <ul className="tajweed-color-guide">
                    {text.colors.map(([name, description], index) => <li key={name} className="tajweed-color-row" data-green={index === greenIndex}>
                        <span className="tajweed-swatch" aria-hidden="true" style={{ backgroundColor: `light-dark(${swatches[index][0]}, ${swatches[index][1]})` }} />
                        <div>
                            <h3 className="font-bold">{name}</h3>
                            <p className="tajweed-learning-secondary">{description}</p>
                            {index === greenIndex && <button type="button" className="tajweed-learning-button"
                                onClick={() => onNavigate('green')}>{text.rules}</button>}
                        </div>
                    </li>)}
                    <li className="tajweed-color-row">
                        <span className="tajweed-swatch tajweed-frame" aria-hidden="true" />
                        <div><h3 className="font-bold">{text.stopFrame}</h3><p className="tajweed-learning-secondary">{text.stopFrameInfo}</p></div>
                    </li>
                </ul>}
                {(screen === 'green' || screen === 'catalog') && <div className="tajweed-rule-list">
                    {screen === 'green' && <div><h3 className="font-bold">{text.shared}</h3><p className="tajweed-learning-secondary">{text.choose}</p></div>}
                    <button type="button" className="tajweed-learning-button tajweed-rule-entry"
                        onClick={() => onNavigate(screen === 'green' ? 'ikhfa-guide' : 'ikhfa-catalog')}>{ruleTitle}</button>
                    {screen === 'green' && <details>
                        <summary>{text.ghunnah}<ChevronDown size={17} aria-hidden="true" /></summary>
                        <p className="tajweed-learning-secondary">{text.ghunnahInfo}</p>
                    </details>}
                </div>}
                {lesson && <IkhfaLesson text={text} />}
            </div>
        </section>
    </div>;
}
