import React, { lazy, Suspense, useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import {
    AlarmClock, Archive, BarChart3, Bell, BookOpen, BookOpenText, Bookmark, Calculator, Check, ChevronDown, ChevronLeft, ChevronRight,
    CircleDot, Download, Eye, Globe, Headphones, HelpCircle, Inbox, ListOrdered, Loader2, Maximize, NotebookPen, Palette,
    LockKeyhole, MessageSquare, Mic, Moon, ScrollText, Share2, ZoomIn, PlayCircle, Save, Search, Settings as SettingsIcon, Shield, StickyNote, Volume2, X, type LucideIcon,
} from 'lucide-react';
import { Capacitor } from '@capacitor/core';
import { useFeedback } from '../contexts/FeedbackContext';
import { useOfflineManager } from '../hooks/useOfflineManager';
import { usePushNotifications } from '../hooks/usePushNotifications';
import { DAY_THEME_ID, HIGH_CONTRAST_THEME_ID, NIGHT_THEME_ID, getThemeById } from '../constants/themes';
import { translations, LANGUAGE_NAMES, type Language, type Translations } from '../i18n/translations';
import webSettingsText from '../i18n/webSettingsText.json';
import personalBackupText from '../i18n/personalBackupText.json';
import { ayahToolsText } from '../i18n/ayahToolsText';
import ModalTitleIcon from './ModalTitleIcon';
import { useWebShelfDialogPolicy } from './WebShelfDialogs';
import { isMoreShortcutEnabled } from '../utils/readingMoreShortcuts';
import { personalRecitationText } from '../i18n/personalRecitationText';
import { mushafTafsirControls } from '../i18n/guideTafsirText';
import editionLabels from '../i18n/webReadingEditionText.json';
import { readingViewText } from '../i18n/readingViewText';
import { webMushafShelfText } from '../i18n/webMushafShelfText';
import type { AppSettings, BottomBarSettings, MoreShortcut } from '../types';
import VerseCalculatorModal from './VerseCalculatorModal';
import DownloadProgressBar from './DownloadProgressBar';
import HowToUseGuide from './HowToUseGuide';
import PersonalBackupSettings from './PersonalBackupSettings';
import { WebSettingsAbout, WebSettingsHelp } from './WebSettingsSupport';
import './settings.css';

const isNative = Capacitor.isNativePlatform();
const WordsLibrary = lazy(() => import('./WordsLibrary'));
const NotesLibrary = lazy(() => import('./NotesLibrary'));

type Section = 'appearance' | 'reading' | 'audio' | 'downloads' | 'backup' | 'notifications' | 'tools' | 'help' | 'about';
export type SettingsDestination = 'appearance' | 'downloads' | 'backup' | 'help' | 'words' | 'notes' | 'calculator';

interface SettingsProps {
    isOpen: boolean;
    covered?: boolean;
    switchGuard?: React.MutableRefObject<((open: () => void) => void) | null>;
    onClose: () => void;
    settings: AppSettings;
    onSave: (settings: AppSettings) => void;
    currentLanguage: Language;
    tafsirPreferences?: ReactNode;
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
    onTogglePageBookmark?: () => void;
    isPageBookmarked?: boolean;
    onOpenReciterSelection?: () => void;
    onOpenQuiz?: () => void;
    onOpenPersonalRecitations?: () => void;
    showLegacyBottomBarOptions?: boolean;
    openMoreShortcuts?: boolean;
    initialDestination?: SettingsDestination;
    hasUpdate?: boolean;
    onUpdateApp?: () => void;
    memorizationRatings?: React.ComponentProps<typeof VerseCalculatorModal>['memorizationRatings'];
    onStartInteractiveTour?: () => void;
    highlightHelp?: boolean;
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

function SettingsToggle({ label, detail, checked, icon: Icon, shortcut, onChange }: {
    label: string;
    detail?: string;
    shortcut?: MoreShortcut;
    checked: boolean;
    icon?: LucideIcon;
    onChange: (checked: boolean) => void;
}) {
    const detailId = React.useId();
    return (
        <label className="settings-option">
            {Icon && <Icon className="settings-action-icon" aria-hidden="true" />}
            <span className="settings-option-copy">
                <span>{label}</span>
                {detail && <small id={detailId}>{detail}</small>}
            </span>
            <input type="checkbox" className="settings-switch" checked={checked} data-more-shortcut={shortcut}
                aria-label={label} aria-describedby={detail ? detailId : undefined}
                onChange={event => onChange(event.target.checked)} />
        </label>
    );
}

export default function Settings({
    isOpen, covered = false, switchGuard, onClose, settings, onSave, currentLanguage, tafsirPreferences,
    onBeforeWordAudio, onNavigateToNote, onOpenIndex, onOpenSearch, onOpenMemorization,
    onOpenReminders, onOpenNotifications, notificationUnreadCount = 0, onOpenMutashabihat, onOpenColorPicker,
    onTogglePageBookmark, isPageBookmarked = false, onOpenReciterSelection, onOpenQuiz,
    onOpenPersonalRecitations, showLegacyBottomBarOptions = isNative, openMoreShortcuts = false, initialDestination,
    hasUpdate = false, onUpdateApp, memorizationRatings = [], onStartInteractiveTour,
    highlightHelp = false, highlightOffline = false, onOpenShare, onOpenAudioDownload, onOpenTranslationManager,
}: SettingsProps) {
    const [localSettings, setLocalSettings] = useState<AppSettings>(settings);
    const [section, setSection] = useState<Section | null>(null);
    const [showWords, setShowWords] = useState(false);
    const [showHelpModal, setShowHelpModal] = useState(false);
    const [showNotes, setShowNotes] = useState(false);
    const [showVerseCalculator, setShowVerseCalculator] = useState(false);
    const [showPushConsentModal, setShowPushConsentModal] = useState(false);
    const [confirmClose, setConfirmClose] = useState(false);
    const afterClose = useRef<(() => void) | null>(null);
    const { docked, keepNavigationOpen } = useWebShelfDialogPolicy();
    const t = translations[currentLanguage];
    const labels = webSettingsText[currentLanguage];
    const Disclosure = t.dir === 'rtl' ? ChevronLeft : ChevronRight;
    const hasChanges = JSON.stringify(localSettings) !== JSON.stringify(settings);
    useEffect(() => {
        if (!switchGuard || !isOpen || !hasChanges) return;
        switchGuard.current = open => {
            afterClose.current = open;
            setConfirmClose(true);
        };
        return () => { switchGuard.current = null; };
    }, [switchGuard, isOpen, hasChanges]);
    useEffect(() => {
        if (!confirmClose) afterClose.current = null;
    }, [confirmClose]);
    const currentTheme = getThemeById(localSettings.theme);
    const themeKey = ('themeName_' + currentTheme.id.replace(/-/g, '_')) as keyof Translations;
    const themeLabel = t[themeKey];
    const themeName = currentTheme.id === HIGH_CONTRAST_THEME_ID ? labels.highContrast
        : typeof themeLabel === 'string' ? themeLabel : currentLanguage === 'ar' ? currentTheme.nameAr : currentTheme.name;

    const { openFeedback, closeFeedback, isOpen: feedbackOpen } = useFeedback();
    const hiddenByDialog = (covered || feedbackOpen) && !confirmClose;
    const {
        permissionStatus: pushPermission, isLoading: isPushLoading,
        requestPermission: requestPushPermission, refreshPermissionStatus, isPushSupported,
    } = usePushNotifications({ language: currentLanguage });
    const {
        downloadProgress, isDownloading, isStandalone, isInstalling, hasOfflineData,
        handleInstallApp, handleDownloadAllData,
    } = useOfflineManager(currentLanguage);

    const moreShortcutsRef = React.useRef<HTMLDetailsElement>(null);
    const scrollRef = React.useRef<HTMLDivElement>(null);
    const closeButton = React.useRef<HTMLButtonElement>(null);
    const sectionToScroll = React.useRef<Section | null>(null);

    React.useLayoutEffect(() => {
        if (!isOpen) return;
        const destinationSection = initialDestination === 'words' || initialDestination === 'notes' || initialDestination === 'calculator'
            ? 'tools' : initialDestination;
        const target = openMoreShortcuts ? 'reading'
            : destinationSection ?? (highlightHelp ? 'help' : highlightOffline ? (isNative ? 'audio' : 'downloads') : undefined);
        if (!target) return;
        sectionToScroll.current = target;
        setSection(target);
        if (initialDestination === 'words') setShowWords(true);
        if (initialDestination === 'notes') setShowNotes(true);
        if (initialDestination === 'calculator') setShowVerseCalculator(true);
    }, [isOpen, highlightHelp, highlightOffline, openMoreShortcuts, initialDestination]);

    React.useLayoutEffect(() => {
        const scroller = scrollRef.current;
        if (!isOpen || covered || feedbackOpen || !scroller || section === null || sectionToScroll.current !== section) return;
        if (openMoreShortcuts && section === 'reading' && moreShortcutsRef.current) {
            const options = moreShortcutsRef.current;
            options.open = true;
            const focus = options.querySelector<HTMLElement>('input:not(:checked)') ?? options.querySelector<HTMLElement>('summary');
            if (focus) {
                scroller.scrollTop += options.getBoundingClientRect().top - scroller.getBoundingClientRect().top - 8;
                focus.focus({ preventScroll: true });
            }
            sectionToScroll.current = null;
            return;
        }
        const button = scroller.querySelector<HTMLElement>('[data-settings-section-button="' + section + '"]');
        if (button) scroller.scrollTop += button.getBoundingClientRect().top - scroller.getBoundingClientRect().top - 8;
        if (initialDestination === 'backup' && section === 'backup') button?.focus({ preventScroll: true });
        sectionToScroll.current = null;
    }, [isOpen, covered, feedbackOpen, section, openMoreShortcuts, initialDestination]);

    React.useEffect(() => {
        if (isOpen && !covered && !feedbackOpen && !openMoreShortcuts && initialDestination !== 'backup'
            && !showWords && !showNotes && !showVerseCalculator) closeButton.current?.focus({ preventScroll: true });
    }, [isOpen, covered, feedbackOpen, openMoreShortcuts, initialDestination, showWords, showNotes, showVerseCalculator]);

    React.useEffect(() => { setLocalSettings(settings); }, [settings]);

    React.useEffect(() => {
        if (isOpen) refreshPermissionStatus();
    }, [isOpen, refreshPermissionStatus]);

    const closeChild = useCallback(() => {
        if (feedbackOpen) closeFeedback();
        else if (showWords) setShowWords(false);
        else if (showNotes) setShowNotes(false);
        else if (showHelpModal) setShowHelpModal(false);
        else if (showVerseCalculator) setShowVerseCalculator(false);
        else if (showPushConsentModal) setShowPushConsentModal(false);
        else if (confirmClose) setConfirmClose(false);
        else if (section !== null) setSection(null);
        else if (hasChanges) setConfirmClose(true);
        else return false;
        return true;
    }, [feedbackOpen, closeFeedback, showWords, showNotes, showHelpModal, showVerseCalculator,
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
    const finishClose = () => {
        const open = afterClose.current;
        afterClose.current = null;
        onClose();
        open?.();
    };
    const handleSave = () => {
        onSave(localSettings);
        finishClose();
    };
    const toggleSection = (id: Section) => setSection(current => current === id ? null : id);
    const setDraft = <Key extends keyof AppSettings,>(key: Key, value: AppSettings[Key]) =>
        setLocalSettings(previous => ({ ...previous, [key]: value }));
    const toggleBottomBarItem = (key: keyof BottomBarSettings, value: boolean) => {
        setLocalSettings(previous => ({ ...previous, bottomBar: { ...previous.bottomBar, [key]: value } }));
    };

    const canUseFullscreen = !isNative && !(/iPad|iPhone|iPod/.test(navigator.userAgent));
    const shortcutOptions: { key: keyof BottomBarSettings; label: string }[] = [
        { key: 'showIndex', label: t.index },
        { key: 'showSearch', label: t.search },
        { key: 'showMemorization', label: t.memorizationStats },
        { key: 'showNotifications', label: t.reminders },
        { key: 'showDarkMode', label: t.darkMode + ' / ' + t.lightMode },
        { key: 'showBookmark', label: t.bookmark },
        { key: 'showPrayerMode', label: t.prayerMode },
        ...(canUseFullscreen ? [{ key: 'showFullscreen' as const, label: t.fullscreen }] : []),
        { key: 'showPageNavigation', label: t.pageNavigation },
    ];
    const shelfLabels = webMushafShelfText(currentLanguage);
    const bookmarkLabel = isNative ? t.bookmark : shelfLabels.pageBookmark ?? t.bookmark;
    const pinnedShortcuts = [
        { label: editionLabels[currentLanguage].tajweed, icon: BookOpen },
        { label: mushafTafsirControls[currentLanguage][0], icon: ScrollText },
        { label: readingViewText(currentLanguage).open, icon: ZoomIn },
        { label: t.search, icon: Search },
        { label: editionLabels[currentLanguage].colors.openLessons, icon: BookOpenText },
        { label: t.prayerMode, icon: CircleDot },
        { label: bookmarkLabel, icon: Bookmark },
        { label: t.showAll, icon: Eye },
        { label: t.feedback, icon: MessageSquare },
    ];
    const moreShortcutOptions: { id: MoreShortcut; label: string; icon: LucideIcon }[] = [
        { id: 'recordings-library', label: personalRecitationText(currentLanguage).recordingsLibrary, icon: Mic },
        { id: 'theme', label: t.darkMode + ' / ' + t.lightMode, icon: Moon },
        { id: 'help', label: t.help, icon: HelpCircle },
        { id: 'reminders', label: t.reminders, icon: AlarmClock },
        { id: 'download', label: t.installAndDownload, icon: Download },
        { id: 'notifications', label: t.notifications, icon: Inbox },
        { id: 'stats', label: t.memorizationStats, icon: BarChart3 },
        { id: 'share', label: t.shareWebsite, icon: Share2 },
        ...(canUseFullscreen ? [{ id: 'fullscreen' as const, label: t.fullscreen, icon: Maximize }] : []),
        { id: 'page-navigation', label: t.pageNavigation, icon: ChevronRight },
    ];
    const reviewTools = [
        { icon: BookOpenText, label: t.wordReview.wordsTitle, onClick: () => setShowWords(true) },
        { icon: StickyNote, label: ayahToolsText(currentLanguage).notes, onClick: () => setShowNotes(true) },
        { icon: BookOpen, label: t.similarVersesAlert, onClick: onOpenMutashabihat },
        { icon: BarChart3, label: t.memorizationStats, onClick: onOpenMemorization },
        { icon: Calculator, label: t.verseCalculatorTitle, onClick: () => setShowVerseCalculator(true) },
        { icon: Mic, label: personalRecitationText(currentLanguage).recordingsLibrary, onClick: onOpenPersonalRecitations },
        { icon: BookOpen, label: t.webMutashabihatQuiz.entry, onClick: onOpenQuiz },
        { icon: ListOrdered, label: t.index, onClick: onOpenIndex },
        { icon: Search, label: t.search, onClick: onOpenSearch },
        { icon: Bookmark, label: bookmarkLabel, onClick: onTogglePageBookmark },
    ];

    const downloadActions = (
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
            {onOpenAudioDownload && <button type="button" className="settings-action-row" onClick={onOpenAudioDownload}>
                <Volume2 className="settings-action-icon" aria-hidden="true" />
                <span className="settings-action-label">{isNative ? t.downloadAudioOptional : t.tourDownloadRecitationsTitle}</span>
                <Disclosure className="settings-action-disclosure" aria-hidden="true" />
            </button>}
            {onOpenTranslationManager && <button type="button" className="settings-action-row" onClick={onOpenTranslationManager}>
                <Globe className="settings-action-icon" aria-hidden="true" />
                <span className="settings-action-label">{t.manageTranslations}</span>
                <Disclosure className="settings-action-disclosure" aria-hidden="true" />
            </button>}
        </div>
    );

    return (
        <div data-settings-dialog dir={t.dir} role="dialog" aria-modal={!docked} aria-labelledby="settings-title"
            style={hiddenByDialog ? { display: 'none' } : confirmClose && covered ? { zIndex: 200001 } : undefined}
            data-covered={hiddenByDialog ? 'true' : undefined}
            className="settings-dialog app-modal dialog-harmonized fixed inset-0 z-[100] flex items-center justify-center bg-black/60"
            onKeyDown={event => {
                if (event.key !== 'Escape' || hiddenByDialog) return;
                event.stopPropagation();
                if (!closeChild()) onClose();
            }}>
            <div className="settings-window modal-size-large modal-fit-content overflow-hidden shadow-2xl">
                <header className="settings-header" inert={confirmClose}>
                    <span className="settings-heading-icon"><SettingsIcon size={22} aria-hidden="true" /></span>
                    <div className="settings-heading-copy">
                        <h2 id="settings-title">{t.settingsTitle}</h2>
                        {hasUpdate && <small>{t.tinyUpdate}</small>}
                    </div>
                    <button ref={closeButton} type="button" className="settings-close modal-standard-close" aria-label={t.close} onClick={requestClose}>
                        <X size={22} aria-hidden="true" />
                    </button>
                </header>

                <div ref={scrollRef} data-settings-scroll className="settings-scroll" inert={confirmClose}>
                    <SettingsSection id="tools" title={labels.reviewTools} summary={labels.savedReadingTools}
                        icon={NotebookPen} active={section} onSelect={toggleSection}>
                        <div className="settings-action-list">
                            {reviewTools.map(({ icon: Icon, label, onClick }) => onClick && (
                                <button type="button" key={label} className="settings-action-row" onClick={onClick}>
                                    <Icon className="settings-action-icon" aria-hidden="true" fill={Icon === Bookmark && isPageBookmarked ? "currentColor" : "none"} />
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
                        {tafsirPreferences}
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
                                onClick={() => onOpenColorPicker(localSettings.theme, theme => setDraft('theme', theme))}>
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

                    <SettingsSection id="audio" title={isNative ? labels.audioDownloads : shelfLabels.audio}
                        summary={isNative ? labels.audioSummary : t.soundSettings} icon={Headphones} active={section} onSelect={toggleSection}>
                        <div className="settings-options-group">
                            {isNative && <h4 className="settings-options-title">{t.soundSettings}</h4>}
                            {onOpenReciterSelection && <button type="button" className="settings-action-row" onClick={onOpenReciterSelection}>
                                <PlayCircle className="settings-action-icon" aria-hidden="true" />
                                <span className="settings-action-label">{isNative ? t.ayahRecitation : shelfLabels.recitationPlayer ?? t.ayahRecitation}</span>
                                <Disclosure className="settings-action-disclosure" aria-hidden="true" />
                            </button>}
                            <SettingsToggle label={t.pageFlipSound} checked={localSettings.soundEnabled}
                                onChange={checked => setDraft('soundEnabled', checked)} />
                            <SettingsToggle label={isNative ? t.wordAudioLongPress : t.wordReview.playWordLabel}
                                detail={labels.offlineWordAudio}
                                checked={localSettings.enableWordLongPressAudio !== false}
                                onChange={checked => setDraft('enableWordLongPressAudio', checked)} />
                        </div>
                        {isNative && (
                            <div className="settings-options-group">
                                <h4 className="settings-options-title">{t.offlineMode}</h4>
                                {downloadActions}
                            </div>
                        )}
                    </SettingsSection>

                    {!isNative && (
                        <>
                            <SettingsSection id="downloads" title={t.installAndDownload} summary={t.saveOfflineDesc}
                                icon={Download} active={section} onSelect={toggleSection}>
                                {downloadActions}
                            </SettingsSection>
                            <SettingsSection id="backup" title={personalBackupText[currentLanguage].title} summary={personalBackupText[currentLanguage].device}
                                icon={Archive} active={section} onSelect={toggleSection}>
                                <PersonalBackupSettings language={currentLanguage} />
                            </SettingsSection>
                        </>
                    )}

                    <SettingsSection id="reading" title={labels.reading} summary={labels.readingSummary}
                        icon={BookOpenText} active={section} onSelect={toggleSection}>
                        <SettingsToggle label={t.prayerMode} icon={CircleDot} checked={localSettings.prayerMode}
                            onChange={checked => setDraft('prayerMode', checked)} />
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

                        {!isNative && <details ref={moreShortcutsRef} data-settings-more-shortcuts className="settings-options-group">
                            <summary className="settings-options-title">{labels.moreShortcuts}</summary>
                            {pinnedShortcuts.map(({ label, icon: Icon }) => (
                                <div key={label} className="settings-option" data-pinned-more-shortcut>
                                    <Icon className="settings-action-icon" aria-hidden="true" />
                                    <span className="settings-option-copy">{label}</span>
                                    <LockKeyhole size={16} className="settings-action-disclosure" role="img" aria-label={labels.fixedShortcut} />
                                </div>
                            ))}
                            {moreShortcutOptions.map(({ id, label, icon }) => (
                                <SettingsToggle key={id} shortcut={id} label={label} icon={icon}
                                    checked={isMoreShortcutEnabled(localSettings, id)}
                                    onChange={checked => setLocalSettings(previous => ({
                                        ...previous, moreShortcuts: { ...previous.moreShortcuts, [id]: checked },
                                    }))} />
                            ))}
                        </details>}

                        {showLegacyBottomBarOptions && <details className="settings-options-group">
                            <summary className="settings-options-title">{t.bottomBarCustomization}</summary>
                            {shortcutOptions.map(({ key, label }) => (
                                <SettingsToggle key={key} label={label} checked={localSettings.bottomBar[key] === true}
                                    onChange={checked => toggleBottomBarItem(key, checked)} />
                            ))}
                        </details>}
                    </SettingsSection>

                    <SettingsSection id="help" title={isNative ? labels.help : t.help} summary={labels.helpSummary}
                        icon={HelpCircle} active={section} onSelect={toggleSection}>
                        <WebSettingsHelp t={t} language={currentLanguage} onStartInteractiveTour={onStartInteractiveTour}
                            onOpenFeedback={() => openFeedback('settings_notes')} onOpenGuide={() => setShowHelpModal(true)} />
                    </SettingsSection>

                    <SettingsSection id="about" title={labels.about} summary={labels.aboutSummary}
                        icon={Shield} active={section} onSelect={toggleSection}>
                        <WebSettingsAbout t={t} language={currentLanguage} onOpenShare={onOpenShare} native={isNative} />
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
                            <button type="button" className="settings-cancel dialog-action--danger" onClick={finishClose}>{labels.discard}</button>
                            <button type="button" className="settings-save" onClick={handleSave}>{labels.saveAndClose}</button>
                        </div>
                    </section>
                </div>
            )}

            {showPushConsentModal && (
                <div className="app-modal dialog-harmonized fixed inset-0 bg-black/50 z-[200] flex items-center justify-center p-4"
                    role="alertdialog" aria-modal="true" aria-labelledby="settings-push-title">
                    <div className="max-w-md bg-[var(--bg-card)] rounded-2xl shadow-2xl p-6 border border-[var(--border-primary)]">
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
                         if (!keepNavigationOpen) setShowNotes(false);
                    }
                }} /></Suspense>}
            <HowToUseGuide isOpen={showHelpModal} onClose={() => setShowHelpModal(false)} language={currentLanguage} />
            <VerseCalculatorModal isOpen={showVerseCalculator} onClose={() => setShowVerseCalculator(false)}
                currentLanguage={currentLanguage} memorizationRatings={memorizationRatings} />
        </div>
    );
}
