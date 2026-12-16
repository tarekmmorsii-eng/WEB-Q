import ModalTitleIcon from './ModalTitleIcon';
import React, { useState } from 'react';
import { X, BarChart3, ThumbsUp as GoodIcon, ThumbsDown as WeakIcon } from 'lucide-react';
import clsx from 'clsx';
import { translations, Language } from '../i18n/translations';
import { SURAHS } from '../constants/surahData';
import { useWebShelfDialogPolicy } from './WebShelfDialogs';

interface SurahRatingModalProps {
    isOpen: boolean;
    onboardingPreview?: boolean;
    onClose: () => void;
    surahNumber: number;
    currentRating: 'weak' | 'medium' | 'good' | null;
    onRate: (rating: 'weak' | 'medium' | 'good' | null) => void;
    onRateAyah: (surahNumber: number, ayahNumber: number, rating: 'weak' | 'medium' | 'good' | null) => void;
    ayahCount: number;
    language: string;
}

export default function SurahRatingModal({
    isOpen,
    onboardingPreview,
    onClose,
    surahNumber,
    currentRating,
    onRate,
    onRateAyah,
    ayahCount,
    language
}: SurahRatingModalProps) {
    const { docked } = useWebShelfDialogPolicy();
    if (!isOpen) return null;

    const t = translations[language as Language] || translations['ar'];
    const isArabic = language === 'ar';
    const surahInfo = SURAHS.find(s => s.number === surahNumber);
    const surahName = isArabic ? (surahInfo ? surahInfo.name : 'غير معروفة') : (t.surahNames[surahNumber - 1] || 'Unknown');

    // State for ayah range rating
    const [fromAyah, setFromAyah] = useState<number>(1);
    const [toAyah, setToAyah] = useState<number>(ayahCount);
    const [rangeRating, setRangeRating] = useState<'weak' | 'medium' | 'good' | null>(null);
    const [errorMessage, setErrorMessage] = useState<string>('');

    const handleBackdropClick = (e: React.MouseEvent) => {
        if (e.target === e.currentTarget) {
            onClose();
        }
    };

    const handleRate = (rating: 'weak' | 'medium' | 'good') => {
        // Toggle logic: if clicking the current rating, clear it (null)
        if (currentRating === rating) {
            onRate(null);
        } else {
            onRate(rating);
        }
        if (!docked) setTimeout(onClose, 300);
    };

    const handleApplyRangeRating = () => {
        // Validation
        if (!rangeRating) {
            setErrorMessage(t.pleaseSelectRating);
            return;
        }
        if (fromAyah < 1 || fromAyah > ayahCount) {
            setErrorMessage(t.ayahNumberBetween.replace('{count}', ayahCount.toString()));
            return;
        }
        if (toAyah < 1 || toAyah > ayahCount) {
            setErrorMessage(t.ayahNumberBetween.replace('{count}', ayahCount.toString()));
            return;
        }
        if (fromAyah > toAyah) {
            setErrorMessage(t.startMustBeLess);
            return;
        }

        // Clear error
        setErrorMessage('');

        // Apply rating to all ayahs in range
        for (let i = fromAyah; i <= toAyah; i++) {
            onRateAyah(surahNumber, i, rangeRating);
        }

        // Reset and show success
        setRangeRating(null);

        // Don't close modal, just reset the range rating selection
    };

    return (
        <div
            className="app-modal dialog-harmonized fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in duration-200"
            onClick={handleBackdropClick}
            style={{ fontFamily: "'Almarai', sans-serif" }}
        >
            <div
                data-reading-onboarding-surah-menu={onboardingPreview || undefined}
                className="modal-size-small w-full rounded-xl shadow-xl border border-[var(--border-primary)] p-3 relative animate-in zoom-in-95 duration-200 bg-[var(--bg-card)]"
            >
                {/* Header */}
                <div className="text-center mb-3">
                    <div className="flex items-center justify-between gap-2 mb-1">
                        <h2 className="modal-branded-title flex-1 text-base font-bold text-[var(--text-primary)]">
                            <ModalTitleIcon icon={BarChart3} />
                            {isArabic ? `تقييم سورة ${surahName}` : `${t.rateSurah} ${surahName}`}
                        </h2>
                        <button type="button" onClick={onClose} aria-label={t.close} className="modal-standard-close">
                            <X size={22} />
                        </button>
                    </div>
                    <p className="dialog-muted text-[10px]">
                        {t.rateEntireSurah}
                    </p>
                </div>

                {/* Rating Buttons */}
                <div className="flex justify-between items-center gap-2 mb-3 px-1">
                    {/* Weak */}
                    <div className="flex flex-col items-center gap-1">
                        <button
                            type="button"
                            onClick={() => handleRate('weak')}
                            data-rating="weak"
                            aria-label={t.weak}
                            aria-pressed={currentRating === 'weak'}
                            className={clsx("dialog-rating w-10 h-10 rounded-full flex items-center justify-center transition-all border-2", currentRating === 'weak' && "scale-110")}
                        >
                            <WeakIcon
                                className={clsx(
                                    "transition-transform",
                                    currentRating === 'weak' && "scale-110"
                                )}
                                size={16}
                                strokeWidth={2}
                                fill="currentColor"
                            />
                        </button>
                        <span className="dialog-rating-label text-[10px] font-bold" aria-hidden="true">
                            {t.weak}
                        </span>
                    </div>

                    {/* Medium */}
                    <div className="flex flex-col items-center gap-1">
                        <button
                            type="button"
                            onClick={() => handleRate('medium')}
                            data-rating="medium"
                            aria-label={t.medium}
                            aria-pressed={currentRating === 'medium'}
                            className={clsx("dialog-rating w-10 h-10 rounded-full flex items-center justify-center transition-all border-2", currentRating === 'medium' && "scale-110")}
                        >
                            <span className={clsx("text-base transition-transform grayscale-0", currentRating === 'medium' && "scale-110")}>👌</span>
                        </button>
                        <span className="dialog-rating-label text-[10px] font-bold" aria-hidden="true">
                            {t.medium}
                        </span>
                    </div>

                    {/* Good */}
                    <div className="flex flex-col items-center gap-1">
                        <button
                            type="button"
                            onClick={() => handleRate('good')}
                            data-rating="good"
                            aria-label={t.good}
                            aria-pressed={currentRating === 'good'}
                            className={clsx("dialog-rating w-10 h-10 rounded-full flex items-center justify-center transition-all border-2", currentRating === 'good' && "scale-110")}
                        >
                            <GoodIcon
                                className={clsx(
                                    "transition-transform",
                                    currentRating === 'good' && "scale-110"
                                )}
                                size={16}
                                strokeWidth={2}
                                fill="currentColor"
                            />
                        </button>
                        <span className="dialog-rating-label text-[10px] font-bold" aria-hidden="true">
                            {t.good}
                        </span>
                    </div>
                </div>

                {/* Divider */}
                <div className="border-t border-[var(--border-primary)] my-3"></div>

                {/* Ayah Range Rating Section */}
                <div className="mb-2">
                    <h3 className="text-xs font-bold text-[var(--text-primary)] mb-1.5 text-center">
                        {t.rateRange}
                    </h3>
                    <p className="dialog-muted text-[9px] mb-2 text-center">
                        {t.rateMultipleAyahs}
                    </p>

                    {/* Input Fields */}
                    <div className="flex gap-2 mb-2 justify-center items-center">
                        <div className="flex flex-col items-center">
                            <label className="dialog-muted text-[9px] mb-0.5">{t.fromAyah}</label>
                            <input
                                type="number"
                                min="1"
                                max={ayahCount}
                                aria-label={t.fromAyah}
                                value={fromAyah}
                                onChange={(e) => setFromAyah(parseInt(e.target.value) || 1)}
                                onFocus={(e) => e.target.select()}
                                className="dialog-field w-14 px-1 py-1 border rounded-md text-center text-xs"
                            />
                        </div>
                        <span className="dialog-muted mt-3 text-xs">←</span>
                        <div className="flex flex-col items-center">
                            <label className="dialog-muted text-[9px] mb-0.5">{t.toAyah}</label>
                            <input
                                type="number"
                                min="1"
                                max={ayahCount}
                                aria-label={t.toAyah}
                                value={toAyah}
                                onChange={(e) => setToAyah(parseInt(e.target.value) || ayahCount)}
                                onFocus={(e) => e.target.select()}
                                className="dialog-field w-14 px-1 py-1 border rounded-md text-center text-xs"
                            />
                        </div>
                    </div>

                    {/* Range Rating Buttons */}
                    <div className="flex justify-center items-center gap-2 mb-2">
                        <button
                            type="button"
                            onClick={() => setRangeRating('weak')}
                            data-rating="weak"
                            aria-label={t.weak}
                            aria-pressed={rangeRating === 'weak'}
                            className={clsx("dialog-rating w-8 h-8 rounded-full flex items-center justify-center transition-all border-2", rangeRating === 'weak' && "scale-110")}
                        >
                            <WeakIcon size={12} strokeWidth={2} fill="currentColor" />
                        </button>
                        <button
                            type="button"
                            onClick={() => setRangeRating('medium')}
                            data-rating="medium"
                            aria-label={t.medium}
                            aria-pressed={rangeRating === 'medium'}
                            className={clsx("dialog-rating w-8 h-8 rounded-full flex items-center justify-center transition-all border-2", rangeRating === 'medium' && "scale-110")}
                        >
                            <span className="text-xs">👌</span>
                        </button>
                        <button
                            type="button"
                            onClick={() => setRangeRating('good')}
                            data-rating="good"
                            aria-label={t.good}
                            aria-pressed={rangeRating === 'good'}
                            className={clsx("dialog-rating w-8 h-8 rounded-full flex items-center justify-center transition-all border-2", rangeRating === 'good' && "scale-110")}
                        >
                            <GoodIcon size={12} strokeWidth={2} fill="currentColor" />
                        </button>
                    </div>

                    {/* Apply Button */}
                    <button
                        type="button"
                        onClick={handleApplyRangeRating}
                        disabled={!rangeRating}
                        className={clsx("dialog-action w-full py-1.5 rounded-md font-medium text-[10px] disabled:cursor-not-allowed disabled:opacity-60", rangeRating && "dialog-action--primary")}
                    >
                        {t.applyRating}
                    </button>

                    {/* Error Message */}
                    {errorMessage && (
                        <p className="dialog-status dialog-status--error text-[9px] mt-1 text-center">{errorMessage}</p>
                    )}
                </div>
            </div>
        </div>
    );
}
