import { useDialogBack } from '../hooks/useDialogBack';
import DeleteIcon from './DeleteIcon';
import ModalTitleIcon from './ModalTitleIcon';
import { useWebShelfDialogPolicy } from './WebShelfDialogs';
import React, { useMemo, useState, useRef, useLayoutEffect } from 'react';
import { X, AlertTriangle, BarChart3 } from 'lucide-react';
import clsx from 'clsx';
import { MemorizationRating } from '../types';
import { SURAHS } from '../constants/surahData';
import { Translations } from '../i18n/translations';

interface MemorizationStatsProps {
    isOpen: boolean;
    onClose: () => void;
    ratings: MemorizationRating[];
    onNavigateToSurah: (surahNumber: number) => void;
    onRateSurah: (surahNumber: number) => void;
    onClearAll: () => void;
    t: Translations;
}

// Keep long translated names complete on one line without reducing normal names.
function SingleLineSurahName({ name }: { name: string }) {
    const ref = useRef<HTMLSpanElement>(null);
    useLayoutEffect(() => {
        const element = ref.current;
        if (!element) return;
        let active = true;
        const fit = () => {
            if (!active) return;
            element.style.fontSize = '18px';
            const available = element.clientWidth;
            const natural = element.scrollWidth;
            if (available > 0 && natural > available) {
                element.style.fontSize = `${18 * available / natural - 0.2}px`;
            }
        };
        fit();
        const observer = new ResizeObserver(fit);
        observer.observe(element);
        void document.fonts.ready.then(fit);
        return () => { active = false; observer.disconnect(); };
    }, [name]);
    return <span ref={ref} data-stats-surah-name className="block whitespace-nowrap leading-normal">{name}</span>;
}

