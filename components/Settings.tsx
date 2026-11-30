import React, { lazy, Suspense, useCallback, useState, type ReactNode } from 'react';
import {
    Bell, BookOpen, BookOpenText, Calculator, Check, ChevronDown, ChevronLeft, ChevronRight, Download, Headphones,
    HelpCircle, Loader2, Mic, NotebookPen, Palette, Settings as SettingsIcon, Shield, StickyNote, Volume2, X,
    AlarmClock, BarChart3, Bookmark, Globe, Inbox, Save, Search, type LucideIcon,
} from 'lucide-react';
import { Capacitor } from '@capacitor/core';
import { useFeedback } from '../contexts/FeedbackContext';
import { useOfflineManager } from '../hooks/useOfflineManager';
import { usePushNotifications } from '../hooks/usePushNotifications';
import { DAY_THEME_ID, HIGH_CONTRAST_THEME_ID, NIGHT_THEME_ID, getThemeById, getThemeDisplayName } from '../constants/themes';
import { translations, LANGUAGE_NAMES, type Language } from '../i18n/translations';
import { ayahToolsText } from '../i18n/ayahToolsText';
import { personalRecitationText } from '../i18n/personalRecitationText';
import { readingViewText } from '../i18n/readingViewText';
import type { AppSettings, BottomBarSettings } from '../types';
import HowToUseGuide from './HowToUseGuide';
import VerseCalculatorModal from './VerseCalculatorModal';
import DownloadProgressBar from './DownloadProgressBar';
import ModalTitleIcon from './ModalTitleIcon';
import { SettingsAbout, SettingsHelp } from './SettingsSupport';
import './settings.css';

const isNative = Capacitor.isNativePlatform();
const WordsLibrary = lazy(() => import('./WordsLibrary'));
const NotesLibrary = lazy(() => import('./NotesLibrary'));

type Section = 'appearance' | 'reading' | 'audio' | 'notifications' | 'tools' | 'help' | 'about';

interface SettingsProps {
    isOpen: boolean;
    covered?: boolean;
    usesUnifiedControls: boolean;
    onClose: () => void;
    settings: AppSettings;
    onSave: (settings: AppSettings) => void;
    currentLanguage: Language;
    onBeforeWordAudio?: () => void;
    onNavigateToNote?: (surah: number, ayah: number) => Promise<void>;
    onOpenIndex?: () => void;
    onOpenSearch?: () => void;
    onOpenMemorization?: () => void;
    onOpenReminders?: () => void;
    onOpenNotifications?: () => void;
    notificationUnreadCount?: number;
    onOpenMutashabihat?: () => void;
    onOpenColorPicker: (themeId: string, onApply: (themeId: string) => void) => void;
    onOpenPersonalRecitations?: () => void;
    onTogglePageBookmark?: () => void;
    hasUpdate?: boolean;
    onUpdateApp?: () => void;
    memorizationRatings?: React.ComponentProps<typeof VerseCalculatorModal>['memorizationRatings'];
    onStartInteractiveTour?: () => void;
    highlightHelp?: boolean;
    startAtTopRequest?: number;
    highlightOffline?: boolean;
    onOpenShare?: () => void;
    onOpenAudioDownload?: () => void;
    onOpenTranslationManager?: () => void;
}

function SettingsSection({ id, title, summary, icon: Icon, active, onSelect, children }: {
    id: Section;
    title: string;
    summary: string;
    icon: LucideIcon;
    active: Section | null;
    onSelect: (id: Section) => void;
    children: ReactNode;
}) {
    const open = active === id;
    return (
        <section className="settings-section">
            <h3>
                <button type="button" className="settings-section-button"
                    id={`settings-section-trigger-${id}`} data-settings-section-button={id}
                    aria-expanded={open} aria-controls={`settings-section-${id}`} onClick={() => onSelect(id)}>
                    <span className="settings-section-icon"><Icon size={19} aria-hidden="true" /></span>
                    <span className="settings-section-copy"><strong>{title}</strong><small>{summary}</small></span>
                    <ChevronDown size={17} className="settings-section-chevron" aria-hidden="true" />
                </button>
            </h3>
            <div className="settings-section-body" id={`settings-section-${id}`} data-settings-section={id}
                aria-labelledby={`settings-section-trigger-${id}`} hidden={!open}>
                {open && children}
            </div>
        </section>
    );
}

