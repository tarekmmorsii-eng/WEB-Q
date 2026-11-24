import SettingsDialogIcon from './SettingsDialogIcon';
import React from 'react';
import { X, Check, Sun, Moon, Contrast, Palette } from 'lucide-react';
import clsx from 'clsx';
import { DAY_THEME_ID, HIGH_CONTRAST_THEME_ID, NIGHT_THEME_ID, THEMES, getThemeDisplayName } from '../constants/themes';
import type { Translations } from '../i18n/translations';

interface ColorPickerModalProps {
    isOpen: boolean;
    onClose: () => void;
    currentThemeId: string;
    onSelectTheme: (themeId: string) => void;
    t: Translations;
}

export default function ColorPickerModal({ isOpen, onClose, currentThemeId, onSelectTheme, t }: ColorPickerModalProps) {
    if (!isOpen) return null;

    const currentTheme = THEMES.find(theme => theme.id === currentThemeId);
    const shortcuts = [
        { id: DAY_THEME_ID, label: t.lightMode, icon: Sun },
        { id: NIGHT_THEME_ID, label: t.darkMode, icon: Moon },
        { id: HIGH_CONTRAST_THEME_ID, label: t.settingsSections.highContrast, icon: Contrast },
    ];

    return (
        <div className="app-modal dialog-harmonized fixed inset-0 z-[60] flex items-end justify-center pointer-events-none">
            {/* Backdrop */}
            <div
                className="modal-backdrop-hit-target absolute inset-0 bg-black/50 pointer-events-auto animate-in fade-in duration-300"
                onClick={onClose}
            />

            {/* Bottom Sheet */}
            <div className="w-full max-w-md rounded-t-3xl shadow-2xl relative z-10 animate-in slide-in-from-bottom duration-300 pointer-events-auto pb-10 pt-2 max-h-[85vh] overflow-y-auto bg-[var(--bg-card)] border-t border-[var(--border-primary)]"
            >
                <div className="relative flex items-center justify-center px-14 py-3">
                    <h2 className="modal-branded-title dialog-heading justify-center text-center text-lg font-medium">
                        <SettingsDialogIcon icon={Palette} />
                        <span className="min-w-0 [overflow-wrap:anywhere]">{t.chooseColor}</span>
                    </h2>
                    <button
                        type="button"
                        aria-label={t.close}
                        onClick={onClose}
                        className="dialog-action absolute right-4 p-2 rounded-full transition-colors"
                    >
                        <X size={18} aria-hidden="true" />
                    </button>
                </div>

                <div className="text-center mb-4">
                    <div className="dialog-muted text-xs">
                        {currentTheme && getThemeDisplayName(currentTheme, t)}
                    </div>
                </div>

                <div className="flex flex-wrap gap-2 mx-6 mb-4">
                    {shortcuts.map(({ id, label, icon: Icon }) => (
                        <button
                            key={id}
                            type="button"
                            onClick={() => onSelectTheme(id)}
                            aria-pressed={currentThemeId === id}
                            className="dialog-action dialog-selection flex min-w-0 flex-1 flex-wrap items-center justify-center gap-2 py-3 px-2 rounded-lg transition-colors"
                        >
                            <Icon size={18} aria-hidden="true" />
                            <span className="font-medium text-[var(--text-primary)] [overflow-wrap:anywhere]">{label}</span>
                        </button>
                    ))}
                </div>

                {/* Color Grid - 4x4 */}
                <div className="p-6 grid grid-cols-4 gap-4 justify-items-center">
                    {THEMES.filter(theme => theme.id !== HIGH_CONTRAST_THEME_ID).map(theme => {
                        const isSelected = currentThemeId === theme.id;
                        return (
                            <button
                                key={theme.id}
                                onClick={() => onSelectTheme(theme.id)}
                                className={clsx(
                                    "w-full aspect-[4/3] rounded-2xl flex items-center justify-center shadow-sm transition-all active:scale-95 border-2 relative overflow-hidden focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--dialog-accent)]",
                                    isSelected
                                        ? "border-[var(--dialog-edge)] ring-2 ring-[var(--dialog-accent)] ring-offset-2 ring-offset-[var(--bg-card)]"
                                        : "border-[var(--dialog-edge)] hover:border-[var(--dialog-accent)] hover:scale-105"
                                )}
                                style={{ backgroundColor: theme.colors.background }}
                                type="button"
                                aria-pressed={isSelected}
                                title={getThemeDisplayName(theme, t)}
                            >
                                {/* Center Dot / Checkmark */}
                                <div className="flex items-center justify-center w-full h-full">
                                    {isSelected ? (
                                        <div className="bg-[var(--dialog-primary)] text-[var(--dialog-on-primary)] border border-[var(--dialog-on-primary)] rounded-full p-1 shadow-md">
                                            <Check size={14} strokeWidth={3} />
                                        </div>
                                    ) : (
                                        <div
                                            className="w-2.5 h-2.5 rounded-full opacity-50"
                                            style={{ backgroundColor: theme.colors.text }}
                                        />
                                    )}
                                </div>
                            </button>
                        );
                    })}
                </div>
            </div>
        </div>
    );
}
