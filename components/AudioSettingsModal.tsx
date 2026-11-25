import ModalTitleIcon from './ModalTitleIcon';
import React, { useState, useEffect } from 'react';
import { X, Check, SlidersHorizontal } from 'lucide-react';
import { SURAHS } from '../constants/surahData';
import { PLAYBACK_SPEEDS } from '../constants/playbackSpeeds';
import { Language, translations } from '../i18n/translations';
import clsx from 'clsx';

interface AudioSettingsModalProps {
    isOpen: boolean;
    onClose: () => void;
    currentLanguage: Language;
    settings: {
        startSurah: number;
        startAyah: number;
        endSurah: number;
        endAyah: number;
        groupRepetitions: number;
        ayahRepetitions: number;
        playbackRate: number;
        useRangeOnly: boolean;
    };
    onApply: (newSettings: any) => void;
}

export default function AudioSettingsModal({
    isOpen,
    onClose,
    currentLanguage,
    settings,
    onApply
}: AudioSettingsModalProps) {
    const t = translations[currentLanguage] || translations.ar;
    const isRTL = t.dir === 'rtl';

    const [startSurah, setStartSurah] = useState(settings.startSurah);
    const [startAyah, setStartAyah] = useState(settings.startAyah);
    const [endSurah, setEndSurah] = useState(settings.endSurah);
    const [endAyah, setEndAyah] = useState(settings.endAyah);
    const [groupRepetitions, setGroupRepetitions] = useState(settings.groupRepetitions);
    const [ayahRepetitions, setAyahRepetitions] = useState(settings.ayahRepetitions);
    const [playbackRate, setPlaybackRate] = useState(settings.playbackRate);
    const [useRangeOnly, setUseRangeOnly] = useState(settings.useRangeOnly);

    // Sync internal state with props when modal opens or settings change
    useEffect(() => {
        if (isOpen) {
            setStartSurah(settings.startSurah);
            setStartAyah(settings.startAyah);
            setEndSurah(settings.endSurah);
            setEndAyah(settings.endAyah);
            setGroupRepetitions(settings.groupRepetitions);
            setAyahRepetitions(settings.ayahRepetitions);
            setPlaybackRate(settings.playbackRate);
            setUseRangeOnly(settings.useRangeOnly);
        }
    }, [isOpen, settings]);


    const GROUP_REP_OPTIONS = [1, 2, 3, 5, 10, -1];
    const AYAH_REP_OPTIONS = [1, 2, 3, 5, 10, -1];


    const getAyahCount = (surahNum: number) => {
        const surah = SURAHS.find(s => s.number === surahNum);
        return surah ? surah.ayahCount : 1;
    };

    if (!isOpen) return null;

    return (
        <div data-audio-settings-dialog className="app-modal dialog-harmonized fixed inset-0 z-[2000] flex items-center justify-center animate-in fade-in duration-300">
            <div
                role="dialog"
                aria-modal="true"
                aria-labelledby="audio-settings-title"
                className={clsx(
                    'modal-size-large flex w-full flex-col border border-[var(--dialog-line)]',
                    isRTL ? "font-arabic" : ""
                )}
                dir={isRTL ? "rtl" : "ltr"}
            >
                {/* Header */}
                <header className="modal-standard-header shrink-0 justify-between border-b border-[var(--dialog-line)]">
                    <h2 id="audio-settings-title" className="modal-branded-title dialog-heading text-xl font-bold">
                        <ModalTitleIcon icon={SlidersHorizontal} />
                        {t.recitationSettings}
                    </h2>
                    <button type="button" onClick={onClose} aria-label={t.close} className="modal-standard-close">
                        <X size={20} aria-hidden="true" />
                    </button>
                </header>

                <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-5 custom-scrollbar">
                    {/* Range Selection */}
                    <div className="space-y-4">
                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-2">
                                <label htmlFor="audio-start-surah" className="dialog-muted block text-xs">
                                    {t.fromSurah}
                                </label>
                                <select
                                    id="audio-start-surah"
                                    value={startSurah}
                                    onChange={(e) => {
                                        const val = Number(e.target.value);
                                        setStartSurah(val);
                                        setStartAyah(1);
                                        // Ensure endSurah is not before startSurah
                                        if (endSurah < val) {
                                            setEndSurah(val);
                                            setEndAyah(1);
                                        }
                                        // ⭐ تفعيل تلقائي: تغيير "من سورة" يفعّل تشغيل النطاق
                                        setUseRangeOnly(true);
                                    }}
                                    className="dialog-field w-full rounded-xl px-3 py-2 text-sm"
                                >
                                    {SURAHS.map(s => <option key={s.number} value={s.number}>{s.number}. {t.surahNames[s.number - 1] || s.name}</option>)}
                                </select>
                            </div>
                            <div className="space-y-2">
                                <label htmlFor="audio-start-ayah" className="dialog-muted block text-xs">
                                    {t.ayahText}
                                </label>
                                <select
                                    id="audio-start-ayah"
                                    value={startAyah}
                                    onChange={(e) => {
                                        const val = Number(e.target.value);
                                        setStartAyah(val);
                                        // If same surah, ensure endAyah is not before startAyah
                                        if (startSurah === endSurah && endAyah < val) {
                                            setEndAyah(val);
                                        }
                                        // ⭐ تفعيل تلقائي: تغيير "من آية" يفعّل تشغيل النطاق
                                        setUseRangeOnly(true);
                                    }}
                                    className="dialog-field w-full rounded-xl px-3 py-2 text-sm"
                                >
                                    {Array.from({ length: getAyahCount(startSurah) }, (_, i) => i + 1).map(n => (
                                        <option key={n} value={n}>{n}</option>
                                    ))}
                                </select>
                            </div>
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-2">
                                <label htmlFor="audio-end-surah" className="dialog-muted block text-xs">
                                    {t.toSurah}
                                </label>
                                <select
                                    id="audio-end-surah"
                                    value={endSurah}
                                    onChange={(e) => {
                                        const val = Number(e.target.value);
                                        setEndSurah(val);
                                        // Reset endAyah to 1 or startAyah if same surah
                                        if (val === startSurah) {
                                            if (endAyah < startAyah) setEndAyah(startAyah);
                                        } else {
                                            setEndAyah(1);
                                        }
                                        // ⭐ تفعيل تلقائي: تغيير "إلى سورة" يفعّل تشغيل النطاق
                                        setUseRangeOnly(true);
                                    }}
                                    className="dialog-field w-full rounded-xl px-3 py-2 text-sm"
                                >
                                    {SURAHS.filter(s => s.number >= startSurah).map(s => (
                                        <option key={s.number} value={s.number}>{s.number}. {t.surahNames[s.number - 1] || s.name}</option>
                                    ))}
                                </select>
                            </div>
                            <div className="space-y-2">
                                <label htmlFor="audio-end-ayah" className="dialog-muted block text-xs">
                                    {t.ayahText}
                                </label>
                                <select
                                    id="audio-end-ayah"
                                    value={endAyah}
                                    onChange={(e) => {
                                        setEndAyah(Number(e.target.value));
                                        // ⭐ تفعيل تلقائي: تغيير "إلى آية" يفعّل تشغيل النطاق
                                        setUseRangeOnly(true);
                                    }}
                                    className="dialog-field w-full rounded-xl px-3 py-2 text-sm"
                                >
                                    {Array.from({ length: getAyahCount(endSurah) }, (_, i) => i + 1)
                                        .filter(n => endSurah > startSurah || n >= startAyah)
                                        .map(n => (
                                            <option key={n} value={n}>{n}</option>
                                        ))}
                                </select>
                            </div>
                        </div>
                    </div>

                    <hr className="border-[var(--dialog-line)]" />

                    {/* Group Repetitions */}
                    <div className="space-y-3">
                        <p className="dialog-muted text-sm font-semibold">
                            {t.playVerseGroup}
                        </p>
                        <div role="group" aria-label={t.playVerseGroup} className="flex flex-wrap gap-2">
                            {GROUP_REP_OPTIONS.map(opt => (
                                <button
                                    key={opt}
                                    type="button"
                                    aria-pressed={groupRepetitions === opt}
                                    onClick={() => {
                                        setGroupRepetitions(opt);
                                        // ⭐ تفعيل تلقائي: تغيير تكرار المجموعة يفعّل تشغيل النطاق
                                        setUseRangeOnly(true);
                                    }}
                                    className="dialog-action dialog-selection rounded-full px-3.5 py-1.5 text-xs font-bold"
                                >
                                    {opt === -1 ? '∞' : opt}
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* Ayah Repetitions */}
                    <div className="space-y-3">
                        <p className="dialog-muted text-sm font-semibold">
                            {t.playEachAyah}
                        </p>
                        <div role="group" aria-label={t.playEachAyah} className="flex flex-wrap gap-2">
                            {AYAH_REP_OPTIONS.map(opt => (
                                <button
                                    key={opt}
                                    type="button"
                                    aria-pressed={ayahRepetitions === opt}
                                    onClick={() => {
                                        setAyahRepetitions(opt);
                                        // ⭐ تفعيل تلقائي: تغيير تكرار الآيات يفعّل تشغيل النطاق
                                        setUseRangeOnly(true);
                                    }}
                                    className="dialog-action dialog-selection rounded-full px-3.5 py-1.5 text-xs font-bold"
                                >
                                    {opt === -1 ? '∞' : opt}
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* Speed Selector */}
                    <div className="space-y-3">
                        <p className="dialog-muted text-sm font-semibold">
                            {t.playbackSpeed}
                        </p>
                        <div role="group" aria-label={t.playbackSpeed} className="flex flex-wrap gap-2">
                            {PLAYBACK_SPEEDS.map(opt => (
                                <button
                                    key={opt}
                                    type="button"
                                    aria-pressed={playbackRate === opt}
                                    onClick={() => setPlaybackRate(opt)}
                                    className="dialog-action dialog-selection rounded-full px-3.5 py-1.5 text-xs font-bold"
                                >
                                    {opt}
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* Checkbox */}
                    <button
                        type="button"
                        aria-pressed={useRangeOnly}
                        onClick={() => setUseRangeOnly(!useRangeOnly)}
                        className="dialog-action dialog-selection flex w-full items-center gap-3 rounded-xl px-3 py-2 text-start"
                    >
                        <span className="grid size-5 shrink-0 place-items-center rounded border border-[var(--dialog-edge)]" aria-hidden="true">
                            {useRangeOnly && <Check size={14} className="text-[var(--dialog-accent)]" strokeWidth={3} />}
                        </span>
                        <span className="text-sm font-semibold">
                            {t.playOnlySelectedRange}
                        </span>
                    </button>

                    {/* Apply Button */}
                    <button
                        type="button"
                        onClick={() => onApply({
                            startSurah, startAyah, endSurah, endAyah,
                            groupRepetitions, ayahRepetitions, playbackRate, useRangeOnly
                        })}
                        className="dialog-action dialog-action--primary mt-2 w-full rounded-xl py-3 font-bold"
                    >
                        {t.apply}
                    </button>
                </div>
            </div>
        </div>
    );
}