function SettingsToggle({ label, detail, checked, onChange }: {
    label: string;
    detail?: string;
    checked: boolean;
    onChange: (checked: boolean) => void;
}) {
    const detailId = React.useId();
    return (
        <label className="settings-option">
            <span className="settings-option-copy">
                <span>{label}</span>
                {detail && <small id={detailId}>{detail}</small>}
            </span>
            <input type="checkbox" className="settings-switch" checked={checked}
                aria-label={label} aria-describedby={detail ? detailId : undefined}
                onChange={event => onChange(event.target.checked)} />
        </label>
    );
}

export default function Settings({
    isOpen, covered = false, usesUnifiedControls, onClose, settings, onSave, currentLanguage,
    onBeforeWordAudio, onNavigateToNote, onOpenIndex, onOpenSearch, onOpenMemorization,
    onOpenReminders, onOpenNotifications, notificationUnreadCount = 0, onOpenMutashabihat, onOpenColorPicker,
    onTogglePageBookmark, hasUpdate = false, onUpdateApp, memorizationRatings = [], onStartInteractiveTour,
    highlightHelp = false, startAtTopRequest = 0, highlightOffline = false,
    onOpenShare, onOpenAudioDownload, onOpenTranslationManager, onOpenPersonalRecitations,
}: SettingsProps) {
    const [localSettings, setLocalSettings] = useState<AppSettings>(settings);
    const [section, setSection] = useState<Section | null>(null);
    const [showHelpModal, setShowHelpModal] = useState(false);
    const [showWords, setShowWords] = useState(false);
    const [showNotes, setShowNotes] = useState(false);
    const [showVerseCalculator, setShowVerseCalculator] = useState(false);
    const [showPushConsentModal, setShowPushConsentModal] = useState(false);
    const [confirmClose, setConfirmClose] = useState(false);
    const t = translations[currentLanguage];
    const labels = t.settingsSections;
    const Disclosure = t.dir === 'rtl' ? ChevronLeft : ChevronRight;
    const hasChanges = JSON.stringify(localSettings) !== JSON.stringify(settings);
    const currentTheme = getThemeById(localSettings.theme);
    const themeName = getThemeDisplayName(currentTheme, t);

    const { openFeedback, closeFeedback, isOpen: feedbackOpen } = useFeedback();
    const {
        permissionStatus: pushPermission, isLoading: isPushLoading,
        requestPermission: requestPushPermission, refreshPermissionStatus, isPushSupported,
    } = usePushNotifications({ language: currentLanguage });
    const {
        downloadProgress, isDownloading, isStandalone, isInstalling, hasOfflineData,
        handleInstallApp, handleDownloadAllData,
    } = useOfflineManager(currentLanguage);

    const scrollRef = React.useRef<HTMLDivElement>(null);
    const appliedThemeRef = React.useRef<string | null>(null);
    const lastTopRequest = React.useRef(startAtTopRequest);
    const sectionToScroll = React.useRef<Section | null>(null);

    React.useLayoutEffect(() => {
        if (!isOpen) return;
        const target = highlightHelp ? 'help' : highlightOffline ? 'audio' : null;
        if (!target) return;
        sectionToScroll.current = target;
        setSection(target);
    }, [isOpen, highlightHelp, highlightOffline]);

    React.useLayoutEffect(() => {
        const scroller = scrollRef.current;
        if (!isOpen || covered || feedbackOpen || !scroller) return;
        if (lastTopRequest.current !== startAtTopRequest) {
            lastTopRequest.current = startAtTopRequest;
            sectionToScroll.current = null;
            setSection(null);
            scroller.scrollTop = 0;
        } else if (section !== null && sectionToScroll.current === section) {
            const button = scroller.querySelector(`[data-settings-section-button="${section}"]`);
            if (button) scroller.scrollTop += button.getBoundingClientRect().top - scroller.getBoundingClientRect().top - 8;
            sectionToScroll.current = null;
        }
    }, [isOpen, covered, feedbackOpen, startAtTopRequest, section]);

    React.useEffect(() => {
        const appliedFromPicker = appliedThemeRef.current === settings.theme;
        appliedThemeRef.current = null;
        if (!appliedFromPicker) setLocalSettings(settings);
    }, [settings]);

    React.useEffect(() => {
        if (isOpen) refreshPermissionStatus();
    }, [isOpen, refreshPermissionStatus]);

    const closeChild = useCallback(() => {
        if (feedbackOpen) closeFeedback();
        else if (showWords) setShowWords(false);
        else if (showNotes) setShowNotes(false);
        else if (showVerseCalculator) setShowVerseCalculator(false);
        else if (showHelpModal) setShowHelpModal(false);
        else if (showPushConsentModal) setShowPushConsentModal(false);
        else if (confirmClose) setConfirmClose(false);
        else if (section !== null) setSection(null);
        else if (hasChanges) setConfirmClose(true);
        else return false;
        return true;
    }, [feedbackOpen, closeFeedback, showWords, showNotes, showVerseCalculator, showHelpModal,
        showPushConsentModal, confirmClose, section, hasChanges]);

    React.useEffect(() => {
        const handleBack = (event: Event) => {
            if (closeChild()) (event as CustomEvent<{ handled: boolean }>).detail.handled = true;
        };
        window.addEventListener('settings-close-top-child', handleBack);
        return () => window.removeEventListener('settings-close-top-child', handleBack);
    }, [closeChild]);

    if (!isOpen) return null;

    const requestClose = () => {
        if (hasChanges) setConfirmClose(true);
        else onClose();
    };
    const handleSave = () => {
        onSave(localSettings);
        onClose();
    };
    const toggleSection = (id: Section) => setSection(current => current === id ? null : id);
    const setDraft = <Key extends keyof AppSettings,>(key: Key, value: AppSettings[Key]) =>
        setLocalSettings(previous => ({ ...previous, [key]: value }));
    const applyThemeToDraft = (themeId: string) => {
        if (themeId !== settings.theme) appliedThemeRef.current = themeId;
        setDraft('theme', themeId);
    };
    const toggleBottomBarItem = (key: keyof BottomBarSettings, value: boolean) => {
        setLocalSettings(previous => ({ ...previous, bottomBar: { ...previous.bottomBar, [key]: value } }));
    };

    const shortcutOptions: { key: keyof BottomBarSettings; label: string }[] = [
        ...(!usesUnifiedControls ? [{ key: 'showIndex' as const, label: t.index }] : []),
        ...(!usesUnifiedControls || localSettings.bottomBar.showSideMenu === false ? [{ key: 'showSearch' as const, label: t.search }] : []),
        { key: 'showMemorization', label: t.memorizationStats },
        { key: 'showNotifications', label: t.reminders },
        { key: 'showDarkMode', label: t.darkMode + ' / ' + t.lightMode },
        { key: 'showBookmark', label: t.bookmark },
        { key: 'showPrayerMode', label: t.prayerMode },
        ...(!isNative && !(/iPad|iPhone|iPod/.test(navigator.userAgent)) ? [{ key: 'showFullscreen' as const, label: t.fullscreen }] : []),
        { key: 'showPageNavigation', label: t.pageNavigation },
    ];
    const reviewTools = [
        { icon: BookOpenText, label: t.wordReview.wordsTitle, onClick: () => setShowWords(true) },
        { icon: StickyNote, label: ayahToolsText(currentLanguage).notes, onClick: () => setShowNotes(true) },
        { icon: BookOpen, label: t.similarVersesAlert, onClick: onOpenMutashabihat },
        { icon: BarChart3, label: t.memorizationStats, onClick: onOpenMemorization },
        { icon: Calculator, label: t.verseCalculatorTitle, onClick: () => setShowVerseCalculator(true) },
        { icon: Mic, label: personalRecitationText(currentLanguage).recordingsLibrary, onClick: onOpenPersonalRecitations },
        ...(!usesUnifiedControls && !settings.bottomBar.showIndex ? [{ icon: BookOpenText, label: t.index, onClick: onOpenIndex }] : []),
        ...(!settings.bottomBar.showSearch && (!usesUnifiedControls || settings.bottomBar.showSideMenu === false)
            ? [{ icon: Search, label: t.search, onClick: onOpenSearch }] : []),
        ...(!settings.bottomBar.showBookmark ? [{ icon: Bookmark, label: t.bookmark, onClick: onTogglePageBookmark }] : []),
    ];

    return (
        <div data-settings-dialog dir={t.dir} role="dialog" aria-modal="true" aria-labelledby="settings-title"
            style={covered || feedbackOpen ? { display: 'none' } : undefined}
            data-covered={covered || feedbackOpen ? 'true' : undefined}
            className="settings-dialog app-modal dialog-harmonized fixed inset-0 z-[100] flex items-center justify-center bg-black/60"
            onKeyDown={event => {
                if (event.key !== 'Escape' || covered) return;
                event.stopPropagation();
                if (!closeChild()) onClose();
            }}>
            <div className="settings-window modal-size-large overflow-hidden shadow-2xl">
                <header className="settings-header" inert={confirmClose}>
                    <span className="settings-heading-icon"><SettingsIcon size={22} aria-hidden="true" /></span>
                    <div className="settings-heading-copy">
                        <h2 id="settings-title">{t.settingsTitle}</h2>
                        {hasUpdate && <small>{t.tinyUpdate}</small>}
                    </div>
                    <button type="button" className="settings-close modal-standard-close" aria-label={t.close} onClick={requestClose}>
                        <X size={22} aria-hidden="true" />
                    </button>
                </header>

                <div ref={scrollRef} data-settings-scroll className="settings-scroll" inert={confirmClose}>
                    <SettingsSection id="tools" title={labels.reviewTools} summary={labels.savedReadingTools}
                        icon={NotebookPen} active={section} onSelect={toggleSection}>
                        <div className="settings-action-list">
                            {reviewTools.map(({ icon: Icon, label, onClick }) => onClick && (
                                <button type="button" key={label} className="settings-action-row" onClick={onClick}>
                                    <Icon className="settings-action-icon" aria-hidden="true" />
                                    <span className="settings-action-label">{label}</span>
                                    <Disclosure className="settings-action-disclosure" aria-hidden="true" />
                                </button>
                            ))}
                        </div>
                    </SettingsSection>

                    <SettingsSection id="appearance" title={labels.appearance} summary={labels.appearanceSummary}
                        icon={Palette} active={section} onSelect={toggleSection}>
                        <label className="settings-option">
                            <Globe className="settings-action-icon" aria-hidden="true" />
                            <span className="settings-option-copy">{t.languages}</span>
                            <select className="settings-language-select" value={localSettings.language}
                                onChange={event => setDraft('language', event.target.value)}>
                                {Object.entries(LANGUAGE_NAMES).map(([code, name]) => <option key={code} value={code}>{name}</option>)}
                            </select>
                        </label>
                        <div className="settings-options-group">
                            <h4 className="settings-options-title">{t.colorThemes}</h4>
                            <div className="settings-theme-choices">
                                <button type="button" aria-pressed={localSettings.theme === DAY_THEME_ID}
                                    onClick={() => setDraft('theme', DAY_THEME_ID)}>{t.lightMode}</button>
                                <button type="button" aria-pressed={localSettings.theme === NIGHT_THEME_ID}
                                    onClick={() => setDraft('theme', NIGHT_THEME_ID)}>{t.darkMode}</button>
                                <button type="button" data-reading-high-contrast
                                    aria-pressed={localSettings.theme === HIGH_CONTRAST_THEME_ID}
                                    onClick={() => setDraft('theme', HIGH_CONTRAST_THEME_ID)}>{labels.highContrast}</button>
                            </div>
                            <button type="button" className="settings-action-row"
                                onClick={() => onOpenColorPicker(localSettings.theme, applyThemeToDraft)}>
                                <Palette className="settings-action-icon" aria-hidden="true" />
                                <span className="settings-action-label">{t.selectTheme}<small>{themeName}</small></span>
                                <span className="settings-theme-sample" aria-hidden="true" style={{ background: currentTheme.colors.background }} />
                                <Disclosure size={16} className="settings-action-disclosure" aria-hidden="true" />
                            </button>
                        </div>
                    </SettingsSection>

                    <SettingsSection id="notifications" title={labels.notifications} summary={labels.remindersSummary}
                        icon={Bell} active={section} onSelect={toggleSection}>
                        <div className="settings-action-list">
                            <button type="button" className="settings-action-row" onClick={onOpenReminders}>
                                <AlarmClock className="settings-action-icon" aria-hidden="true" />
                                <span className="settings-action-label">{t.reminders}</span>
                                <Disclosure className="settings-action-disclosure" aria-hidden="true" />
                            </button>
                            <button type="button" className="settings-action-row" onClick={onOpenNotifications}>
                                <Inbox className="settings-action-icon" aria-hidden="true" />
                                <span className="settings-action-label">{t.pushNotifCenterTitle}</span>
                                {notificationUnreadCount > 0 && <span className="settings-unread-count">
                                    {notificationUnreadCount > 99 ? '99+' : notificationUnreadCount}
                                </span>}
                                <Disclosure className="settings-action-disclosure" aria-hidden="true" />
                            </button>
                            {isPushSupported && <div data-push-notifications>
                                <button type="button" className="settings-action-row"
                                    disabled={isPushLoading || pushPermission === 'granted'}
                                    onClick={() => setShowPushConsentModal(true)}>
                                    {isPushLoading ? <Loader2 className="settings-action-icon animate-spin" aria-hidden="true" />
                                        : pushPermission === 'granted' ? <Check className="settings-action-icon" aria-hidden="true" />
                                        : <Bell className="settings-action-icon" aria-hidden="true" />}
                                    <span className="settings-action-label">
                                        {pushPermission === 'granted' ? t.pushNotifActive : t.pushNotifTitle}
                                        <small>{pushPermission === 'granted' ? t.pushNotifActiveDesc : t.pushNotifDesc}</small>
                                    </span>
                                </button>
                            </div>}
                        </div>
                    </SettingsSection>

                    <SettingsSection id="audio" title={labels.audioDownloads} summary={labels.audioSummary}
                        icon={Headphones} active={section} onSelect={toggleSection}>
                        <div className="settings-options-group">
                            <h4 className="settings-options-title">{t.soundSettings}</h4>
                            <SettingsToggle label={t.pageFlipSound} checked={localSettings.soundEnabled}
                                onChange={checked => setDraft('soundEnabled', checked)} />
                            <SettingsToggle label={t.wordAudioLongPress}
                                detail={isNative ? labels.offlineWordAudio : t.internetRequired}
                                checked={localSettings.enableWordLongPressAudio !== false}
                                onChange={checked => setDraft('enableWordLongPressAudio', checked)} />
                        </div>
                        <div className="settings-options-group">
                            <h4 className="settings-options-title">{t.offlineMode}</h4>
                            <div className="settings-action-list">
                                {!isNative && (
                                    <>
                                        {hasUpdate && !isStandalone && (
                                            <button type="button" className="settings-action-row" onClick={onUpdateApp}>
                                                <Download className="settings-action-icon" aria-hidden="true" />
                                                <span className="settings-action-label">{t.updateNow}<small>{t.updateDescription}</small></span>
                                            </button>
                                        )}
                                        <button type="button" className="settings-action-row"
                                            onClick={isStandalone ? onUpdateApp : handleInstallApp}
                                            disabled={isInstalling || (isStandalone && !hasUpdate)}>
                                            {isInstalling ? <Loader2 className="settings-action-icon animate-spin" aria-hidden="true" />
                                                : isStandalone && !hasUpdate ? <Check className="settings-action-icon" aria-hidden="true" />
                                                : <Download className="settings-action-icon" aria-hidden="true" />}
                                            <span className="settings-action-label">
                                                {hasUpdate ? t.appUpdateAvailableAlt : isStandalone ? t.appInstalledAlt : isInstalling ? t.startingInstallAlt : t.installApp}
                                                <small>{hasUpdate ? t.clickToInstallLatestAlt : isStandalone ? t.weWillUpdateCodeAlt : t.installFrameAlt}</small>
                                            </span>
                                        </button>
                                        <button type="button" id="tour-download-btn" className="settings-action-row"
                                            onClick={handleDownloadAllData} disabled={isDownloading || hasOfflineData}>
                                            {isDownloading ? <Loader2 className="settings-action-icon animate-spin" aria-hidden="true" />
                                                : hasOfflineData ? <Check className="settings-action-icon" aria-hidden="true" />
                                                : <Download className="settings-action-icon" aria-hidden="true" />}
                                            <span className="settings-action-label">
                                                {isDownloading ? t.updatingMushaf : hasOfflineData ? t.mushafUpdatedSaved : t.downloadMushaf}
                                                <small>{isDownloading ? t.waitUpdating.replace('{percent}', String(downloadProgress ?? 0))
                                                    : hasOfflineData ? t.browseOfflineNowAlt : t.downloadMushafDescription}</small>
                                            </span>
                                        </button>
                                        {downloadProgress !== null && <DownloadProgressBar progress={downloadProgress}
                                            message={downloadProgress === 100 ? t.downloadSuccess : undefined} color="dialog" />}
                                    </>
                                )}
                                <button type="button" className="settings-action-row" onClick={onOpenAudioDownload}>
                                    <Volume2 className="settings-action-icon" aria-hidden="true" />
                                    <span className="settings-action-label">{t.downloadAudioOptional}</span>
                                    <Disclosure className="settings-action-disclosure" aria-hidden="true" />
                                </button>
                                <button type="button" className="settings-action-row" onClick={onOpenTranslationManager}>
                                    <Globe className="settings-action-icon" aria-hidden="true" />
                                    <span className="settings-action-label">{t.manageTranslations}</span>
                                    <Disclosure className="settings-action-disclosure" aria-hidden="true" />
                                </button>
                            </div>
                        </div>
                    </SettingsSection>

                    <SettingsSection id="reading" title={labels.reading} summary={labels.readingSummary}
                        icon={BookOpenText} active={section} onSelect={toggleSection}>
                        <details data-verse-display-options className="settings-options-group" open>
                            <summary className="settings-options-title">{t.verseDisplayOptions}</summary>
                            <SettingsToggle label={t.colorStopSigns} checked={localSettings.colorStopSigns === true}
                                onChange={checked => setDraft('colorStopSigns', checked)} />
                            <SettingsToggle label={t.showSimilarVersesIndicators} detail={t.similarVersesIndicatorsDesc}
                                checked={localSettings.showMutashabihatIndicators}
                                onChange={checked => setDraft('showMutashabihatIndicators', checked)} />
                            <SettingsToggle label={t.quranWordMeanings} detail={t.wordMeaningsNote}
                                checked={localSettings.showWordMeanings !== false}
                                onChange={checked => setLocalSettings(previous => ({ ...previous, showWordMeanings: checked, wordMeaningsSource: 'new' }))} />
                        </details>

                        <details className="settings-options-group">
                            <summary className="settings-options-title">{t.gestureSettings}</summary>
                            <SettingsToggle label={readingViewText(currentLanguage).pinchGesture}
                                checked={localSettings.gesturePinchZoom !== false}
                                onChange={checked => setDraft('gesturePinchZoom', checked)} />
                            <SettingsToggle label={t.gestureTwoFingerTap} checked={localSettings.gestureTwoFingerTap !== false}
                                onChange={checked => setDraft('gestureTwoFingerTap', checked)} />
                            <SettingsToggle label={t.gestureDoubleTap} checked={localSettings.gestureDoubleTap !== false}
                                onChange={checked => setDraft('gestureDoubleTap', checked)} />
                            <SettingsToggle label={t.gestureSwipeUp} checked={localSettings.gestureSwipeUp !== false}
                                onChange={checked => setDraft('gestureSwipeUp', checked)} />
                        </details>

                        <details className="settings-options-group">
                            <summary className="settings-options-title">{usesUnifiedControls ? labels.moreShortcuts : t.bottomBarCustomization}</summary>
                            {shortcutOptions.map(({ key, label }) => (
                                <SettingsToggle key={key} label={label} checked={localSettings.bottomBar[key] === true}
                                    onChange={checked => toggleBottomBarItem(key, checked)} />
                            ))}
                        </details>
                    </SettingsSection>

                    <SettingsSection id="help" title={labels.help} summary={labels.helpSummary}
                        icon={HelpCircle} active={section} onSelect={toggleSection}>
                        <SettingsHelp t={t} onStartInteractiveTour={onStartInteractiveTour}
                            onOpenGuide={() => setShowHelpModal(true)} onOpenFeedback={() => openFeedback('settings_notes')} />
                    </SettingsSection>

                    <SettingsSection id="about" title={labels.about} summary={labels.aboutSummary}
                        icon={Shield} active={section} onSelect={toggleSection}>
                        <SettingsAbout t={t} onOpenShare={onOpenShare} />
                    </SettingsSection>
                </div>

                {hasChanges && !confirmClose && (
                    <div className="settings-actions" data-settings-actions>
                        <small>{labels.savePending}</small>
                        <button type="button" className="settings-cancel" onClick={requestClose}>{t.cancel}</button>
                        <button type="button" className="settings-save" onClick={handleSave}>{t.save}</button>
                    </div>
                )}
            </div>

            {confirmClose && (
                <div className="app-modal dialog-harmonized fixed inset-0 z-[200] flex">
                    <section className="settings-confirm modal-size-small" role="alertdialog" aria-modal="true"
                        aria-labelledby="settings-confirm-title" data-settings-confirm>
                        <header className="flex items-center justify-between gap-2 mb-2">
                            <h3 id="settings-confirm-title" className="modal-branded-title">
                                <ModalTitleIcon icon={Save} />{labels.saveBeforeClosing}
                            </h3>
                            <button type="button" className="modal-standard-close" aria-label={t.close} onClick={() => setConfirmClose(false)}><X aria-hidden="true" /></button>
                        </header>
                        <div className="settings-actions">
                            <button type="button" className="settings-cancel" autoFocus onClick={() => setConfirmClose(false)}>{labels.keepEditing}</button>
                            <button type="button" className="settings-cancel dialog-action--danger" onClick={onClose}>{labels.discard}</button>
                            <button type="button" className="settings-save" onClick={handleSave}>{labels.saveAndClose}</button>
                        </div>
                    </section>
                </div>
            )}

            {showPushConsentModal && (
                <div className="app-modal dialog-harmonized fixed inset-0 bg-black/50 z-[200] flex items-center justify-center p-4"
                    role="alertdialog" aria-modal="true" aria-labelledby="settings-push-title">
                    <div className="modal-size-small bg-[var(--bg-card)] rounded-2xl shadow-2xl p-6 border border-[var(--border-primary)]">
                        <header className="flex items-center justify-between gap-2">
                            <h3 id="settings-push-title" className="modal-branded-title text-lg font-bold">
                                <ModalTitleIcon icon={Bell} />{t.pushNotifConsentTitle}
                            </h3>
                            <button type="button" className="modal-standard-close" aria-label={t.close} onClick={() => setShowPushConsentModal(false)}><X aria-hidden="true" /></button>
                        </header>
                        <p className="mt-2 text-sm leading-relaxed">{t.pushNotifConsentBody}</p>
                        <div className="settings-actions mt-3">
                            <button type="button" className="settings-cancel" onClick={() => setShowPushConsentModal(false)}>
                                {t.pushNotifConsentCancel}
                            </button>
                            <button type="button" className="settings-save" disabled={isPushLoading} onClick={() => {
                                setShowPushConsentModal(false);
                                void requestPushPermission();
                            }}>
                                {t.pushNotifConsentAgree}
                            </button>
                        </div>
                    </div>
                </div>
            )}
            {showWords && <Suspense fallback={null}><WordsLibrary language={currentLanguage}
                onBeforeWordAudio={onBeforeWordAudio} onClose={() => setShowWords(false)} onNavigate={onNavigateToNote} /></Suspense>}
            {showNotes && <Suspense fallback={null}><NotesLibrary language={currentLanguage}
                onClose={() => setShowNotes(false)} onNavigate={async (surah, ayah) => {
                    if (onNavigateToNote) {
                        await onNavigateToNote(surah, ayah);
                        setShowNotes(false);
                    }
                }} /></Suspense>}
            <HowToUseGuide isOpen={showHelpModal} onClose={() => setShowHelpModal(false)} language={currentLanguage} />
            <VerseCalculatorModal isOpen={showVerseCalculator} onClose={() => setShowVerseCalculator(false)}
                currentLanguage={currentLanguage} memorizationRatings={memorizationRatings} />
        </div>
    );
}
