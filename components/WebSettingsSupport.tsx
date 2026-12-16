import type { ReactNode } from 'react';
import {
    BookOpen, ChevronDown, ChevronLeft, ChevronRight, Facebook, Mail, MessageSquare,
    PlayCircle, QrCode, Share2, Shield, Star, Youtube, type LucideIcon,
} from 'lucide-react';
import type { Language, Translations } from '../i18n/translations';
import webSettingsText from '../i18n/webSettingsText.json';
import { tajweedLessonSources } from '../i18n/tajweedLessonSources';
import { getWebTafsirSource } from '../services/webMushafTafsir';
import { mushafTafsirControls } from '../i18n/guideTafsirText';
import VisitorCounter from './VisitorCounter';

function ActionRow({ icon: Icon, children, rtl, href, onClick, id }: {
    icon: LucideIcon;
    children: ReactNode;
    rtl: boolean;
    href?: string;
    onClick?: () => void;
    id?: string;
}) {
    const Chevron = rtl ? ChevronLeft : ChevronRight;
    const body = <>
        <Icon className="settings-action-icon" aria-hidden="true" />
        <span className="settings-action-label">{children}</span>
        <Chevron className="settings-action-disclosure" aria-hidden="true" />
    </>;
    return href ? (
        <a className="settings-action-row" href={href}
            target={href.startsWith('https://') ? '_blank' : undefined} rel="noopener noreferrer">{body}</a>
    ) : (
        <button id={id} type="button" className="settings-action-row" onClick={onClick}>{body}</button>
    );
}

function Sources({ t, language }: { t: Translations; language: Language }) {
    const labels = webSettingsText[language];
    const edition = getWebTafsirSource(language) ?? getWebTafsirSource('ar');
    const tajweed = tajweedLessonSources[language as keyof typeof tajweedLessonSources] ?? tajweedLessonSources.en ?? [];
    const groups = [
        { title: labels.simpleAyahText, links: [{ label: 'Al Quran Cloud · quran-simple', url: 'https://alquran.cloud/api' }] },
        { title: labels.madaniPageLayout, links: [
            { label: 'QCF V2 · Quran Foundation', url: 'https://api-docs.quran.com/docs/tutorials/fonts/page-layout/' },
            { label: 'Quranic Universal Library · QPC V2', url: 'https://qul.tarteel.ai/resources/font/qpc-v2-font' },
        ] },
        { title: labels.recitationSources, links: [{ label: 'EveryAyah', url: 'https://everyayah.com/recitations_ayat.html' }] },
        ...(edition ? [{ title: mushafTafsirControls[language][0], links: [
            { label: edition.title, url: edition.sourceUrl },
            { label: edition.licenseLabel, url: edition.licenseUrl },
        ] }] : []),
        { title: labels.tajweedSources, links: tajweed.map(source => ({ label: source.title, url: source.url })) },
        { title: t.manageTranslations, links: [
            { label: 'Al Quran Cloud', url: 'https://alquran.cloud/api' },
            { label: 'Fawaz Ahmed Quran API', url: 'https://github.com/fawazahmed0/quran-api' },
            { label: 'Quran.com', url: 'https://quran.com/' },
        ] },
    ];
    return (
        <details data-mushaf-sources>
            <summary className="settings-action-row cursor-pointer list-none">
                <BookOpen className="settings-action-icon" aria-hidden="true" />
                <span className="settings-action-label">{labels.mushafSources}</span>
                <ChevronDown className="settings-action-disclosure" aria-hidden="true" />
            </summary>
            <ul className="space-y-3 px-3 pb-3 text-sm">
                {groups.map(({ title, links }) => (
                    <li key={title}>
                        <h4 className="font-semibold">{title}</h4>
                        <ul>{links.map(({ label, url }) => <li key={url}>
                            <a href={url} target="_blank" rel="noopener noreferrer" className="inline-block rounded px-1 py-1 underline">
                                <bdi>{label}</bdi>
                            </a>
                        </li>)}</ul>
                    </li>
                ))}
            </ul>
        </details>
    );
}

export function WebSettingsHelp({ t, language, onStartInteractiveTour, onOpenFeedback, onOpenGuide }: {
    t: Translations;
    language: Language;
    onStartInteractiveTour?: () => void;
    onOpenFeedback: () => void;
    onOpenGuide?: () => void;
}) {
    const rtl = t.dir === 'rtl';
    return (
        <div className="settings-action-list">
            {onStartInteractiveTour && <ActionRow rtl={rtl} icon={PlayCircle} onClick={onStartInteractiveTour}>
                {t.interactiveTour}
            </ActionRow>}
            {language === 'ar' && onOpenGuide && <ActionRow rtl={rtl} icon={BookOpen} id="tour-tutorials-btn" onClick={onOpenGuide}>
                {t.guideAction}
            </ActionRow>}
            <ActionRow rtl={rtl} icon={Youtube} href="https://youtu.be/t-oQKcEHSpA?si=eZEPZOHSJ8UL1OA4">
                {t.watchVideo}
            </ActionRow>
            <ActionRow rtl={rtl} icon={MessageSquare} onClick={onOpenFeedback}>{t.sendFeedback}</ActionRow>
        </div>
    );
}

export function WebSettingsAbout({ t, language, onOpenShare, native, showMeasurementChoice = true }: {
    t: Translations;
    language: Language;
    onOpenShare?: () => void;
    native: boolean;
    showMeasurementChoice?: boolean;
}) {
    const rtl = t.dir === 'rtl';
    return (
        <div className="settings-action-list">
            {!native && <ActionRow rtl={rtl} icon={BookOpen} href="/about.html">{webSettingsText[language].about}</ActionRow>}
            <ActionRow rtl={rtl} icon={Shield} href="/privacy.html">{t.privacyContribution.policy}</ActionRow>
            <Sources t={t} language={language} />
            <div data-app-rating>
                <ActionRow rtl={rtl} icon={Star} href="https://play.google.com/store/apps/details?id=com.mushafalmurajaa.app">
                    {t.rateApp}
                </ActionRow>
            </div>
            {onOpenShare && <div data-app-share>
                <ActionRow rtl={rtl} icon={Share2} onClick={onOpenShare}>{native ? t.shareAppNative : t.shareWebsite}</ActionRow>
            </div>}
            {!native && <details className="settings-options-group">
                <summary className="settings-options-title"><QrCode size={17} className="inline me-2" aria-hidden="true" />{t.qrCode}</summary>
                <img src="/qr_code.jpg" alt={t.qrCode} className="mx-auto my-2 h-40 w-40 rounded bg-white object-contain" />
            </details>}
            {showMeasurementChoice && <ActionRow rtl={rtl} icon={Shield} onClick={() => window.dispatchEvent(new Event('open-measurement-choice'))}>
                {t.privacyContribution.title}
            </ActionRow>}
            <ActionRow rtl={rtl} icon={Mail} href="mailto:Info@mushafalmurajaa.com">{t.contact}</ActionRow>
            <ActionRow rtl={rtl} icon={Youtube} href="https://youtube.com/@mushafalmurajaa?si=baoDEaZsazg0KpSQ">
                {t.youtube}
            </ActionRow>
            <ActionRow rtl={rtl} icon={Facebook} href="https://www.facebook.com/share/1Aodps7HFw/">{t.facebook}</ActionRow>
            {!native && <VisitorCounter t={t} language={language} />}
        </div>
    );
}
