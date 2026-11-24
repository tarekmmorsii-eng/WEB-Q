import { useEffect, useRef, useState } from 'react';
import {
    AlignLeft, AlignRight, BookOpen, Check, ChevronLeft, ChevronRight, CircleHelp,
    Eye, Shuffle, WholeWord,
} from 'lucide-react';
import type { Translations } from '../i18n/translations';
import { ViewMode } from '../types';
import { ReadingControlsBackButton } from './UnifiedReadingControls';
import { readingPracticeModeLabel, readingPracticeOptions } from './readingPracticeOptions';
import './readingPracticePanel.css';

interface ReadingPracticePanelProps {
    currentMode: ViewMode;
    toggleState: number;
    t: Translations;
    practiceLabel: string;
    isRTL: boolean;
    onSelect: (mode: ViewMode, specificState?: number) => void;
    onBack: () => void;
}

const practiceCards = [
    { mode: ViewMode.HIDE_ALL_AYAHS, icon: BookOpen },
    { mode: ViewMode.HIDE_RANDOM_AYAHS, icon: Shuffle },
    { mode: ViewMode.HIDE_RANDOM_WORDS, icon: WholeWord },
    { mode: ViewMode.TOGGLE_FIRST_WORD, icon: AlignRight },
    { mode: ViewMode.TOGGLE_LAST_WORD, icon: AlignLeft },
] as const;

export default function ReadingPracticePanel({
    currentMode, toggleState, t, practiceLabel, isRTL, onSelect, onBack,
}: ReadingPracticePanelProps) {
    const [openMode, setOpenMode] = useState<ViewMode | null>(null);
    const [showDifficultHelp, setShowDifficultHelp] = useState(false);
    const headingRef = useRef<HTMLHeadingElement>(null);
    const NextIcon = isRTL ? ChevronLeft : ChevronRight;
    const categoryLabel = (mode: ViewMode) => {
        if (mode === ViewMode.TOGGLE_FIRST_WORD) return t.hideFirstWord;
        if (mode === ViewMode.TOGGLE_LAST_WORD) return t.hideLastWord;
        return readingPracticeModeLabel(mode, t);
    };

    useEffect(() => {
        const heading = headingRef.current;
        const scroller = heading?.closest('.unified-reading-controls-content');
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
        <section className="reading-practice-panel" data-reading-practice-panel="true" aria-labelledby="reading-practice-title">
            <header className="reading-practice-heading">
                <ReadingControlsBackButton label={t.previous} isRTL={isRTL} onBack={handleBack} />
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

            {openMode === null ? (
                <div className="reading-practice-catalogue">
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
