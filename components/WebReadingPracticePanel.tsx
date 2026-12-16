import { useEffect, useRef, useState } from 'react';
import {
    AlignLeft, AlignRight, BookOpen, Check, ChevronLeft, ChevronRight, CircleHelp,
    Eye, FileText, Layers, LocateFixed, RotateCcw, Shuffle, WholeWord, X,
} from 'lucide-react';
import type { Language, Translations } from '../i18n/translations';
import { practiceQuizPresets, type QuizScope } from '../services/mutashabihatPractice';
import quizText from '../i18n/mutashabihatPracticeText.json';
import { ViewMode } from '../types';
import { readingPracticeModeLabel, readingPracticeOptions } from './readingPracticeOptions';
import { readingControlsText } from '../i18n/readingControlsText';
import './readingPracticePanel.css';

export type QuizChoice = 'locate' | 'review' | QuizScope;
export type ReadingPracticeTab = 'hide' | 'similarities';

interface ReadingPracticePanelProps {
    currentMode: ViewMode;
    toggleState: number;
    t: Translations;
    practiceLabel: string;
    language: Language;
    isRTL: boolean;
    onSelect: (mode: ViewMode, specificState?: number) => void;
    onBack: () => void;
    quiz?: {
        tab: ReadingPracticeTab;
        onSelectTab: (tab: ReadingPracticeTab) => void;
        onOpen: (choice: QuizChoice) => void;
    };
}

const practiceCards = [
    { mode: ViewMode.HIDE_ALL_AYAHS, icon: BookOpen },
    { mode: ViewMode.HIDE_RANDOM_AYAHS, icon: Shuffle },
    { mode: ViewMode.HIDE_RANDOM_WORDS, icon: WholeWord },
    { mode: ViewMode.TOGGLE_FIRST_WORD, icon: AlignRight },
    { mode: ViewMode.TOGGLE_LAST_WORD, icon: AlignLeft },
] as const;

