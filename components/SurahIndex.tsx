import DeleteIcon from './DeleteIcon';
import React, { useState } from 'react';
import { JUZ_SECTIONS, JUZ_START_PAGES } from '../constants';
import { SURAHS } from '../constants/surahData';
import { LocationData, VerseBookmark } from '../types';
import { Translations } from '../i18n/translations';
import { X, Clock, BookOpenText } from 'lucide-react';
import clsx from 'clsx';
import ModalTitleIcon from './ModalTitleIcon';

interface SurahIndexProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectPage: (page: number) => void;
  pageBookmarks: LocationData[];
  verseBookmarks: VerseBookmark[];
  onRemovePageBookmark: (page: number) => void;
  onRemoveVerseBookmark: (id: string) => void;
  t: Translations;
  language: string;
  currentPage: number;
}

type Tab = 'surah' | 'juz' | 'bookmarks';

type SurahIndexEntry =
  | { type: 'juz'; juz: number; page: number }
  | { type: 'surah'; surah: (typeof SURAHS)[number]; page: number };

const surahsWithJuz: SurahIndexEntry[] = [];
let lastJuzAdded = 0;
SURAHS.forEach((surah, index) => {
  const previousSurahPage = index > 0 ? SURAHS[index - 1].startPage : 0;
  for (let juzIndex = lastJuzAdded; juzIndex < JUZ_START_PAGES.length; juzIndex++) {
    const page = JUZ_START_PAGES[juzIndex];
    if (page > previousSurahPage && page <= surah.startPage) {
      surahsWithJuz.push({ type: 'juz', juz: juzIndex + 1, page });
      lastJuzAdded = juzIndex + 1;
    }
  }
  surahsWithJuz.push({ type: 'surah', surah, page: surah.startPage });
});

const HISTORY_KEY = 'quran_history';

function readHistory(): LocationData[] {
  try {
    const saved = JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]');
    if (Array.isArray(saved)) {
      return saved.filter(item => item && typeof item.page === 'number' &&
        typeof item.surahName === 'string' && typeof item.juz === 'number');
    }
  } catch {
    // History may be unavailable in this browser or have invalid stored data.
  }
  return [];
}

