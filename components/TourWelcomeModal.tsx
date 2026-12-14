import React, { useEffect, useState } from 'react';
import { X, PlayCircle, CheckCircle2, AlertTriangle } from 'lucide-react';
import clsx from 'clsx';
import ModalTitleIcon from './ModalTitleIcon';
import './tourWelcomeModal.css';

import { Translations } from '../i18n/translations';

interface TourWelcomeModalProps {
    isOpen: boolean;
    onStart: () => void;
    onClose: () => void;
    t: Translations;
}

export default function TourWelcomeModal({ isOpen, onStart, onClose, t }: TourWelcomeModalProps) {
    const [isVisible, setIsVisible] = useState(false);

    useEffect(() => {
        if (isOpen) {
            // Small delay for animation
            const timer = setTimeout(() => setIsVisible(true), 100);
            return () => clearTimeout(timer);
        } else {
            setIsVisible(false);
        }
    }, [isOpen]);

    if (!isOpen) return null;

    return (
        <div className="app-modal dialog-harmonized tour-welcome-overlay fixed inset-0 z-[200] flex" dir={t.dir}>
            {/* Blurred Backdrop */}
            <div
                className={clsx(
                    "modal-backdrop-hit-target absolute inset-0 bg-black/60 backdrop-blur-md transition-opacity duration-500 ease-out",
                    isVisible ? "opacity-100" : "opacity-0"
                )}
            />

            <div
                data-tour-welcome
                role="dialog"
                aria-modal="true"
                aria-labelledby="tour-welcome-title"
                aria-describedby="tour-welcome-description"
                className={clsx(
                    "modal-size-small tour-welcome-panel relative border border-[var(--border-primary)] transition-[opacity,transform] duration-300 motion-reduce:transition-none",
                    isVisible ? "scale-100 translate-y-0 opacity-100" : "scale-90 translate-y-10 opacity-0"
                )}
            >
                <header className="tour-welcome-header">
                    <ModalTitleIcon icon={PlayCircle} />
                    <h2 id="tour-welcome-title" className="tour-welcome-title">
                        {t.tourWelcomeTitle}
                        <span>{t.tourWelcomeSubtitle}</span>
                    </h2>
                    <button type="button" className="modal-standard-close" aria-label={t.close} title={t.tourSkipAction} onClick={onClose}>
                        <X aria-hidden="true" />
                    </button>
                </header>
                <div className="tour-welcome-copy">
                    <p id="tour-welcome-description">{t.tourWelcomeDesc}</p>
                    <div className="tour-welcome-note">
                        <AlertTriangle className="text-red-600 dark:text-red-400" size={18} aria-hidden="true" />
                        <p>{t.tourBetaNote}</p>
                    </div>
                </div>
                <button type="button" onClick={onStart}
                    className="dialog-action dialog-action--primary tour-welcome-start">
                    {t.tourStartAction}
                    <CheckCircle2 size={18} aria-hidden="true" />
                </button>
            </div>
        </div>
    );
}
