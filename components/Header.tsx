import React, { useState, useRef, useEffect } from 'react';
import { BUTTON_CONFIGS } from '../constants';
import { ViewMode } from '../types';
import { Translations } from '../i18n/translations';
import { readingPracticeModeLabel, readingPracticeOptions } from './readingPracticeOptions';
import clsx from 'clsx';
import { ChevronDown, HelpCircle } from 'lucide-react';

import { useFeedback } from '../contexts/FeedbackContext';
import BetaBadge from './BetaBadge';

interface HeaderProps {
  currentMode: ViewMode;
  setMode: (mode: ViewMode, state?: number) => void;
  toggleState: number;
  isVisible: boolean;
  onInteraction: () => void;
  onMouseEnter?: () => void;
  onMouseLeave?: () => void;
  t: Translations;
  isRTL?: boolean;
}

const Header: React.FC<HeaderProps> = ({ currentMode, setMode, toggleState, isVisible, onInteraction, onMouseEnter, onMouseLeave, t, isRTL = false }) => {
  const [showDifficultHint, setShowDifficultHint] = useState(false);
  const [openDropdown, setOpenDropdown] = useState<ViewMode | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const { openFeedback } = useFeedback();

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      // @ts-ignore - Prevent closing during tour
      if (window.__tourDropdownLock) return;

      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpenDropdown(null);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);

    // GLOBAL TOUR HELPER: Allow TourManager to open dropdowns reliably
    // @ts-ignore
    window.openTourDropdown = (mode: string) => {
      console.log('[Tour] openTourDropdown called with:', mode);
      // @ts-ignore - Set lock to prevent immediate close
      window.__tourDropdownLock = true;
      // Cast string to ViewMode
      setOpenDropdown(mode as ViewMode);
      console.log('[Tour] setOpenDropdown called, new value:', mode);
      // Release lock after a short delay
      setTimeout(() => {
        // @ts-ignore
        window.__tourDropdownLock = false;
        console.log('[Tour] Lock released');
      }, 500);
    };

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      // @ts-ignore
      delete window.openTourDropdown;
      // @ts-ignore
      delete window.__tourDropdownLock;
    }
  }, []);

  const handleButtonClick = (mode: ViewMode) => {
    onInteraction(); // Trigger audio close via App-level interaction handler
    if (mode === ViewMode.SHOW_ALL) {
      setMode(mode);
      setOpenDropdown(null);
      return;
    }
    setShowDifficultHint(false);
    setOpenDropdown(openDropdown === mode ? null : mode);
  };

  const handleOptionClick = (mode: ViewMode, state: number) => {
    setMode(mode, state);
    setOpenDropdown(null);
  };

  const renderDropdown = (mode: ViewMode) => {
    const options = readingPracticeOptions(mode, t);
    if (!options.length) return null;

    return (
      <div
        id={`tour-dropdown-${mode}`}
        className="gap-1.5 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-card)] p-1.5 shadow-2xl duration-200 absolute inset-x-0 top-16 z-[100000005] mt-1 flex flex-col animate-in fade-in slide-in-from-top-2 bg-opacity-95 backdrop-blur-sm"
      >
        {options.map((opt) => (
          <div key={opt.state} className="relative min-w-0">
            <button
              type="button"
              onClick={() => handleOptionClick(mode, opt.state)}
              aria-label={opt.label}
              className={clsx(
                'flex h-16 w-full flex-col items-center justify-center rounded-lg p-1 transition-all duration-200',
                currentMode === mode && toggleState === opt.state
                  ? 'text-amber-600 dark:text-amber-500 scale-105'
                  : 'text-amber-800 dark:text-slate-300 hover:text-amber-600 dark:hover:text-amber-400'
              )}
            >
              {opt.color ? (
                <div className={clsx('h-6 w-6 rounded-full shadow-sm ring-2 ring-white/20', opt.color)} />
              ) : (
                <>
                  {opt.icon && <opt.icon size={16} className="mb-1 opacity-80" />}
                  <span className="text-center font-bold leading-tight text-[8px]">
                    {opt.label}
                  </span>
                </>
              )}
            </button>
            {mode === ViewMode.HIDE_RANDOM_WORDS && opt.state === 2 && (
              <>
                <button type="button" aria-label={t.wordReview.difficultWordsHelpLabel} aria-expanded={showDifficultHint} onClick={() => setShowDifficultHint(value => !value)} className="absolute end-0 top-0 p-1 text-amber-700 dark:text-amber-400"><HelpCircle size={12} /></button>
                {showDifficultHint && (
                  <p role="status" className="w-44 max-w-[70vw] rounded-lg border border-[var(--border-primary)] bg-[var(--bg-card)] p-2 text-xs" dir={t.dir}>
                    {t.wordReview.difficultWordsHelp}
                  </p>
                )}
              </>
            )}
          </div>
        ))}
      </div>
    );
  };

  return (
    <div
      ref={containerRef}
      id="mushaf-controls-header"
      className={clsx(
        "fixed top-0 left-0 right-0 z-50 bg-[var(--bg-card)] shadow-md border-b border-[var(--border-primary)] transition-all duration-500 ease-in-out",
        isRTL ? "lg:left-20" : "lg:right-20",
        isVisible ? "translate-y-0 opacity-100" : "-translate-y-full opacity-0"
      )}
      onTouchStart={onInteraction}
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
    >
      <div className="mx-auto max-w-4xl grid grid-cols-6 gap-1 p-2">
        <div className={clsx("absolute top-1/2 -translate-y-1/2 hidden lg:block", isRTL ? "right-4" : "left-4")}>
          <BetaBadge onClick={() => openFeedback('bug_tech')} />
        </div>
        <div className={clsx("lg:hidden absolute top-2 z-50", isRTL ? "right-2" : "left-2")}>
          <BetaBadge className="scale-75 origin-top-left" onClick={() => openFeedback('bug_tech')} />
        </div>

        {BUTTON_CONFIGS.map((config) => {
          const isActive = currentMode === config.mode;
          const isOpen = openDropdown === config.mode;
          const Icon = config.icon;
          const options = readingPracticeOptions(config.mode, t);

          return (
            <div
              key={config.mode}
              id={`tour-wrapper-${config.mode}`}
              className="relative flex flex-col"
            >
              <button
                id={`tour-btn-${config.mode}`}
                type="button"
                onClick={() => handleButtonClick(config.mode)}
                className={clsx(
                  "relative flex h-16 w-full flex-col items-center justify-center rounded-lg p-2 transition-all duration-300",
                  isActive
                    ? "text-amber-600 dark:text-amber-500 scale-105"
                    : "text-amber-800 dark:text-slate-300 hover:text-amber-600 dark:hover:text-amber-400 group"
                )}
              >
                <Icon size={18} className={clsx("mb-1 transition-transform", !isActive && "group-hover:scale-110")} />
                <span className="text-[10px] font-bold leading-tight text-center">
                  {readingPracticeModeLabel(config.mode, t)}
                </span>
                {options.length > 0 && <ChevronDown size={10} className={clsx("transition-transform", isOpen && "rotate-180")} />}
              </button>

              {isOpen && renderDropdown(config.mode)}
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default Header;