export default function MemorizationStats({ isOpen, onClose, ratings, onNavigateToSurah, onRateSurah, onClearAll, t }: MemorizationStatsProps) {
    const { keepNavigationOpen } = useWebShelfDialogPolicy();
    const [showConfirm, setShowConfirm] = useState(false);

    // Calculate statistics for each Surah
    const surahStats = useMemo(() => {
        return SURAHS.map(surah => {
            const surahRatings = ratings.filter(r => {
                const [surahNum] = r.ayahId.split('-').map(Number);
                return surahNum === surah.number;
            });

            const weak = surahRatings.filter(r => r.rating === 'weak').length;
            const medium = surahRatings.filter(r => r.rating === 'medium').length;
            const good = surahRatings.filter(r => r.rating === 'good').length;
            const unrated = surah.ayahCount - (weak + medium + good);

            return {
                ...surah,
                weak,
                medium,
                good,
                unrated,
                totalRated: weak + medium + good
            };
        });
    }, [ratings]);

    useDialogBack('stats', isOpen && showConfirm, () => setShowConfirm(false));
    if (!isOpen) return null;

    const handleConfirmClear = () => {
        onClearAll();
        setShowConfirm(false);
        onClose();
    };

    // Helper to detect Arabic
    const isArabic = t.good === 'جيد';

    const toLocale = (n: number) => {
        return isArabic ? n.toLocaleString('ar-EG') : n.toString();
    };

    return (
        <div className="app-modal dialog-harmonized fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4 backdrop-blur-sm animate-in fade-in duration-200" style={{ fontFamily: "'Almarai', sans-serif" }}>
            <div className="modal-size-large bg-white dark:bg-slate-900 rounded-2xl shadow-xl overflow-hidden flex flex-col relative">

                {/* Header */}
                <div className="flex items-center justify-between p-4 border-b border-gray-200 dark:border-slate-800 dialog-surface-subtle">
                    <div className="flex items-center gap-3">
                        <ModalTitleIcon icon={BarChart3} />
                        <h2 className="text-xl font-bold text-slate-800 dark:text-slate-100">{t.memorizationStatsTitle}</h2>
                    </div>
                    <button
                        type="button" aria-label={t.close}
                        onClick={onClose}
                        className="modal-standard-close transition-colors"
                    >
                        <X size={24} />
                    </button>
                </div>

                {/* Content */}
                <div className="flex-1 overflow-y-auto p-4 dialog-surface-subtle">

                    {/* Clear All Button - Top of List */}
                    {ratings.length > 0 && (
                        <div className="mb-6">
                            <button
                                onClick={() => setShowConfirm(true)}
                                className="w-full dialog-action dialog-action--danger py-3 rounded-xl flex items-center justify-center gap-2 transition-all font-bold"
                            >
                                <DeleteIcon size={20} />
                                {t.clearAllRatings}
                            </button>
                        </div>
                    )}

                    <div className="space-y-3">
                        {surahStats.map(surah => (
                            <div
                                key={surah.number}
                                className="bg-white dark:bg-slate-900 rounded-xl p-4 border border-gray-200 dark:border-slate-800 hover:shadow-md transition-all duration-200"
                            >
                                <div className={isArabic ? "flex items-center justify-between gap-4 mb-3" : "flex flex-col items-stretch sm:flex-row sm:items-center justify-between gap-3 mb-3"}>
                                    {/* Surah Name - Clickable */}
                                    <button data-stats-navigate={surah.number}
                                        onClick={() => {
                                            onNavigateToSurah(surah.number);
                                            if (!keepNavigationOpen) onClose();
                                        }}
                                        className={clsx("font-bold text-lg dialog-heading hover:underline transition-colors", isArabic ? "text-right" : "min-w-0 flex-1 text-start")}
                                    >
                                        {isArabic ? <>
                                        <span className="dialog-accent text-sm ml-2 font-light">{toLocale(surah.number)}</span>
                                        {surah.name}
                                        <span className="text-xs dialog-muted mr-2 font-normal">({toLocale(surah.ayahCount)})</span>
                                        </> : <>
                                            <span data-stats-surah-number className="block dialog-accent text-xs font-normal mb-1">{toLocale(surah.number)}</span>
                                            <SingleLineSurahName name={t.surahNames[surah.number - 1]} />
                                            <span data-stats-ayah-count className="block text-xs dialog-muted font-normal mt-1">{toLocale(surah.ayahCount)} {t.ayahs}</span>
                                        </>}
                                    </button>

                                    {/* Statistics Badges */}
                                    <div className={isArabic ? "flex items-center gap-3" : "flex items-center gap-3 shrink-0"}>
                                        {/* Simple Stats Pill - Updated Layout - Now Clickable */}
                                        <button
                                            onClick={() => onRateSurah(surah.number)}
                                            className="flex items-center gap-4 text-xs font-bold dialog-action px-3 py-1.5 rounded-lg transition-all cursor-pointer"
                                            title={t.rateSurah}
                                            aria-label={`${t.rateSurah}. ${t.good} ${toLocale(surah.good)}. ${t.medium} ${toLocale(surah.medium)}. ${t.weak} ${toLocale(surah.weak)}. ${t.notRated} ${toLocale(surah.unrated)}`}
                                        >
                                            <span className="text-[var(--dialog-rating-good)]">{toLocale(surah.good)}</span>
                                            <span className="dialog-muted">|</span>
                                            <span className="text-[var(--dialog-rating-medium)]">{toLocale(surah.medium)}</span>
                                            <span className="dialog-muted">|</span>
                                            <span className="text-[var(--dialog-danger)]">{toLocale(surah.weak)}</span>
                                            <span className="dialog-muted">|</span>
                                            <span className="dialog-muted">{toLocale(surah.unrated)}</span>
                                        </button>
                                    </div>
                                </div>

                                {/* Progress Bar - Also Clickable for Rating */}
                                <div
                                    onClick={() => onRateSurah(surah.number)}
                                    className="h-2.5 w-full bg-[var(--dialog-line)] rounded-full overflow-hidden flex cursor-pointer hover:ring-2 hover:ring-[var(--dialog-accent)] transition-all"
                                    title={t.rateSurah}
                                >
                                    {/* Weak (Red) */}
                                    <div style={{ width: `${(surah.weak / surah.ayahCount) * 100}%` }} className="h-full bg-[var(--dialog-chart-weak)]" />
                                    {/* Medium (Yellow) */}
                                    <div style={{ width: `${(surah.medium / surah.ayahCount) * 100}%` }} className="h-full bg-[var(--dialog-chart-medium)]" />
                                    {/* Good (Green) */}
                                    <div style={{ width: `${(surah.good / surah.ayahCount) * 100}%` }} className="h-full bg-[var(--dialog-chart-good)]" />
                                    {/* Unrated (Transparent/Background) - No bar needed as background implies unrated, or we could add a gray segment if we wanted explicit visualization, but standard progress bars usually fill up. The empty space is unrated. */}
                                </div>
                            </div>
                        ))}
                    </div>
                </div>

                {/* Legend */}
                <div className="p-4 border-t border-gray-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-lg z-10">
                    <div className="flex items-center justify-center gap-6 flex-wrap text-sm font-medium">
                        <div className="flex items-center gap-2">
                            <span className="w-3 h-3 rounded-full bg-[var(--dialog-chart-good)]"></span>
                            <span className="dialog-muted">{t.good}</span>
                        </div>
                        <div className="flex items-center gap-2">
                            <span className="w-3 h-3 rounded-full bg-[var(--dialog-chart-medium)]"></span>
                            <span className="dialog-muted">{t.medium}</span>
                        </div>
                        <div className="flex items-center gap-2">
                            <span className="w-3 h-3 rounded-full bg-[var(--dialog-chart-weak)]"></span>
                            <span className="dialog-muted">{t.weak}</span>
                        </div>
                        <div className="flex items-center gap-2">
                            <span className="w-3 h-3 rounded-full bg-[var(--dialog-line)]"></span>
                            <span className="dialog-muted">{t.notRated}</span>
                        </div>
                    </div>
                </div>

            </div>
                {/* Confirmation Modal Overlay */}
                {showConfirm && (
                    <div className="app-modal dialog-harmonized fixed inset-0 z-50 flex animate-in fade-in duration-200">
                        <div role="alertdialog" aria-modal="true" aria-labelledby="stats-clear-title" className="modal-size-small bg-white dark:bg-slate-800 p-6 rounded-2xl shadow-2xl border border-gray-200 dark:border-slate-700 animate-in zoom-in-95">
                            <div className="flex justify-end">
                                <button type="button" className="modal-standard-close" aria-label={t.close} onClick={() => setShowConfirm(false)}><X aria-hidden="true" /></button>
                            </div>
                            <div className="flex flex-col items-center text-center">
                                <div className="w-16 h-16 dialog-surface-subtle rounded-full flex items-center justify-center mb-4">
                                    <AlertTriangle size={32} className="dialog-status dialog-status--error" />
                                </div>
                                <h3 id="stats-clear-title" className="text-xl font-bold text-slate-800 dark:text-white mb-2">
                                    {t.confirmClearTitle}
                                </h3>
                                <p className="dialog-muted mb-6">
                                    {t.confirmClearMessage}
                                </p>
                                <div className="flex gap-3 w-full">
                                    <button
                                        onClick={handleConfirmClear}
                                        className="flex-1 dialog-action dialog-action--danger py-3 rounded-xl font-bold transition-colors"
                                    >
                                        {t.confirmYes}
                                    </button>
                                    <button
                                        onClick={() => setShowConfirm(false)}
                                        className="flex-1 dialog-action py-3 rounded-xl font-bold transition-colors"
                                    >
                                        {t.cancel}
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                )}
        </div>
    );
}