export default function ReadingPracticePanel({
    currentMode, toggleState, t, practiceLabel, language, isRTL, onSelect, onBack, quiz,
}: ReadingPracticePanelProps) {
    const [openMode, setOpenMode] = useState<ViewMode | null>(null);
    const activeTab = quiz?.tab ?? 'hide';
    const [showDifficultHelp, setShowDifficultHelp] = useState(false);
    const headingRef = useRef<HTMLHeadingElement>(null);
    const NextIcon = isRTL ? ChevronLeft : ChevronRight;
    const BackIcon = isRTL ? ChevronRight : ChevronLeft;
    const quizMenu = (quizText[language] ?? quizText.en).menu;
    const categoryLabel = (mode: ViewMode) => {
        if (mode === ViewMode.TOGGLE_FIRST_WORD) return t.hideFirstWord;
        if (mode === ViewMode.TOGGLE_LAST_WORD) return t.hideLastWord;
        return readingPracticeModeLabel(mode, t);
    };

    useEffect(() => {
        const heading = headingRef.current;
        const scroller = heading?.closest('.web-quiz-menu-scroll');
        if (scroller) scroller.scrollTop = 0;
        heading?.focus({ preventScroll: true });
    }, [openMode]);

    const handleBack = () => {
        if (openMode === null) {
            onBack();
            return;
        }
        setShowDifficultHelp(false);
        setOpenMode(null);
    };

    return (
        <section className="reading-practice-panel" data-reading-practice-panel="true" aria-labelledby="reading-practice-title" onKeyDown={event => {
            if (event.key === "Escape" && openMode !== null) { event.stopPropagation(); handleBack(); }
        }}>
            <header className="reading-practice-heading">
                <button type="button" className="modal-standard-close" aria-label={t.close} onClick={quiz ? onBack : handleBack}>
                    <X size={22} aria-hidden="true" />
                </button>
                <div className="reading-practice-heading-text">
                    {openMode !== null && <span className="reading-practice-context">{practiceLabel}</span>}
                    <h2 ref={headingRef} id="reading-practice-title" tabIndex={-1}>
                        {openMode === null ? practiceLabel : categoryLabel(openMode)}
                    </h2>
                </div>
                {currentMode !== ViewMode.SHOW_ALL && (
                    <button type="button" className="reading-practice-reset" data-reading-action="show-all"
                        onClick={() => onSelect(ViewMode.SHOW_ALL, 0)}>
                        <Eye size={17} aria-hidden="true" />
                        <span>{t.showAll}</span>
                    </button>
                )}
            </header>

            {quiz && openMode === null && (
                <div role="tablist" aria-label={practiceLabel} className="reading-practice-tabs" onKeyDown={event => {
                    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
                    event.preventDefault();
                    const next = event.key === 'Home' ? 'hide' : event.key === 'End' || activeTab === 'hide' ? 'similarities' : 'hide';
                    quiz.onSelectTab(next);
                    event.currentTarget.querySelector<HTMLElement>('[data-practice-tab="' + next + '"]')?.focus();
                }}>
                    {(['hide', 'similarities'] as const).map(tab => (
                        <button key={tab} id={'reading-practice-tab-' + tab} type="button" role="tab" data-practice-tab={tab}
                            aria-selected={activeTab === tab} aria-controls={'reading-practice-' + tab} tabIndex={activeTab === tab ? 0 : -1}
                            onClick={() => quiz.onSelectTab(tab)}>{quizMenu[tab]}</button>
                    ))}
                </div>
            )}

            {quiz && activeTab === 'similarities' ? (
                <div id="reading-practice-similarities" role="tabpanel" aria-labelledby="reading-practice-tab-similarities"
                    className="reading-practice-quiz-list">
                    {[
                        { id: 'locate' as const, label: quizMenu.locate, icon: LocateFixed },
                        { id: 'review' as const, label: quizMenu.review, icon: RotateCcw },
                        ...practiceQuizPresets.map(preset => ({
                            id: preset.scope, label: quizMenu[preset.scope],
                            icon: preset.scope === 'page' ? FileText : preset.scope === 'surah' ? BookOpen : Layers,
                        })),
                    ].map(({ id, label, icon: Icon }) => (
                        <button key={id} type="button" className="reading-practice-card reading-practice-quiz-card"
                            data-open-mutashabihat-quiz="practice" data-quiz-preset={id} data-web-practice-scope={id}
                            onClick={() => quiz.onOpen(id)}>
                            <span className="reading-practice-card-icon" aria-hidden="true"><Icon size={17} /></span>
                            <span className="reading-practice-card-body"><span className="reading-practice-card-label">{label}</span></span>
                            <NextIcon size={16} className="reading-practice-card-arrow" aria-hidden="true" />
                        </button>
                    ))}
                </div>
            ) : openMode === null ? (
                <div id={quiz ? 'reading-practice-hide' : undefined} role={quiz ? 'tabpanel' : undefined}
                    aria-labelledby={quiz ? 'reading-practice-tab-hide' : undefined} className="reading-practice-catalogue">
                    {practiceCards.map(({ mode, icon: Icon }) => (
                        <button key={mode} type="button" id={`tour-btn-${mode}`}
                            className="reading-practice-card" data-practice-featured={mode === ViewMode.HIDE_ALL_AYAHS || undefined}
                            aria-current={currentMode === mode ? 'true' : undefined}
                            onClick={() => setOpenMode(mode)}>
                            <span className="reading-practice-card-icon"><Icon size={20} aria-hidden="true" /></span>
                            <span className="reading-practice-card-body">
                                <span className="reading-practice-card-label">{categoryLabel(mode)}</span>
                                {mode === ViewMode.HIDE_ALL_AYAHS && (
                                    <span className="reading-practice-context">{t.ayahs} · {t.stopSignsLabel}</span>
                                )}
                            </span>
                            {currentMode === mode ? <Check size={17} className="reading-practice-card-arrow" aria-hidden="true" /> :
                                <NextIcon size={16} className="reading-practice-card-arrow" aria-hidden="true" />}
                        </button>
                    ))}
                </div>
            ) : (
                <div id={`tour-dropdown-${openMode}`} className="reading-practice-options">
                    {quiz && <button type="button" className="reading-practice-reset justify-self-start" onClick={handleBack}>
                        <BackIcon size={17} aria-hidden="true" />
                        <span>{readingControlsText(language).changePractice}</span>
                    </button>}
                    {readingPracticeOptions(openMode, t).map(({ label, state, icon: Icon, color }) => {
                        const selected = currentMode === openMode && toggleState === state;
                        const difficultWords = openMode === ViewMode.HIDE_RANDOM_WORDS && state === 2;

                        return (
                            <div key={state} className="reading-practice-option" data-practice-selected={selected || undefined}>
                                <button type="button" className="reading-practice-choice" data-practice-option={state}
                                    aria-pressed={selected} onClick={() => onSelect(openMode, state)}>
                                    <span className="reading-practice-option-icon" aria-hidden="true">
                                        {Icon ? <Icon size={18} /> : <span className={`reading-practice-rating ${color}`} />}
                                    </span>
                                    <span>{label}</span>
                                    {selected && <Check size={17} className="reading-practice-card-arrow" aria-hidden="true" />}
                                </button>
                                {difficultWords && (
                                    <>
                                        <span className="reading-practice-help-wrap">
                                            <button type="button" className="reading-practice-help"
                                                aria-label={t.wordReview.difficultWordsHelpLabel} aria-expanded={showDifficultHelp}
                                                aria-controls={showDifficultHelp ? 'reading-practice-difficult-help' : undefined}
                                                onClick={() => setShowDifficultHelp(value => !value)}>
                                                <CircleHelp size={18} aria-hidden="true" />
                                            </button>
                                        </span>
                                        {showDifficultHelp && (
                                            <p id="reading-practice-difficult-help" className="reading-practice-help-text" role="status">
                                                {t.wordReview.difficultWordsHelp}
                                            </p>
                                        )}
                                    </>
                                )}
                            </div>
                        );
                    })}
                </div>
            )}
        </section>
    );
}
