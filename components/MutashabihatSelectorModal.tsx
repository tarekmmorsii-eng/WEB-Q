import ModalLogo from './ModalLogo';
import SettingsDialogIcon from './SettingsDialogIcon';
import React, { useId, useState } from 'react';
import { X, Search, Layers } from 'lucide-react';
import clsx from 'clsx';
import { SURAHS } from '../constants/surahData';
import { getSurahName } from '../utils/quranHelpers';
import { translations, Language } from '../i18n/translations';
import { formatNumber } from '../utils/quranUtils';

interface MutashabihatSelectorModalProps {
    fromSettings?: boolean;
    isOpen: boolean;
    onClose: () => void;
    onSelect: (surahNumber: number, ayahNumber: number) => void;
    language: string;
    lockedSurah?: number; // Force this surah only
    excludedSurah?: number; // Hide this surah
}

export default function MutashabihatSelectorModal({
    isOpen,
    onClose,
    onSelect,
    language,
    lockedSurah,
    excludedSurah,
    fromSettings
}: MutashabihatSelectorModalProps) {
    const [selectedSurah, setSelectedSurah] = useState<number>(lockedSurah || 1);
    const [selectedAyah, setSelectedAyah] = useState<number>(1);
    const [searchQuery, setSearchQuery] = useState('');
    const surahFieldId = useId();
    const ayahFieldId = useId();

    // Update selected surah if locked changes
    React.useEffect(() => {
        if (lockedSurah) setSelectedSurah(lockedSurah);
    }, [lockedSurah]);

    const t = translations[language as Language] || translations.ar;
    const isArabic = language === 'ar';

    if (!isOpen) return null;

    const filteredSurahs = SURAHS.filter(s => {
        // Apply locked filter
        if (lockedSurah && s.number !== lockedSurah) return false;
        // Apply excluded filter
        if (excludedSurah && s.number === excludedSurah) return false;

        return s.name.includes(searchQuery) ||
            s.number.toString() === searchQuery;
    });

    const surah = SURAHS.find(s => s.number === selectedSurah);
    const ayahCount = surah?.ayahCount || 0;
    const invalidAyah = selectedAyah > ayahCount || selectedAyah < 1;
    const ayahErrorId = `${ayahFieldId}-error`;

    return (
        <div className="app-modal dialog-harmonized fixed inset-0 z-[60] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4" dir={t.dir}>
            <div className="bg-[var(--bg-card)] w-full max-w-md rounded-2xl shadow-2xl overflow-hidden border border-[var(--border-primary)]">
                <div className="modal-standard-header border-b border-[var(--border-primary)]">
                    <h3 className="modal-branded-title font-bold text-lg">{fromSettings ? <SettingsDialogIcon icon={Layers} /> : <ModalLogo />}{t.addSimilarAyah}</h3>
                    <button type="button" onClick={onClose} className="modal-standard-close ms-auto" aria-label={t.close}>
                        <X size={20} />
                    </button>
                </div>

                <div className="p-6">
                    {/* Surah Selection */}
                    <div className="mb-4">
                        <label htmlFor={surahFieldId} className="block text-sm font-bold text-[var(--text-primary)] mb-2">
                            {t.selectSurah}
                        </label>
                        <div className="relative mb-2">
                            <Search size={16} aria-hidden="true" className="dialog-muted absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                            <input
                                type="text"
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                placeholder={t.searchSurah}
                                aria-label={t.searchSurah}
                                className="dialog-surface-subtle w-full ps-10 pe-4 py-2 border border-[var(--border-primary)] rounded-xl text-sm text-[var(--text-primary)]"
                            />
                        </div>
                        <select
                            id={surahFieldId}
                            value={selectedSurah}
                            onChange={(e) => {
                                setSelectedSurah(Number(e.target.value));
                                setSelectedAyah(1);
                            }}
                            className="dialog-surface-subtle w-full p-3 border border-[var(--border-primary)] rounded-xl font-sans text-[var(--text-primary)]"
                            size={5}
                        >
                            {filteredSurahs.map(s => (
                                <option key={s.number} value={s.number}>
                                    {formatNumber(s.number, language)}. {t.surahNames[s.number - 1]}
                                </option>
                            ))}
                        </select>
                    </div>

                    {/* Ayah Selection */}
                    <div className="mb-6">
                        <label htmlFor={ayahFieldId} className="block text-sm font-bold text-[var(--text-primary)] mb-2">
                            {t.ayahNumber} ({formatNumber(1, language)}-{formatNumber(ayahCount, language)})
                        </label>
                        <input
                            id={ayahFieldId}
                            type="number"
                            min={1}
                            max={ayahCount}
                            value={selectedAyah}
                            onChange={(e) => {
                                const val = Number(e.target.value);
                                setSelectedAyah(val);
                            }}
                            aria-invalid={invalidAyah}
                            aria-describedby={invalidAyah ? ayahErrorId : undefined}
                            className={clsx("dialog-surface-subtle w-full p-3 text-[var(--text-primary)] rounded-xl border",
                                invalidAyah ? "border-[var(--dialog-danger)]" : "border-[var(--border-primary)]")}
                        />
                        {invalidAyah && (
                            <p id={ayahErrorId} className="text-[var(--dialog-danger)] text-xs mt-1 px-1">
                                {t.ayahRangeError.replace('{max}', formatNumber(ayahCount, language))}
                            </p>
                        )}
                    </div>

                    <button
                        type="button"
                        onClick={() => {
                            if (selectedAyah >= 1 && selectedAyah <= ayahCount) {
                                onSelect(selectedSurah, selectedAyah);
                            }
                        }}
                        disabled={invalidAyah}
                        className="dialog-action dialog-action--primary w-full font-bold py-3"
                    >
                        {t.add}
                    </button>
                </div>
            </div>
        </div>
    );
}
