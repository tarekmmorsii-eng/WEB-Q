import ModalTitleIcon from './ModalTitleIcon';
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
        <div className="app-modal dialog-harmonized fixed inset-0 z-[60] flex items-center justify-center pointer-events-none" dir={t.dir}>
            {/* Backdrop */}
            <div
                className="modal-backdrop-hit-target absolute inset-0 bg-black/50 pointer-events-auto animate-in fade-in duration-300"
                onClick={onClose}
            />

            <div className="modal-size-small relative z-10 flex w-full flex-col rounded-2xl border border-[var(--border-primary)] bg-[var(--bg-card)] shadow-2xl animate-in fade-in zoom-in-95 duration-300 pointer-events-auto">
                <div className="modal-standard-header border-b border-[var(--border-primary)] shrink-0">
                    <h2 className="modal-branded-title dialog-heading flex-1 text-lg font-medium">
                        <ModalTitleIcon icon={Palette} />
                        <span className="min-w-0 [overflow-wrap:anywhere]">{t.chooseColor}</span>
                    </h2>
                    <button
                        type="button"
                        aria-label={t.close}
                        onClick={onClose}
                        className="modal-standard-close"
                    >
                        <X size={22} aria-hidden="true" />
                    </button>
                </div>

                <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain">
                    <div className="text-center mb-4 mt-4">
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
        </div>
    );
}