const SurahIndex: React.FC<SurahIndexProps> = ({
  isOpen, onClose, onSelectPage,
  pageBookmarks, verseBookmarks,
  onRemovePageBookmark, onRemoveVerseBookmark, t, language,
  currentPage
}) => {
  const isRTL = t.dir === 'rtl';

  const [activeTab, setActiveTab] = useState<Tab>('surah');
  const [history, setHistory] = useState(readHistory);
  const scrollContainerRef = React.useRef<HTMLDivElement>(null);

  const recordPageVisit = React.useEffectEvent((page: number, pageLabel: string) => {
    const item: LocationData = {
      page,
      surahName: `${pageLabel} ${page}`,
      juz: 1,
      timestamp: Date.now()
    };
    const next = [item, ...history.filter(visit => visit.page !== page)].slice(0, 3);
    setHistory(next);
    try {
      localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
    } catch {
      // The current session can still show history when storage is unavailable.
    }
  });

  React.useEffect(() => {
    recordPageVisit(currentPage, t.page);
  }, [currentPage, t.page]);

  React.useEffect(() => {
    if (isOpen && (activeTab === 'surah' || activeTab === 'juz') && scrollContainerRef.current) {
      // Find the currently active surah, juz, or section item
      const scrollTimer = setTimeout(() => {
        const activeItem = scrollContainerRef.current?.querySelector('.active-index-item');
        if (activeItem) {
          activeItem.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      }, 100);
      return () => clearTimeout(scrollTimer);
    }
  }, [isOpen, activeTab, currentPage]);

  // دعم السحب الأفقي للتنقل بين التبويبات داخل الفهرس
  const touchStartRef = React.useRef<{ x: number; y: number } | null>(null);

  const handleTouchStart = (e: React.TouchEvent) => {
    const touch = e.touches[0];
    touchStartRef.current = { x: touch.clientX, y: touch.clientY };
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (!touchStartRef.current) return;
    const touch = e.changedTouches[0];
    const deltaX = touch.clientX - touchStartRef.current.x;
    const deltaY = touch.clientY - touchStartRef.current.y;
    touchStartRef.current = null;

    // تجاهل الحركات القصيرة جداً
    if (Math.abs(deltaX) < 60) return;
    // تجاهل الحركة العمودية (للتمرير داخل القائمة)
    if (Math.abs(deltaY) > Math.abs(deltaX)) return;

    const order: Tab[] = ['surah', 'juz', 'bookmarks'];
    const currentIdx = order.indexOf(activeTab);
    if (deltaX > 0) {
      // السحب إلى اليمين: التقدم للأمام (سورة ← جزء ← مرجعيات)
      if (currentIdx < order.length - 1) setActiveTab(order[currentIdx + 1]);
    } else {
      // السحب إلى اليسار: الرجوع للخلف (مرجعيات ← جزء ← سورة)
      if (currentIdx > 0) setActiveTab(order[currentIdx - 1]);
    }
  };

  if (!isOpen) return null;

  const format = isRTL ? new Intl.NumberFormat(language === 'ur' ? 'ur-PK' : language === 'fa' ? 'fa-IR' : 'ar-EG') : null;
  const toArabic = (n: number | string) => {
    if (!format) return n.toString();
    const num = typeof n === 'string' ? parseInt(n) : n;
    return isNaN(num) ? n.toString() : format.format(num);
  };

  const HizbIcon = ({ type }: { type: string }) => {
    return (
      <div className="relative w-8 h-8 rounded-full bg-[var(--bg-secondary)] overflow-hidden flex-shrink-0">
        <div className={clsx(
          "absolute inset-0 bg-[var(--dialog-accent)]",
          type === 'full' && "w-full h-full",
          type === 'quarter' && "w-1/2 h-1/2 left-1/2 top-0",
          type === 'half' && "w-1/2 h-full left-1/2",
          type === 'three-quarter' && "w-full h-full",
        )}>
          {type === 'three-quarter' && (
            <div className="absolute top-0 left-0 w-1/2 h-1/2 bg-[var(--bg-secondary)]"></div>
          )}
        </div>
      </div>
    );
  };

  const renderContent = () => {
    switch (activeTab) {
      case 'surah':

        // Find the index of the currently active item
        let activeIdx = -1;
        for (let i = surahsWithJuz.length - 1; i >= 0; i--) {
          if (surahsWithJuz[i].page <= currentPage) {
            activeIdx = i;
            break;
          }
        }

        return (
          <div ref={scrollContainerRef} className="flex-1 overflow-y-auto bg-[var(--bg-card)]">
            {surahsWithJuz.map((item, idx) => {
              const isActive = idx === activeIdx;

              if (item.type === 'juz') {
                return (
                  <button
                    key={`juz-${item.juz}`}
                    onClick={() => {
                      onSelectPage(item.page);
                      onClose();
                    }}
                    aria-current={isActive ? 'location' : undefined}
                    data-selected={isActive || undefined}
                    className={clsx(
                      "dialog-selection w-full flex items-center justify-between px-4 py-3 sticky top-0 z-10 hover:bg-[var(--dialog-pressed)] transition-colors",
                      isActive ? "bg-[var(--dialog-selected)] active-index-item" : "bg-[var(--bg-secondary)]"
                    )}
                  >
                    {/* Juz Name */}
                    <span className="dialog-heading font-bold text-base" style={{ fontFamily: "'Almarai', sans-serif" }}>{t.juz} {toArabic(item.juz)}</span>
                    {/* Page Number */}
                    <span className="dialog-muted text-sm" style={{ fontFamily: "'Almarai', sans-serif" }}>{toArabic(item.page)}</span>
                  </button>
                );
              }

              const surah = item.surah;
              return (
                <button
                  key={surah.number}
                  onClick={() => {
                    onSelectPage(surah.startPage);
                    onClose();
                  }}
                  aria-current={isActive ? 'location' : undefined}
                  data-selected={isActive || undefined}
                  className={clsx(
                    "dialog-selection w-full flex items-center justify-between px-4 py-3 border-b border-[var(--border-primary)] transition-colors group",
                    isActive ? "bg-[var(--dialog-selected)] active-index-item" : "hover:bg-[var(--dialog-pressed)]"
                  )}
                >
                  {/* Surah Number (Left) */}
                  <span className="dialog-muted flex items-center justify-center w-8 h-8 text-lg font-bold" style={{ fontFamily: "'Almarai', sans-serif" }}>
                    {toArabic(surah.number)}
                  </span>

                  {/* Surah Info (Center) */}
                  <div className={clsx("flex-1 px-4", isRTL ? "text-right" : "text-left")}>
                    <div className="text-[var(--text-primary)] font-amiri text-lg font-bold mb-0.5">
                      {(() => {
                        const sName = t.surahNames[surah.number - 1];
                        return (language === 'ar' || language === 'en') ? `${t.surahPrefix} ${sName}` : `${sName} ${t.surah}`;
                      })()}
                    </div>
                    <div className="dialog-muted text-xs font-sans">
                      {surah.revelationType} - {toArabic(surah.ayahCount)} {t.verse}
                    </div>
                  </div>

                  {/* Page Number (Right in RTL, Left in LTR) */}
                  <span className={clsx("dialog-muted text-sm w-10", isRTL ? "text-right" : "text-left")} style={{ fontFamily: "'Almarai', sans-serif" }}>
                    {toArabic(surah.startPage)}
                  </span>
                </button>
              );
            })}
          </div>
        );

      case 'juz':
        let lastJuz = 0;
        // Find active section in Juz tab
        let activeSectionIdx = -1;
        for (let i = JUZ_SECTIONS.length - 1; i >= 0; i--) {
          if (JUZ_SECTIONS[i].page <= currentPage) {
            activeSectionIdx = i;
            break;
          }
        }

        return (
          <div ref={scrollContainerRef} className="flex-1 overflow-y-auto bg-[var(--bg-card)]">
            {JUZ_SECTIONS.map((section, idx) => {
              const showJuzHeader = section.juz !== lastJuz;
              if (showJuzHeader) lastJuz = section.juz;

              const isHizbStart = section.type === 'full';
              const isActive = idx === activeSectionIdx;

              return (
                <React.Fragment key={section.id}>
                   {showJuzHeader && (
                    <div className={clsx("dialog-surface-subtle dialog-heading px-4 py-2 font-bold text-lg sticky top-0 z-10 shadow-sm", isRTL ? "text-right" : "text-left")} style={{ fontFamily: "'Almarai', sans-serif" }}>
                      {t.juz} {toArabic(section.juz)}
                    </div>
                  )}
                  <button
                    onClick={() => {
                      onSelectPage(section.page);
                      onClose();
                    }}
                     aria-current={isActive ? 'location' : undefined}
                     data-selected={isActive || undefined}
                     className={clsx(
                       "dialog-selection w-full flex items-center p-4 border-b border-[var(--border-primary)] transition-colors group",
                      isRTL && "flex-row-reverse",
                      isActive ? "bg-[var(--dialog-selected)] active-index-item" : "hover:bg-[var(--dialog-pressed)]"
                    )}
                  >
                     {/* Page Number */}
                    <div className={clsx("dialog-muted w-8 pl-2 text-sm", isRTL ? "text-left" : "text-right")} style={{ fontFamily: "'Almarai', sans-serif" }}>
                      {toArabic(section.page)}
                    </div>

                    {/* Text Content (Center) */}
                    <div className={clsx("flex-1 pr-4", isRTL ? "text-right" : "text-left")}>
                      <div className="text-[var(--text-primary)] font-amiri text-lg leading-normal mb-1 truncate">
                        {section.text}
                      </div>
                       <div className="dialog-muted text-xs font-sans">
                        {(() => {
                          const sName = t.surahNames[section.surahNum - 1] || section.surahNum;
                          return `${language === 'ar' ? t.surahPrefix : ''} ${sName}${language !== 'ar' ? ' ' + t.surah : ''}، ${t.verse} ${toArabic(section.ayahNum)}`;
                        })()}
                      </div>
                    </div>

                    {/* Icon (Right side) */}
                    <div className="ml-3 flex-shrink-0 w-10 flex justify-center">
                      {isHizbStart ? (
                        <div className="dialog-surface-subtle w-9 h-9 rounded-full border border-[var(--dialog-edge)] flex items-center justify-center text-[var(--dialog-ink)] font-bold font-sans text-lg">
                          {toArabic(section.hizb)}
                        </div>
                      ) : (
                        <HizbIcon type={section.type} />
                      )}
                    </div>
                  </button>
                </React.Fragment>
              );
            })}
          </div>
        );

      case 'bookmarks':
        return (
          <div className="flex-1 overflow-y-auto bg-[var(--bg-card)]">
            {/* 1. Last Viewed (History) */}
            {history.length > 0 && (
              <div className="mb-2">
                <div className={clsx("dialog-surface-subtle dialog-muted px-4 py-3 font-sans text-sm sticky top-0 z-10", isRTL ? "text-right" : "text-left")}>
                  {t.recentPages}
                </div>
                {history.map((item, idx) => (
                  <div key={`hist-${idx}`} className="flex items-center justify-between p-4 border-b border-[var(--border-primary)] hover:bg-[var(--bg-secondary)] transition-colors">
                    <button className="dialog-muted p-2">
                      <Clock size={18} />
                    </button>
                    <div className={clsx("flex-1 mr-4 cursor-pointer", isRTL ? "text-right" : "text-left")} onClick={() => { onSelectPage(item.page); onClose(); }}>
                      <div className="text-[var(--text-primary)] font-amiri text-xl mb-1">{item.surahName}</div>
                      <div className="dialog-muted text-sm" style={{ fontFamily: "'Almarai', sans-serif" }}>
                        {t.page} {toArabic(item.page)}، {t.juz} {toArabic(item.juz)}
                      </div>
                    </div>
                    <div className="dialog-muted text-sm ml-2 w-8 text-left" style={{ fontFamily: "'Almarai', sans-serif" }}>
                      {toArabic(item.page)}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* 2. Page Bookmarks */}
            <div className="mb-2">
              <div className={clsx("dialog-surface-subtle dialog-muted px-4 py-3 font-sans text-sm sticky top-0 z-10", isRTL ? "text-right" : "text-left")}>
                {t.pageBookmarks}
              </div>
              {pageBookmarks.length === 0 ? (
                <div className="dialog-muted text-center p-8 text-sm">{t.noPageBookmarks}</div>
              ) : (
                pageBookmarks.map((item) => (
                  <div key={`pb-${item.page}`} className="flex items-center justify-between p-4 border-b border-[var(--border-primary)] group hover:bg-[var(--bg-secondary)] transition-colors">
                    <button
                      className="dialog-action dialog-action--danger rounded-lg p-2"
                      onClick={() => onRemovePageBookmark(item.page)}
                      title={t.delete}
                      aria-label={t.delete}
                    >
                      <DeleteIcon size={18} />
                    </button>
                    <div
                      className={clsx("flex-1 mr-4 cursor-pointer", isRTL ? "text-right" : "text-left")}
                      onClick={() => { onSelectPage(item.page); onClose(); }}
                    >
                      <div className="text-[var(--text-primary)] font-amiri text-xl mb-1">{item.surahName}</div>
                      <div className="dialog-muted text-sm" style={{ fontFamily: "'Almarai', sans-serif" }}>
                        {t.page} {toArabic(item.page)}، {t.juz} {toArabic(item.juz)}
                      </div>
                    </div>
                    <div className="dialog-muted text-sm ml-2 w-8 text-left" style={{ fontFamily: "'Almarai', sans-serif" }}>
                      {toArabic(item.page)}
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* 3. Verse Bookmarks */}
            <div className="mb-2">
              <div className={clsx("dialog-surface-subtle dialog-muted px-4 py-3 font-sans text-sm sticky top-0 z-10", isRTL ? "text-right" : "text-left")}>
                {t.verseBookmarksSection}
              </div>
              {verseBookmarks.length === 0 ? (
                <div className="dialog-muted text-center p-8 text-sm">{t.noVerseBookmarks}</div>
              ) : (
                verseBookmarks.map((item) => (
                  <div key={item.id} className="flex items-center justify-between p-4 border-b border-[var(--border-primary)] group hover:bg-[var(--bg-secondary)] transition-colors">
                    {/* 1. Delete Button (Right in RTL) */}
                    <button
                      className="dialog-action dialog-action--danger rounded-lg p-2"
                      onClick={() => onRemoveVerseBookmark(item.id)}
                      title={t.delete}
                      aria-label={t.delete}
                    >
                      <DeleteIcon size={18} />
                    </button>

                    {/* 2. Content (Middle) */}
                    <div
                      className="text-right flex-1 mr-4 cursor-pointer overflow-hidden"
                      onClick={() => { onSelectPage(item.page); onClose(); }}
                    >
                      <div className={clsx("text-[var(--text-primary)] font-amiri text-xl mb-1 truncate leading-relaxed", isRTL ? "text-right" : "text-left")} dir="rtl">
                        {item.textPreview}
                      </div>
                      <div className="dialog-muted text-sm" style={{ fontFamily: "'Almarai', sans-serif" }}>
                        {item.surahName}، {t.verse} {toArabic(item.ayahNumber)}
                      </div>
                    </div>

                    {/* 3. Page Number (Left in RTL) */}
                    <div className="dialog-muted text-sm ml-2 w-8 text-left" style={{ fontFamily: "'Almarai', sans-serif" }}>
                      {toArabic(item.page)}
                    </div>
                  </div>
                ))
              )}
            </div>

          </div>
        );
    }
  };

  return (
    <div className="app-modal dialog-harmonized fixed inset-0 z-[60] bg-black/60 backdrop-blur-sm flex animate-fade-in" onClick={onClose}>
      <div
        data-reading-index
        className={clsx("modal-size-large w-full bg-[var(--bg-card)] h-full shadow-2xl flex flex-col transition-colors duration-300", isRTL ? "animate-slide-in" : "animate-slide-in-left")}
        onClick={(e) => e.stopPropagation()}
        dir={t.dir}
      >

        {/* Header */}
        <div className="sticky top-0 bg-[var(--bg-card)] z-10 border-b border-[var(--border-primary)] p-4 flex justify-between items-center shadow-sm">
          <div className="flex items-center gap-3">
            <ModalTitleIcon icon={BookOpenText} />
            <h2 className="text-xl font-bold text-[var(--text-primary)]">{t.indexTitle}</h2>
          </div>
          <button type="button" onClick={onClose} aria-label={t.close} className="modal-standard-close">
            <X size={22} />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-[var(--border-primary)] bg-[var(--bg-secondary)]">
          <button
            onClick={() => setActiveTab('surah')}
            aria-pressed={activeTab === 'surah'}
            className="dialog-selection flex-1 py-3 text-sm font-bold transition-colors relative text-[var(--dialog-ink)]"
          >
            {t.surah}
            {activeTab === 'surah' && <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-[var(--dialog-accent)]" />}
          </button>

          <button
            onClick={() => setActiveTab('juz')}
            aria-pressed={activeTab === 'juz'}
            className="dialog-selection flex-1 py-3 text-sm font-bold transition-colors relative text-[var(--dialog-ink)]"
          >
            {t.juz}
            {activeTab === 'juz' && <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-[var(--dialog-accent)]" />}
          </button>

          <button
            onClick={() => setActiveTab('bookmarks')}
            aria-pressed={activeTab === 'bookmarks'}
            className="dialog-selection flex-1 py-3 text-sm font-bold transition-colors relative text-[var(--dialog-ink)]"
          >
            {t.verseBookmarks}
            {activeTab === 'bookmarks' && <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-[var(--dialog-accent)]" />}
          </button>
        </div>

        {/* Content - منطقة استجابة السحب الأفقي بين التبويبات */}
        <div
          className="flex flex-col flex-1 overflow-hidden"
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
        >
          {renderContent()}
        </div>
      </div>
    </div>
  );
};

export default SurahIndex;
