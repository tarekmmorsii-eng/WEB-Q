import { Capacitor } from '@capacitor/core';
import {
    BookOpen, ChevronDown, ChevronLeft, ChevronRight, Facebook, Mail, MessageSquare,
    PlayCircle, QrCode, Share2, Shield, Star, Video, Youtube,
} from 'lucide-react';
import type { Translations } from '../i18n/translations';

interface SettingsHelpProps {
    t: Translations;
    onStartInteractiveTour?: () => void;
    onOpenGuide: () => void;
    onOpenFeedback: () => void;
}

export function SettingsHelp({ t, onStartInteractiveTour, onOpenGuide, onOpenFeedback }: SettingsHelpProps) {
    const Chevron = t.dir === 'rtl' ? ChevronLeft : ChevronRight;

    return (
        <div className="settings-action-list">
            <button type="button" className="settings-action-row" onClick={onStartInteractiveTour}>
                <PlayCircle className="settings-action-icon" aria-hidden="true" />
                <span className="settings-action-label">{t.interactiveTour}</span>
                <Chevron className="settings-action-disclosure" aria-hidden="true" />
            </button>
            <button type="button" id="tour-tutorials-btn" className="settings-action-row" onClick={onOpenGuide}>
                <BookOpen className="settings-action-icon" aria-hidden="true" />
                <span className="settings-action-label">{t.guideAction}</span>
                <Chevron className="settings-action-disclosure" aria-hidden="true" />
            </button>
            <a className="settings-action-row" href="https://youtu.be/t-oQKcEHSpA?si=eZEPZOHSJ8UL1OA4" target="_blank" rel="noopener noreferrer">
                <Video className="settings-action-icon" aria-hidden="true" />
                <span className="settings-action-label">{t.watchVideo}</span>
                <Chevron className="settings-action-disclosure" aria-hidden="true" />
            </a>
            <button type="button" className="settings-action-row" onClick={onOpenFeedback}>
                <MessageSquare className="settings-action-icon" aria-hidden="true" />
                <span className="settings-action-label">{t.sendFeedback}</span>
                <Chevron className="settings-action-disclosure" aria-hidden="true" />
            </button>
        </div>
    );
}

interface SettingsAboutProps {
    t: Translations;
    onOpenShare?: () => void;
}

export function SettingsAbout({ t, onOpenShare }: SettingsAboutProps) {
    const isNative = Capacitor.isNativePlatform();
    const Chevron = t.dir === 'rtl' ? ChevronLeft : ChevronRight;

    return (
        <div className="settings-action-list">
            <button type="button" className="settings-action-row" onClick={() => window.dispatchEvent(new Event('open-measurement-choice'))}>
                <Shield className="settings-action-icon" aria-hidden="true" />
                <span className="settings-action-label">{t.privacyContribution.title}</span>
                <Chevron className="settings-action-disclosure" aria-hidden="true" />
            </button>
            <div data-app-share>
                <button type="button" className="settings-action-row" onClick={onOpenShare}>
                    <Share2 className="settings-action-icon" aria-hidden="true" />
                    <span className="settings-action-label">{isNative ? t.shareAppNative : t.shareWebsite}</span>
                    <Chevron className="settings-action-disclosure" aria-hidden="true" />
                </button>
            </div>
            {!isNative && (
                <details>
                    <summary className="settings-action-row list-none cursor-pointer [&::-webkit-details-marker]:hidden">
                        <QrCode className="settings-action-icon" aria-hidden="true" />
                        <span className="settings-action-label">{t.qrCode}</span>
                        <ChevronDown className="settings-action-disclosure" aria-hidden="true" />
                    </summary>
                    <img src="/qr_code.jpg" alt={t.qrCode} width={144} height={144} loading="lazy"
                        className="mx-auto mb-3 block max-w-full rounded-md object-contain" />
                </details>
            )}
            <div data-app-rating>
                <a className="settings-action-row" href="https://play.google.com/store/apps/details?id=com.mushafalmurajaa.app" target="_blank" rel="noopener noreferrer">
                    <Star className="settings-action-icon" aria-hidden="true" />
                    <span className="settings-action-label">{t.rateApp}</span>
                    <Chevron className="settings-action-disclosure" aria-hidden="true" />
                </a>
            </div>
            <a className="settings-action-row" href="mailto:Info@mushafalmurajaa.com">
                <Mail className="settings-action-icon" aria-hidden="true" />
                <span className="settings-action-label">{t.contact}</span>
                <Chevron className="settings-action-disclosure" aria-hidden="true" />
            </a>
            <a className="settings-action-row" href="https://youtube.com/@mushafalmurajaa?si=baoDEaZsazg0KpSQ" target="_blank" rel="noopener noreferrer">
                <Youtube className="settings-action-icon" aria-hidden="true" />
                <span className="settings-action-label">{t.youtube}</span>
                <Chevron className="settings-action-disclosure" aria-hidden="true" />
            </a>
            <a className="settings-action-row" href="https://www.facebook.com/share/1Aodps7HFw/" target="_blank" rel="noopener noreferrer">
                <Facebook className="settings-action-icon" aria-hidden="true" />
                <span className="settings-action-label">{t.facebook}</span>
                <Chevron className="settings-action-disclosure" aria-hidden="true" />
            </a>
        </div>
    );
}
