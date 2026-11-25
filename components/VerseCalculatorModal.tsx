import ModalTitleIcon from './ModalTitleIcon';
import React, { useState, useMemo, useEffect } from 'react';
import { X, Calculator, BookOpen, AlertCircle, Check, BarChart3, Layers } from 'lucide-react';
import { SURAHS } from '../constants/surahData';
import { JUZ_BOUNDARIES, HIZB_BOUNDARIES, RUB_BOUNDARIES } from '../constants/structureBoundaries';
import { translations, Language } from '../i18n/translations';
import './verseCalculatorModal.css';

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

    const startName = currentLanguage === 'ar' ? SURAHS[startSurah - 1]?.name : trans.surahNames[startSurah - 1];
    const endName = currentLanguage === 'ar' ? SURAHS[endSurah - 1]?.name : trans.surahNames[endSurah - 1];
    const structureLabel = { juz: t.typeJuz, hizb: t.typeHizb, rub: t.typeRub }[structureType];
    const ratingCounts = stats ? [
        { label: t.good, value: stats.good, swatch: 'bg-[var(--dialog-chart-good)]', ink: 'text-[var(--dialog-rating-good)]' },
        { label: t.medium, value: stats.medium, swatch: 'bg-[var(--dialog-chart-medium)]', ink: 'text-[var(--dialog-rating-medium)]' },
        { label: t.weak, value: stats.weak, swatch: 'bg-[var(--dialog-chart-weak)]', ink: 'text-[var(--dialog-danger)]' },
        { label: t.unrated, value: stats.unrated, swatch: 'bg-[var(--dialog-edge)]', ink: 'dialog-muted' },
    ] : [];

    return (
        <div className="app-modal dialog-harmonized fixed inset-0 bg-black/60 z-[110] flex items-center justify-center p-4 backdrop-blur-sm animate-in fade-in duration-200">
            <div className="modal-size-small verse-calculator-panel w-full border border-[var(--border-primary)]"
                role="dialog" aria-modal="true" aria-label={t.title} dir={trans.dir} data-verse-calculator>
                <header className="verse-calculator-header">
                    <h2 className="modal-branded-title flex-1 min-w-0 text-lg font-bold">
                        <ModalTitleIcon icon={Calculator} />
                        <span className="min-w-0 [overflow-wrap:anywhere]">{t.title}</span>
                    </h2>
                    <button type="button" onClick={onClose} aria-label={trans.close} className="modal-standard-close">
                        <X size={22} />
                    </button>
                </header>

                <div className="verse-calculator-content">
                    <div className="verse-calculator-mode">
                        <button
                            type="button"
                            onClick={() => setMode('range')}
                            aria-pressed={mode === 'range'}
                            className="dialog-action dialog-selection rounded-lg"
                        >
                            <BookOpen size={16} />
                            {t.modeRange}
                        </button>
                        <button
                            type="button"
                            onClick={() => setMode('structure')}
                            aria-pressed={mode === 'structure'}
                            className="dialog-action dialog-selection rounded-lg"
                        >
                            <Layers size={16} />
                            {t.modeStructure}
                        </button>
                    </div>

                    <div className="verse-calculator-fields" data-verse-calculator-fields>
                        {mode === 'structure' ? (
                            <div className="verse-calculator-field-row">
                                <span className="dialog-muted">{t.selectStructure}</span>
                                <select
                                    aria-label={t.selectStructure}
                                    value={structureType}
                                    onChange={(e) => {
                                        setStructureType(e.target.value as typeof structureType);
                                        setStructureIndex(1);
                                    }}
                                    className="dialog-field rounded-lg border"
                                >
                                    <option value="juz">{t.typeJuz}</option>
                                    <option value="hizb">{t.typeHizb}</option>
                                    <option value="rub">{t.typeRub}</option>
                                </select>
                                <select
                                    aria-label={structureLabel}
                                    value={structureIndex}
                                    onChange={(e) => setStructureIndex(Number(e.target.value))}
                                    className="dialog-field rounded-lg border"
                                >
                                    {Array.from({ length: maxIndex }, (_, i) => i + 1).map(i => (
                                        <option key={i} value={i}>{i}</option>
                                    ))}
                                </select>
                            </div>
                        ) : (
                            <>
                                <div className="verse-calculator-field-row">
                                    <span className="dialog-muted">{t.startPoint}</span>
                                    <select
                                        aria-label={`${t.startPoint} · ${t.surah}`}
                                        value={startSurah}
                                        onChange={(e) => {
                                            const newStart = Number(e.target.value);
                                            setStartSurah(newStart);
                                            setStartAyah(1);
                                            if (newStart > endSurah) {
                                                setEndSurah(newStart);
                                                setEndAyah(1);
                                            }
                                        }}
                                        className="dialog-field rounded-lg border"
                                    >
                                        {SURAHS.map(s => (
                                            <option key={s.number} value={s.number}>
                                                {s.number}. {currentLanguage === 'ar' ? s.name : trans.surahNames[s.number - 1]}
                                            </option>
                                        ))}
                                    </select>
                                    <select
                                        aria-label={`${t.startPoint} · ${t.ayah}`}
                                        value={startAyah}
                                        onChange={(e) => setStartAyah(Number(e.target.value))}
                                        className="dialog-field rounded-lg border"
                                    >
                                        {Array.from({ length: SURAHS[startSurah - 1]?.ayahCount ?? 0 }, (_, i) => i + 1).map(i => (
                                            <option key={i} value={i}>{t.ayah} {i}</option>
                                        ))}
                                    </select>
                                </div>

                                <div className="verse-calculator-field-row">
                                    <span className="dialog-muted">{t.endPoint}</span>
                                    <select
                                        aria-label={`${t.endPoint} · ${t.surah}`}
                                        value={endSurah}
                                        onChange={(e) => { setEndSurah(Number(e.target.value)); setEndAyah(1); }}
                                        className="dialog-field rounded-lg border"
                                    >
                                        {SURAHS.slice(startSurah - 1).map(s => (
                                            <option key={s.number} value={s.number}>
                                                {s.number}. {currentLanguage === 'ar' ? s.name : trans.surahNames[s.number - 1]}
                                            </option>
                                        ))}
                                    </select>
                                    <select
                                        aria-label={`${t.endPoint} · ${t.ayah}`}
                                        value={endAyah}
                                        onChange={(e) => setEndAyah(Number(e.target.value))}
                                        className="dialog-field rounded-lg border"
                                    >
                                        {Array.from({ length: SURAHS[endSurah - 1]?.ayahCount ?? 0 }, (_, i) => i + 1).map(i => (
                                            <option key={i} value={i}>{t.ayah} {i}</option>
                                        ))}
                                    </select>
                                </div>
                            </>
                        )}
                    </div>

                    <div className="verse-calculator-summary">
                        <div className="verse-calculator-result dialog-surface-subtle rounded-xl border border-[var(--dialog-line)]"
                            data-verse-calculator-result>
                            <div className="verse-calculator-result-title">
                                {isValid
                                    ? <Check size={16} className="dialog-status dialog-status--success shrink-0" aria-hidden="true" />
                                    : <AlertCircle size={16} className="dialog-status dialog-status--error shrink-0" aria-hidden="true" />}
                                <h3 className="min-w-0 text-sm font-bold dialog-heading">{isValid ? t.result : t.error}</h3>
                                {isValid && <strong className="dialog-accent text-xl leading-none" aria-live="polite">{count}</strong>}
                            </div>
                            {isValid && startName && endName && (
                                <p className="dialog-muted text-xs">{t.surah} {startName} ({startAyah}) – {endName} ({endAyah})</p>
                            )}
                        </div>

                        {isValid && stats && (
                            <section className="verse-calculator-stats" data-verse-calculator-stats>
                                <h4 className="flex items-center gap-2 text-sm font-bold dialog-heading">
                                    <BarChart3 size={16} className="dialog-accent shrink-0" aria-hidden="true" />
                                    {t.statsTitle}
                                </h4>
                                <div className="verse-calculator-chart bg-[var(--dialog-line)]" aria-hidden="true">
                                    {ratingCounts.slice(0, 3).map(({ label, value, swatch }) => (
                                        <div key={swatch} style={{ width: `${value / stats.total * 100}%` }} className={swatch} title={label} />
                                    ))}
                                </div>
                                <dl className="verse-calculator-counts">
                                    {ratingCounts.map(({ label, value, swatch, ink }) => (
                                        <div key={swatch} className="verse-calculator-count dialog-surface-subtle rounded-lg border border-[var(--dialog-line)]">
                                            <dt className="dialog-heading">
                                                <span className={swatch} aria-hidden="true" />
                                                {label}
                                            </dt>
                                            <dd className={'font-bold ' + ink}>{value}</dd>
                                        </div>
                                    ))}
                                </dl>
                            </section>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}
