import ModalLogo from './ModalLogo';
import React, { useState, useMemo, useEffect } from 'react';
import { X, Calculator, BookOpen, AlertCircle, ChevronRight, Check, CheckCircle2, BarChart3, Layers } from 'lucide-react';
import clsx from 'clsx';
import { SURAHS } from '../constants/surahData';
import { JUZ_BOUNDARIES, HIZB_BOUNDARIES, RUB_BOUNDARIES } from '../constants/structureBoundaries';
import { MemorizationRating } from '../types';
import { translations, Language } from '../i18n/translations';

interface VerseCalculatorModalProps {
    isOpen: boolean;
    onClose: () => void;
    currentLanguage: string;
    memorizationRatings?: any[]; // Using any[] to allow flexibility, but ideally MemorizationRating[]
}

export default function VerseCalculatorModal({ isOpen, onClose, currentLanguage, memorizationRatings = [] }: VerseCalculatorModalProps) {
    const [startSurah, setStartSurah] = useState(1);
    const [startAyah, setStartAyah] = useState(1);
    const [endSurah, setEndSurah] = useState(1);
    const [endAyah, setEndAyah] = useState(7);

    // New Feature State
    const [mode, setMode] = useState<'range' | 'structure'>('structure'); // Default to structure
    const [structureType, setStructureType] = useState<'juz' | 'hizb' | 'rub'>('juz');
    const [structureIndex, setStructureIndex] = useState(1);



    const trans = translations[currentLanguage as Language] || translations['ar'];

    const t = {
        title: trans.verseCalculatorTitle,
        startPoint: trans.startPoint,
        endPoint: trans.endPoint,
        calculate: trans.calculate,
        result: trans.verseCount,
        surah: trans.surah,
        ayah: trans.verse,
        close: trans.close,
        error: trans.invalidRange,
        modeRange: trans.modeRange,
        modeStructure: trans.modeStructure,
        typeJuz: trans.juzType,
        typeHizb: trans.hizbType,
        typeRub: trans.rubType,
        selectStructure: trans.selectStructure,
        statsTitle: trans.memorizationStatsTitle,
        good: trans.strong,
        medium: trans.medium,
        weak: trans.weak,
        unrated: trans.notRated,
    };

    // Helper to get boundary for selected structure
    const getStructureBoundary = () => {
        const index = structureIndex - 1; // 0-based
        if (structureType === 'juz') return JUZ_BOUNDARIES[index];
        if (structureType === 'hizb') return HIZB_BOUNDARIES[index];
        if (structureType === 'rub') return RUB_BOUNDARIES[index];
        return null;
    };

    // Synch range when structure changes
    useEffect(() => {
        if (mode === 'structure') {
            const boundary = getStructureBoundary();
            if (boundary) {
                setStartSurah(boundary.start.surah);
                setStartAyah(boundary.start.ayah);
                setEndSurah(boundary.end.surah);
                setEndAyah(boundary.end.ayah);
            }
        }
    }, [mode, structureType, structureIndex]);

    const calculateCount = () => {
        if (startSurah === endSurah) {
            return endAyah - startAyah + 1;
        }

        // Ensure valid surah indices
        if (!SURAHS[startSurah - 1] || !SURAHS[endSurah - 1]) return 0;

        // First surah remaining ayahs
        let count = SURAHS[startSurah - 1].ayahCount - startAyah + 1;

        // Full intermediate surahs
        for (let i = startSurah + 1; i < endSurah; i++) {
            if (SURAHS[i - 1]) {
                count += SURAHS[i - 1].ayahCount;
            }
        }

        // Last surah ayahs
        count += endAyah;

        return count;
    };

    const count = calculateCount();
    const isValid = count > 0;

    // --- Memorization Statistics Logic ---
    const stats = useMemo(() => {
        if (!isValid) return null;

        const ratingsMap = new Map();
        if (memorizationRatings && memorizationRatings.length > 0) {
            memorizationRatings.forEach((r: any) => ratingsMap.set(r.ayahId, r.rating));
        }

        let good = 0;
        let medium = 0;
        let weak = 0;
        let totalVersesReviewed = 0;

        // Iterate through all verses in the range
        let currentS = startSurah;
        let currentA = startAyah;

        // Safety check to prevent infinite loops if logic is off
        let safetyCounter = 0;
        const maxVerses = 7000; // More than Quran total

        while ((currentS < endSurah || (currentS === endSurah && currentA <= endAyah)) && safetyCounter < maxVerses) {
            const ayahId = `${currentS}-${currentA}`;
            const rating = ratingsMap.get(ayahId);

            if (rating) {
                if (rating === 'good') good++;
                else if (rating === 'medium') medium++;
                else if (rating === 'weak') weak++;
                totalVersesReviewed++;
            }

            // Move to next verse
            if (SURAHS[currentS - 1] && currentA < SURAHS[currentS - 1].ayahCount) {
                currentA++;
            } else {
                if (currentS >= 114) break; // End of Quran
                currentS++;
                currentA = 1;
            }
            safetyCounter++;
        }

        const unrated = count - totalVersesReviewed;

        return { good, medium, weak, unrated, total: count };
    }, [startSurah, startAyah, endSurah, endAyah, memorizationRatings, count, isValid]);

    // Validation for dropdowns
    const maxIndex = structureType === 'juz' ? 30 : structureType === 'hizb' ? 60 : 240;

    // Debug logging
    console.log('VerseCalculatorModal Render:', {
        isOpen,
        mode,
        isValid,
        count,
        stats,
        memorizationRatingsLength: memorizationRatings?.length
    });

    if (!isOpen) return null;

    return (
        <div className="app-modal dialog-harmonized fixed inset-0 bg-black/60 z-[110] flex items-center justify-center p-4 backdrop-blur-sm animate-in fade-in duration-200">
            <div className="bg-[var(--bg-card)] rounded-2xl shadow-2xl w-full max-w-md max-h-[90vh] flex flex-col border border-[var(--border-primary)]">
                {/* Header */}
                <div className="bg-[var(--bg-secondary)] p-4 border-b border-[var(--border-primary)] flex justify-between items-center shrink-0">
                    <div className="flex min-w-0 flex-1 items-center gap-3">
                        <ModalLogo />
                        <h2 className="min-w-0 flex-1 text-lg font-bold text-[var(--text-primary)]">{t.title}</h2>
                        <div className="bg-[var(--dialog-selected)] p-2 rounded-lg shrink-0 mx-2">
                            <Calculator size={20} className="dialog-accent" />
                        </div>
                    </div>
                    <button type="button" onClick={onClose} aria-label={trans.close} className="modal-standard-close transition-colors">
                        <X size={24} />
                    </button>
                </div>

                <div className="p-6 space-y-6 overflow-y-auto">
                    {/* Mode Toggle */}
                    <div className="flex p-1 bg-[var(--bg-secondary)] rounded-xl relative shrink-0">
                        <button
                            onClick={() => setMode('range')}
                            aria-pressed={mode === 'range'}
                            className="dialog-action dialog-selection flex-1 flex items-center justify-center gap-2 py-2 rounded-lg text-sm font-medium transition-all duration-200"
                        >
                            <BookOpen size={16} />
                            {t.modeRange}
                        </button>
                        <button
                            onClick={() => setMode('structure')}
                            aria-pressed={mode === 'structure'}
                            className="dialog-action dialog-selection flex-1 flex items-center justify-center gap-2 py-2 rounded-lg text-sm font-medium transition-all duration-200"
                        >
                            <Layers size={16} />
                            {t.modeStructure}
                        </button>
                    </div>

                    {/* Structure Controls */}
                    {mode === 'structure' && (
                        <div className="space-y-4 animate-in slide-in-from-top-2 duration-300">
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-xs font-medium dialog-muted mb-1.5">{t.selectStructure}</label>
                                    <select
                                        value={structureType}
                                        onChange={(e) => {
                                            setStructureType(e.target.value as any);
                                            setStructureIndex(1); // Reset index
                                        }}
                                        className="w-full dialog-field p-2.5 border rounded-xl text-sm"
                                    >
                                        <option value="juz">{t.typeJuz}</option>
                                        <option value="hizb">{t.typeHizb}</option>
                                        <option value="rub">{t.typeRub}</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-xs font-medium dialog-muted mb-1.5 opacity-0">#</label>
                                    <select
                                        value={structureIndex}
                                        onChange={(e) => setStructureIndex(Number(e.target.value))}
                                        className="w-full dialog-field p-2.5 border rounded-xl text-sm"
                                    >
                                        {Array.from({ length: maxIndex }, (_, i) => i + 1).map(i => (
                                            <option key={i} value={i}>{i}</option>
                                        ))}
                                    </select>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* Range Inputs (Read-only in structure mode for visual confirmation) */}
                    <div className={clsx(
                        "space-y-4 transition-all duration-300",
                        mode === 'structure' && "pointer-events-none"
                    )}>
                        {/* Wrapper for range inputs */}
                        <div className="grid grid-cols-[1fr_auto_1fr] gap-2 items-start">
                            {/* Start */}
                            <div className="space-y-2">
                                <label className="text-xs font-medium dialog-muted">{t.startPoint}</label>
                                <select
                                    value={startSurah}
                                    onChange={(e) => {
                                        const newStart = Number(e.target.value);
                                        setStartSurah(newStart);
                                        setStartAyah(1);
                                        // Auto-correct End Surah if it becomes invalid
                                        if (newStart > endSurah) {
                                            setEndSurah(newStart);
                                            setEndAyah(1); // Reset end ayah to 1 to be safe
                                        }
                                    }}
                                    className="dialog-field w-full p-2 rounded-lg border text-xs truncate"
                                >
                                    {SURAHS.map(s => (
                                        <option key={s.number} value={s.number}>
                                            {s.number}. {currentLanguage === 'ar' ? s.name : trans.surahNames[s.number - 1]}
                                        </option>
                                    ))}
                                </select>
                                <select
                                    value={startAyah}
                                    onChange={(e) => setStartAyah(Number(e.target.value))}
                                    className="dialog-field w-full p-2 rounded-lg border text-xs"
                                >
                                    {SURAHS[startSurah - 1] && Array.from({ length: SURAHS[startSurah - 1].ayahCount }, (_, i) => i + 1).map(i => (
                                        <option key={i} value={i}>{t.ayah} {i}</option>
                                    ))}
                                </select>
                            </div>

                            <div className="pt-8 dialog-muted">
                                <ChevronRight size={16} className={currentLanguage === 'ar' ? 'rotate-180' : ''} />
                            </div>

                            {/* End */}
                            <div className="space-y-2">
                                <label className="text-xs font-medium dialog-muted">{t.endPoint}</label>
                                <select
                                    value={endSurah}
                                    onChange={(e) => { setEndSurah(Number(e.target.value)); setEndAyah(1); }}
                                    className="dialog-field w-full p-2 rounded-lg border text-xs truncate"
                                >
                                    {/* Only show Surahs starting from current Start Surah */}
                                    {SURAHS.slice(startSurah - 1).map(s => (
                                        <option key={s.number} value={s.number}>
                                            {s.number}. {currentLanguage === 'ar' ? s.name : trans.surahNames[s.number - 1]}
                                        </option>
                                    ))}
                                </select>
                                <select
                                    value={endAyah}
                                    onChange={(e) => setEndAyah(Number(e.target.value))}
                                    className="dialog-field w-full p-2 rounded-lg border text-xs"
                                >
                                    {SURAHS[endSurah - 1] && Array.from({ length: SURAHS[endSurah - 1].ayahCount }, (_, i) => i + 1).map(i => (
                                        <option key={i} value={i}>{t.ayah} {i}</option>
                                    ))}
                                </select>
                            </div>
                        </div>
                    </div>

                    {/* Result Display */}
                    <div className="dialog-surface-subtle rounded-xl p-4 flex items-center justify-between border border-[var(--dialog-line)] shrink-0">
                        <div className="flex items-center gap-3">
                            {isValid ? (
                                <div className="bg-[var(--dialog-surface)] p-2 rounded-full">
                                    <Check size={20} className="dialog-status dialog-status--success" />
                                </div>
                            ) : (
                                <div className="bg-[var(--dialog-surface)] p-2 rounded-full">
                                    <AlertCircle size={20} className="dialog-status dialog-status--error" />
                                </div>
                            )}
                            <div>
                                <h3 className="text-sm font-bold dialog-heading">
                                    {isValid ? t.result : t.error}
                                </h3>
                                {isValid && SURAHS[startSurah - 1] && SURAHS[endSurah - 1] && (
                                    <p className="text-xs dialog-muted mt-0.5">
                                        {t.surah} {currentLanguage === 'ar' ? SURAHS[startSurah - 1].name : trans.surahNames[startSurah - 1]} ({startAyah}) - {currentLanguage === 'ar' ? SURAHS[endSurah - 1].name : trans.surahNames[endSurah - 1]} ({endAyah})
                                    </p>
                                )}
                            </div>
                        </div>
                        {isValid && (
                            <div className="text-2xl font-black dialog-accent">
                                {count}
                            </div>
                        )}
                    </div>

                    {/* NEW: Memorization Stats Section */}
                    {isValid && stats && (
                        <div className="pt-2 border-t border-[var(--dialog-line)]">
                            <h4 className="text-sm font-bold dialog-heading mb-3 flex items-center gap-2">
                                <BarChart3 size={16} className="dialog-accent" />
                                {t.statsTitle}
                            </h4>

                            {/* Distribution Bar */}
                            <div className="h-4 w-full bg-[var(--dialog-line)] rounded-full overflow-hidden flex mb-3 shadow-inner">
                                <div style={{ width: `${(stats.good / stats.total) * 100}%` }} className="h-full bg-[var(--dialog-chart-good)] transition-all duration-500" title={t.good} />
                                <div style={{ width: `${(stats.medium / stats.total) * 100}%` }} className="h-full bg-[var(--dialog-chart-medium)] transition-all duration-500" title={t.medium} />
                                <div style={{ width: `${(stats.weak / stats.total) * 100}%` }} className="h-full bg-[var(--dialog-chart-weak)] transition-all duration-500" title={t.weak} />
                                {/* Unrated is transparent/bg color */}
                            </div>

                            {/* Detailed Counts Grid */}
                            <div className="grid grid-cols-2 gap-2 text-xs">
                                <div className="flex items-center justify-between p-2 rounded-lg dialog-surface-subtle border border-[var(--dialog-line)]">
                                    <span className="flex items-center gap-1.5 dialog-heading">
                                        <span className="w-2 h-2 rounded-full bg-[var(--dialog-chart-good)]" /> {t.good}
                                    </span>
                                    <span className="font-bold text-[var(--dialog-rating-good)]">{stats.good}</span>
                                </div>
                                <div className="flex items-center justify-between p-2 rounded-lg dialog-surface-subtle border border-[var(--dialog-line)]">
                                    <span className="flex items-center gap-1.5 dialog-heading">
                                        <span className="w-2 h-2 rounded-full bg-[var(--dialog-chart-medium)]" /> {t.medium}
                                    </span>
                                    <span className="font-bold text-[var(--dialog-rating-medium)]">{stats.medium}</span>
                                </div>
                                <div className="flex items-center justify-between p-2 rounded-lg dialog-surface-subtle border border-[var(--dialog-line)]">
                                    <span className="flex items-center gap-1.5 dialog-heading">
                                        <span className="w-2 h-2 rounded-full bg-[var(--dialog-chart-weak)]" /> {t.weak}
                                    </span>
                                    <span className="font-bold text-[var(--dialog-danger)]">{stats.weak}</span>
                                </div>
                                <div className="flex items-center justify-between p-2 rounded-lg dialog-surface-subtle border border-[var(--dialog-line)]">
                                    <span className="flex items-center gap-1.5 dialog-heading">
                                        <span className="w-2 h-2 rounded-full bg-[var(--dialog-edge)]" /> {t.unrated}
                                    </span>
                                    <span className="font-bold dialog-muted">{stats.unrated}</span>
                                </div>
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
