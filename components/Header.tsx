import React, { useState, useRef, useEffect } from 'react';
import { BUTTON_CONFIGS } from '../constants';
import { ViewMode } from '../types';
import { Translations } from '../i18n/translations';
import clsx from 'clsx';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Type,
  Octagon,
  Shuffle,
  AlertCircle,
  CheckCircle2,
  HelpCircle,
  Eye,
  EyeOff,
  Files,
  Layout,
  AlignLeft,
  AlignRight,
  Split,
  WholeWord
} from 'lucide-react';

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
  placement?: 'top' | 'bottom';
  onBack?: () => void;
}

const Header: React.FC<HeaderProps> = ({ currentMode, setMode, toggleState, isVisible, onInteraction, onMouseEnter, onMouseLeave, t, isRTL = false, placement = 'top', onBack }) => {
  const isBottom = placement === 'bottom';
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

  const getSubOptions = (mode: ViewMode) => {
    switch (mode) {
      case ViewMode.TOGGLE_LAST_WORD:
        return [
          { label: t.hideLastWord, state: 0, icon: AlignLeft },
          { label: t.showLastWord, state: 1, icon: AlignLeft },
        ];
      case ViewMode.TOGGLE_FIRST_WORD:
        return [
          { label: t.hideFirstWord, state: 0, icon: AlignRight },
          { label: t.showFirstWord, state: 1, icon: AlignRight },
        ];
      case ViewMode.HIDE_RANDOM_WORDS:
        return [
          { label: t.hideRandomWords, state: 0, icon: Shuffle },
          { label: t.allWords, state: 1, icon: WholeWord },
          { label: t.wordReview.difficultWords, state: 2, icon: WholeWord },
        ];
      case ViewMode.HIDE_RANDOM_AYAHS:
        return [
          { label: t.hideRandomAyahs, state: 0, icon: Shuffle },
          { label: t.weak, state: 1, color: 'bg-red-500' },
          { label: t.medium, state: 2, color: 'bg-yellow-500' },
          { label: t.good, state: 3, color: 'bg-green-500' },
          { label: t.notMemorizedAyahsHidden, state: 4, icon: HelpCircle },
        ];
      case ViewMode.HIDE_ALL_AYAHS:
        return [
          { label: t.ayahs, state: 0, icon: Files },
          { label: t.stopSignsLabel, state: 1, icon: Octagon },
        ];
      default:
        return [];
    }
  };

  const handleButtonClick = (mode: ViewMode) => {
    onInteraction(); // Trigger audio close via App-level interaction handler
    if (mode === ViewMode.SHOW_ALL) {
      if (isBottom) setMode(mode, 0);
      else setMode(mode);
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

  const handleBack = () => {
    setOpenDropdown(null);
    onBack?.();
  };

  const renderDropdown = (mode: ViewMode) => {
    const options = getSubOptions(mode);
    if (!options.length) return null;

    return (
      <div
        id={`tour-dropdown-${mode}`}
        className={clsx(
          'gap-1.5 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-card)] p-1.5 shadow-2xl duration-200',
          isBottom
            ? 'mx-auto mb-1 grid max-w-4xl grid-cols-2 sm:grid-cols-3'
            : 'absolute inset-x-0 top-16 z-[100000005] mt-1 flex flex-col animate-in fade-in slide-in-from-top-2 bg-opacity-95 backdrop-blur-sm'
        )}
      >
        {options.map((opt) => (
          <div key={opt.state} className="relative min-w-0">
            <button
              type="button"
              onClick={() => handleOptionClick(mode, opt.state)}
              aria-label={opt.label}
              className={clsx(
                'flex w-full flex-col items-center justify-center rounded-lg transition-all duration-200',
                isBottom ? 'min-h-11 p-1.5' : 'h-16 p-1',
                currentMode === mode && toggleState === opt.state
                  ? clsx('text-amber-600 dark:text-amber-500', !isBottom && 'scale-105')
                  : 'text-amber-800 dark:text-slate-300 hover:text-amber-600 dark:hover:text-amber-400'
              )}
            >
              {opt.color ? (
                <>
                  <div className={clsx('rounded-full shadow-sm ring-2 ring-white/20', isBottom ? 'mb-1 h-3 w-3' : 'h-6 w-6', opt.color)} />
                  {isBottom && <span className="text-xs font-bold">{opt.label}</span>}
                </>
              ) : (
                <>
                  {opt.icon && <opt.icon size={16} className="mb-1 opacity-80" />}
                  <span className={clsx('text-center font-bold leading-tight', isBottom ? 'max-w-full break-words text-xs' : 'text-[8px]')}>
                    {opt.label}
                  </span>
                </>
              )}
            </button>
            {mode === ViewMode.HIDE_RANDOM_WORDS && opt.state === 2 && (
              <>
                <button type="button" aria-label={t.wordReview.difficultWordsHelpLabel} aria-expanded={showDifficultHint} onClick={() => setShowDifficultHint(value => !value)} className="absolute end-0 top-0 p-1 text-amber-700 dark:text-amber-400"><HelpCircle size={12} /></button>
                {showDifficultHint && (
                  <p role="status" className={clsx('rounded-lg border border-[var(--border-primary)] bg-[var(--bg-card)] p-2 text-xs', !isBottom && 'w-44 max-w-[70vw]')} dir={t.dir}>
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
      id={isBottom ? 'mushaf-controls-bottom' : 'mushaf-controls-header'}
      className={isBottom ? 'w-full' : clsx(
        "fixed top-0 left-0 right-0 z-50 bg-[var(--bg-card)] shadow-md border-b border-[var(--border-primary)] transition-all duration-500 ease-in-out",
        isRTL ? "lg:left-20" : "lg:right-20",
        isVisible ? "translate-y-0 opacity-100" : "-translate-y-full opacity-0"
      )}
      hidden={isBottom && !isVisible}
      onTouchStart={onInteraction}
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
    >
      {isBottom && openDropdown && renderDropdown(openDropdown)}
      <div className={clsx('mx-auto max-w-4xl', isBottom ? 'flex items-stretch gap-0.5' : 'grid grid-cols-6 gap-1 p-2')}>
        {!isBottom && (
          <>
            <div className={clsx("absolute top-1/2 -translate-y-1/2 hidden lg:block", isRTL ? "right-4" : "left-4")}>
              <BetaBadge onClick={() => openFeedback('bug_tech')} />
            </div>
            <div className={clsx("lg:hidden absolute top-2 z-50", isRTL ? "right-2" : "left-2")}>
              <BetaBadge className="scale-75 origin-top-left" onClick={() => openFeedback('bug_tech')} />
            </div>
          </>
        )}

        {isBottom && onBack && (
          <button
            id="reading-controls-back"
            type="button"
            aria-label={t.previous}
            onClick={handleBack}
            className="flex w-10 shrink-0 items-center justify-center rounded-lg text-[var(--text-primary)]"
          >
            {isRTL ? <ChevronRight size={19} aria-hidden="true" /> : <ChevronLeft size={19} aria-hidden="true" />}
          </button>
        )}

        {BUTTON_CONFIGS.map((config) => {
          const isActive = currentMode === config.mode;
          const isOpen = openDropdown === config.mode;
          const canRestore = isBottom && config.mode === ViewMode.SHOW_ALL && currentMode !== ViewMode.SHOW_ALL;
          const Icon = config.icon;
          const options = getSubOptions(config.mode);

          return (
            <div
              key={config.mode}
              id={`tour-wrapper-${config.mode}`}
              className={isBottom ? 'flex min-w-0 flex-1 flex-col' : 'relative flex flex-col'}
            >
              <button
                id={`tour-btn-${config.mode}`}
                type="button"
                onClick={() => handleButtonClick(config.mode)}
                aria-expanded={isBottom && options.length > 0 ? isOpen : undefined}
                aria-controls={isBottom && isOpen && options.length > 0 ? `tour-dropdown-${config.mode}` : undefined}
                className={clsx(
                  "relative flex flex-col items-center justify-center rounded-lg transition-all duration-300 w-full",
                  isBottom ? 'min-h-12 px-0.5 py-1' : 'h-16 p-2',
                  canRestore && 'bg-[var(--bg-secondary)]',
                  isActive
                    ? clsx("text-amber-600 dark:text-amber-500", !isBottom && 'scale-105')
                    : "text-amber-800 dark:text-slate-300 hover:text-amber-600 dark:hover:text-amber-400 group"
                )}
              >
                <Icon size={18} className={clsx("mb-1 transition-transform", !isActive && "group-hover:scale-110")} />
                <span className={clsx('text-[10px] font-bold leading-tight text-center', isBottom && 'max-w-full break-words')}>
                  {config.mode === ViewMode.SHOW_ALL ? t.showAll :
                    config.mode === ViewMode.HIDE_ALL_AYAHS ? t.hideAll :
                      config.mode === ViewMode.HIDE_RANDOM_AYAHS ? t.hideAyahs :
                        config.mode === ViewMode.HIDE_RANDOM_WORDS ? t.hideWords :
                          config.mode === ViewMode.TOGGLE_FIRST_WORD ? t.toggleFirstWord :
                            t.toggleLastWord}
                </span>
                {options.length > 0 && <ChevronDown size={10} className={clsx("transition-transform", isOpen && "rotate-180")} />}
              </button>

              {!isBottom && isOpen && renderDropdown(config.mode)}
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default Header;
