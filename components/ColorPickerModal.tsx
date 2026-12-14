import webSettingsLabels from '../i18n/webSettingsText.json';
import type { Language } from '../i18n/translations';
import AyahPronunciation from './AyahTransliteration';
import ModalTitleIcon from './ModalTitleIcon';
import React, { useState } from 'react';
import { X, Check, Sun, Moon, Contrast, Palette } from 'lucide-react';
import { DAY_THEME_ID, HIGH_CONTRAST_THEME_ID, NIGHT_THEME_ID, THEMES, getThemeById, getThemeDisplayName } from '../constants/themes';
import type { Translations } from '../i18n/translations';
import './colorPicker.css';

interface ColorPickerModalProps {
    isOpen: boolean;
    onClose: () => void;
    currentThemeId: string;
    language: string;
    onApplyTheme: (themeId: string) => void;
    t: Translations;
}

const shortcutsIds = [DAY_THEME_ID, NIGHT_THEME_ID, HIGH_CONTRAST_THEME_ID];
const swatches = THEMES.filter(theme => !shortcutsIds.includes(theme.id));

// Surah Al-Kawthar 108:2, matching the text bundled in public/quran.json.
const previewVerse = 'فَصَلِّ لِرَبِّكَ وَانْحَرْ';

export default function ColorPickerModal({ isOpen, onClose, currentThemeId, language, onApplyTheme, t }: ColorPickerModalProps) {
    const [selectedThemeId, setSelectedThemeId] = useState(currentThemeId);
    if (!isOpen) return null;

    const selectedTheme = getThemeById(selectedThemeId);
    const { background, text, accent } = selectedTheme.colors;
    const shortcuts = [
        { id: DAY_THEME_ID, label: t.lightMode, icon: Sun },
        { id: NIGHT_THEME_ID, label: t.darkMode, icon: Moon },
        { id: HIGH_CONTRAST_THEME_ID, label: (webSettingsLabels[language as Language] ?? webSettingsLabels.en).highContrast, icon: Contrast },
    ];

    return (
        <div className="app-modal app-modal--notes-aligned dialog-harmonized fixed inset-0 z-[60] flex" dir={t.dir}
            onClick={event => { if (event.target === event.currentTarget) onClose(); }}
            onKeyDown={event => { if (event.key === 'Escape') { event.stopPropagation(); onClose(); } }}>
            <div data-color-picker className="modal-size-small color-picker" role="dialog" aria-modal="true" aria-labelledby="color-picker-title">
                <header className="color-picker-header">
                    <h2 id="color-picker-title" className="modal-branded-title dialog-heading">
                        <ModalTitleIcon icon={Palette} />
                        <span>{t.chooseColor}</span>
                    </h2>
                    <button type="button" aria-label={t.close} onClick={onClose} className="modal-standard-close">
                        <X size={22} aria-hidden="true" />
                    </button>
                </header>
                <div className="color-picker-content">
                    <div className="color-picker-sample">
                        <div data-theme-preview className="color-picker-verse" dir="rtl" lang="ar" translate="no"
                            style={{ backgroundColor: background, color: text }}>
                            <span data-theme-preview-verse>{previewVerse}</span>
                            <span data-theme-preview-marker className="color-picker-marker" style={{ color: accent }}>٢</span>
                        </div>
                        <AyahPronunciation language={language} surah={108} ayah={2} />
                        <p className="dialog-muted color-picker-name" aria-live="polite">{getThemeDisplayName(selectedTheme, t)}</p>
                    </div>
                    <div className="color-picker-choices">
                        <div className="color-picker-shortcuts">
                            {shortcuts.map(({ id, label, icon: Icon }) => (
                                <button key={id} type="button" data-theme-choice={id}
                                    onClick={() => setSelectedThemeId(id)} aria-pressed={selectedThemeId === id}
                                    className="dialog-action dialog-selection color-picker-shortcut">
                                    <Icon size={16} aria-hidden="true" />
                                    <span>{label}</span>
                                </button>
                            ))}
                        </div>
                        <div className="color-picker-swatches">
                            {swatches.map(theme => {
                                const label = getThemeDisplayName(theme, t);
                                const selected = selectedThemeId === theme.id;
                                return (
                                    <button key={theme.id} type="button" data-theme-choice={theme.id}
                                        title={label} aria-label={label} aria-pressed={selected}
                                        onClick={() => setSelectedThemeId(theme.id)}
                                        className="color-picker-swatch"
                                        style={{ backgroundColor: theme.colors.background, color: theme.colors.text }}>
                                        {selected ? <Check size={17} strokeWidth={2.5} aria-hidden="true" /> : <span aria-hidden="true" />}
                                    </button>
                                );
                            })}
                        </div>
                    </div>
                </div>
                <button type="button" data-apply-color-theme className="dialog-action dialog-action--primary color-picker-apply"
                    onClick={() => onApplyTheme(selectedThemeId)}>{t.apply}</button>
            </div>
        </div>
    );
}
