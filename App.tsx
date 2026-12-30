Warning: truncated output (original token count: 53435)
Total output lines: 4728

import { useWebReadingEditions } from './hooks/useWebReadingEditions';
import type { TajweedLearningScreen } from './components/TajweedLearningSheet';
import type { LessonPassage } from './i18n/tajweedLessonTypes';
import { personalRecitationText } from './i18n/personalRecitationText';
import { isLocalReciter, listLocalReciters, OWN_RECITER_ID, subscribeLocalRecitations, type LocalReciter, type RecitationVerse } from './services/personalRecitations';
import { dismissDialogStep } from './hooks/useDialogBack';
import { WebTafsirEditionControls, WebTajweedColors } from './components/WebReadingEditions';
import { WebMobileRecitationPlayer, WebMobileShelf, WebShelfContext, WebShelfHeader, WebShelfNavigation, WebShelfPages, WebShelfReadingHeading, type MobileRecitationPlayerHandle, type ShelfAction, type ShelfGroups } from './components/WebMushafShelf';
import { WebShelfDialogs, WebShelfDialogPolicy, WebShelfDialogTarget, useDesktopWebShelf, useWideWebShelf } from './components/WebShelfDialogs';
import { webShelfTourSteps } from './utils/webShelfTourSteps';
import type { ReadingPracticeTab } from './components/WebReadingPracticePanel';
import type { SettingsDestination } from './components/Settings';
import { isReaderShortcutEnabled } from './utils/readingMoreShortcuts';
import { webMushafShelfText } from './i18n/webMushafShelfText';
import { readingViewText } from './i18n/readingViewText';
import { readingControlsText } from './i18n/readingControlsText';
import { ayahToolsText } from './i18n/ayahToolsText';
import { ayahVoiceRecorderText } from './i18n/ayahVoiceRecorderText';
import { mushafTafsirControls } from './i18n/guideTafsirText';
import webEditionLabels from './i18n/webReadingEditionText.json';
import webSettingsLabels from './i18n/webSettingsText.json';
import backupText from './i18n/personalBackupText.json';
import { PERSONAL_BACKUP_RESTORED, readLocalBookmarksAndRatings } from './services/personalBackup';
import { resizeMushafPager } from './utils/resizeMushafPager';
import React, { useState, useEffect, useLayoutEffect, useCallback, useRef, useMemo, startTransition, lazy, Suspense } from 'react';
import { flushSync } from 'react-dom';
import { Capacitor, registerPlugin } from '@capacitor/core';
const nativeReadingLayout = registerPlugin<{ setOriginalLayout(options: { enabled: boolean }): Promise<void> }>('MushafSystemBars');
import MeasurementConsent from './components/MeasurementConsent';
import VisitorCounter from './components/VisitorCounter';
import { useSearchImmersiveRestore } from './hooks/useSearchImmersiveRestore';
import './utils/androidSystemBars.css';
import { Share } from '@capacitor/share';
import { StatusBar, Style } from '@capacitor/status-bar';
import AlarmSound from './src/plugins/AlarmSound';
import { Badge } from '@capawesome/capacitor-badge';
const isNative = Capacitor.isNativePlatform();
import { Loader2, ChevronRight, Menu, Sun, Moon, Bookmark, ChevronLeft, Type, Search, Bell, BarChart3, ListChecks, Settings as SettingsIcon, MousePointer2, Maximize, Minimize, ZoomIn, CircleDot, Mic, HelpCircle, Inbox, AlarmClock, Download, Share2, Eye, Archive, BookOpen, BookOpenText, Calculator, Layers3, ListOrdered, Palette, PlayCircle, ScrollText, Shield, StickyNote, Volume2 } from 'lucide-react';
import { Swiper, SwiperSlide } from 'swiper/react';
import { Virtual } from 'swiper/modules';
import 'swiper/css/virtual';
import type { Swiper as SwiperClass } from 'swiper';
import 'swiper/css';

import clsx from 'clsx';
import Header from './components/Header';
import QPCV2PageRenderer from './components/QPCV2PageRenderer';
import WordMeaningTooltip, { type WordMeaningDetails } from './components/WordMeaningTooltip';
import EnlargedReadingView, { clampReadingSize } from './components/EnlargedReadingView';
import { ReadingUiScaleProvider, ReadingDialogScale } from './components/ReadingUiScale';
import SurahIndex from './components/SurahIndex';
const SearchModal = lazy(() => import('./components/SearchModal'));
import NotificationManager from './components/NotificationManager';
const MemorizationStats = lazy(() => import('./components/MemorizationStats'));
import Toast from './components/Toast';
const Settings = lazy(() => import('./components/Settings'));
const WebShelfTour = lazy(() => import('./components/WebShelfTour'));
const TajweedLearningSheet = lazy(() => import('./components/TajweedLearningSheet'));
const RecordAyahModal = lazy(() => import('./components/RecordAyahModal'));
const PersonalRecitationsModal = lazy(() => import('./components/PersonalRecitationsModal'));
const ReciterSurahsSheet = lazy(() => import('./components/ReciterSurahsSheet'));
const AyahOptionsModal = lazy(() => import('./components/AyahOptionsModal'));
const SurahRatingModal = lazy(() => import('./components/SurahRatingModal'));
const MutashabihatModal = lazy(() => import('./components/MutashabihatModal'));
const MutashabihatIndex = lazy(() => import('./components/MutashabihatIndex'));
const WebMutashabihatQuiz = lazy(() => import('./components/WebMutashabihatQuiz'));
const MutashabihatSelectorModal = lazy(() => import('./components/MutashabihatSelectorModal'));
const HowToUseGuide = lazy(() => import('./components/HowToUseGuide'));
import SocialShareModal from './components/SocialShareModal';
import FloatingSideMenu from './components/FloatingSideMenu';
const AudioDownloadModal = lazy(() => import('./components/AudioDownloadModal'));
import { LocalNotifications } from '@capacitor/local-notifications';

import { getProcessedMutashabihat, findMutashabihatForAyah, findAllMutashabihatForAyah, getMergedMutashabihaForAyah } from './utils/mutashabihatProcessor';
import { Mutashabiha } from './types';
import TourWelcomeModal from './components/TourWelcomeModal';

const EMPTY_ARRAY: any[] = [];
const RECORDING_SHOW_AYAH_KEY = 'mushaf-recording-show-ayah';
const FULLSCREEN_DISPLAY_QUERY = '(display-mode: fullscreen)';

function returnToReaderControl(...controls: Array<HTMLElement | null>) {
  requestAnimationFrame(() => {
    const target = controls.find(control => control?.isConnected && control.getClientRects().length)
      ?? document.querySelector<HTMLElement>('[data-mobile-shelf-trigger]');
    target?.focus({ preventScroll: true });
  });
}

import TourClickOverlay from './components/TourClickOverlay';
import PrayerModeButton from './components/PrayerModeButton';
import FullscreenExitButton from './components/FullscreenExitButton';
import SplashScreen from './components/SplashScreen';
import LanguageSelection from './components/LanguageSelection';
import InitialLanguageDownload from './components/InitialLanguageDownload';
import { watchWebWordMeaningUpdates } from './services/webWordMeanings';
import { ViewMode, LocationData, VerseBookmark, Ayah, PageData, NotificationItem, MemorizationRating, SurahRating, AppSettings, type MoreShortcut } from './types';
import { fetchPage, getAyahPage, getAyahPageSync, getCachedPageAyahs, getCachedPageFirstAyah, getJuzForPage } from './services/quranService';
import { getAyahText } from './utils/ayahTextHelper';
import { calculateMutashabihatSimilarity } from './utils/similarityCalculator';
import { TOTAL_PAGES } from './constants';
import { SURAHS } from './constants/surahData';
import ColorPickerModal from './components/ColorPickerModal';
import { translations, Language } from './i18n/translations';
import { HIGH_CONTRAST_THEME_ID, THEMES, getThemeById } from './constants/themes';
import { startTour } from './utils/TourManager';
import { applyDynamicSystemBars } from './utils/systemBars';

import { useAyahAudio } from './hooks/useAyahAudio';
import { useWakeLock } from './hooks/useWakeLock';
import FloatingAudioPlayer from './components/FloatingAudioPlayer';
const TranslationManagerModal = lazy(() => import('./components/TranslationManagerModal'));
import AudioSettingsModal from './components/AudioSettingsModal';
import { PLAYBACK_SPEEDS } from './constants/playbackSpeeds';
import { formatNumber, getGlobalAyahNumber, getAyahFromGlobalNumber } from './utils/quranUtils';
import { setSwipeActive } from './utils/swipeStore';
import { useNotifications } from './hooks/useNotifications';
import InAppNotificationsModal from './components/InAppNotificationsModal';
import PushNotificationCenter from './components/PushNotificationCenter';
import { useNotificationStore } from './hooks/useNotificationStore';
import { usePushNotifications } from './hooks/usePushNotifications';

// ⭐ المنبهات الافتراضية - تظهر للمستخدم الجديد عند أول تشغيل
// name فارغ = يتم بناء العرض ديناميكياً من surahNumber + t.surahNames
// 🔄 إصدار المنبهات - عند رفعه يتم مسح القديمة وإعادة الحقن تلقائياً
const ALARMS_VERSION = 3;

const DEFAULT_ALARM_NOTIFICATIONS: NotificationItem[] = [
  {
    id: 'default-alarm-kahf',
    name: SURAHS.find(s => s.number === 18)?.name || 'الكهف',
    isEnabled: false,
    isAlarm: true,
    sound: '/islamic_song.mp3',
    type: 'weekly',
    days: [5],
    times: ['10:00'],
    category: 'surah',
    metadata: {
      surahNumber: 18,
      startPage: 293,
      endPage: 304,
      startAyah: 1,
      endAyah: 110,
    },
  },
  {
    id: 'default-alarm-mulk',
    name: SURAHS.find(s => s.number === 67)?.name || 'الملك',
    isEnabled: false,
    isAlarm: true,
    sound: '/islamic_song.mp3',
    type: 'daily',
    days: [0, 1, 2, 3, 4, 5, 6],
    times: ['23:00'],
    category: 'surah',
    metadata: {
      surahNumber: 67,
      startPage: 562,
      endPage: 563,
      startAyah: 1,
      endAyah: 30,
    },
  },
  {
    id: 'default-alarm-baqarah',
    name: SURAHS.find(s => s.number === 2)?.name || 'البقرة',
    isEnabled: false,
    isAlarm: true,
    sound: '/islamic_song.mp3',
    type: 'weekly',
    days: [1, 4],
    times: ['16:00'],
    category: 'surah',
    metadata: {
      surahNumber: 2,
      startPage: 2,
      endPage: 49,
      startAyah: 1,
      endAyah: 286,
    },
  },
];

// --- STABLE SWIPER CONFIGURATION ---
const SWIPER_MODULES: any[] = [Virtual];

// Full page list for the virtualized pager. Swiper's Virtual module mounts only
// a small window of slides around the active one, so swiping renders ONLY the
// single newly-entering page (not a 3-slide recenter). Stable module-level
// reference so it's never recreated.
const ALL_PAGES: number[] = Array.from({ length: TOTAL_PAGES }, (_, i) => i + 1);

// Run a (heavy, non-critical) task off the startup critical path. Used to keep
// large background JSON loads from blocking first paint / interactivity.
const runWhenIdle = (cb: () => void, fallbackDelay = 2500) => {
  if (typeof (window as any).requestIdleCallback === 'function') {
    (window as any).requestIdleCallback(cb, { timeout: 6000 });
  } else {
    setTimeout(cb, fallbackDelay);
  }
};

// Returns a referentially-stable callback that ALWAYS calls the latest version
// of `fn` (kept fresh in a ref every render). This is critical here: App is huge
// and re-renders on every page change. If the handlers passed into the page
// renderer (onRateAyah, onOpenMutashabihat, …) got a NEW identity each render,
// React.memo on QPCV2PageRenderer would bust and ALL ~5 mounted pages would
// fully re-render (hundreds of glyphs each) on every single flip — the freeze.
// Stable references mean only the entering/leaving page re-renders.
function useStableCallback<T extends (...args: any[]) => any>(fn: T): T {
  const ref = useRef(fn);
  ref.current = fn;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useCallback(((...args: any[]) => ref.current(...args)) as T, []);
}

// Integrations
import { FeedbackProvider, useFeedback } from './contexts/FeedbackContext';
import FeedbackModal from './components/FeedbackModal';
import BetaBadge from './components/BetaBadge';
import BottomBarFeedbackButton from './components/BottomBarFeedbackButton';

// Internal component to handle automatic audio closure when modals open
const ModalMonitor: React.FC<{
  modals: boolean[],
  onCloseAudio: () => void,
  preserveAudio?: boolean,
  onClosePrayerMode?: () => void
}> = ({ modals, onCloseAudio, preserveAudio, onClosePrayerMode }) => {
  const { isOpen: isFeedbackOpen } = useFeedback();

  useEffect(() => {
    // If any modal local state is true OR the feedback context state is true
    const isAnyModalOpen = modals.some(m => !!m) || isFeedbackOpen;
    if (isAnyModalOpen && !preserveAudio) {
      onCloseAudio();
    }

    // ⭐ New: Specifically close prayer mode only when Feedback opens (as requested)
    if (isFeedbackOpen && onClosePrayerMode) {
      onClosePrayerMode();
    }
  }, [modals, isFeedbackOpen, onCloseAudio, preserveAudio, onClosePrayerMode]);

  return null;
};

const DEFAULT_SETTINGS: AppSettings = {
  language: 'ar',
  theme: 'classic-mushaf',
  textBrightness: 100,
  backgroundBrightness: 0,
  soundEnabled: false,
  bottomBar: {
    showIndex: true,
    showSearch: false,
    showMemorization: false,
    showNotifications: false,
    showDarkMode: true,
    showFontSize: false,  // Ø­Ø°Ù  Ø²Ø± ØªØ¨Ø¯ÙŠÙ„ Ø§Ù„Ø®Ø· - Ø§Ù„ØªØ­Ø¬ÙŠÙ… ØªÙ„Ù‚Ø§Ø¦ÙŠ
    showBookmark: true,
    showPrayerMode: true,
    showFullscreen: true,
    showPageNavigation: false,
  },
  defaultFontSize: 'medium',  // ÙˆØ³Ø· Ù„Ù„Ù…ÙˆØ¨Ø§ÙŠÙ„ØŒ ØµØºÙŠØ± Ù„Ù„ÙƒÙ…Ø¨ÙŠÙˆØªØ±ØŒ ÙƒØ¨ÙŠØ± Ù„Ù„ØªØ§Ø¨Ù„Øª
  lineSpacing: 1.5,
  pageMargins: 20,
  colorStopSigns: true,
  prayerMode: false,
  showMutashabihatIndicators: true,
  enableWordLongPressAudio: true,
  gesturePinchZoom: true,
  showWordMeanings: true,
  wordMeaningsSource: 'new',
};

export default function App() {
  useEffect(watchWebWordMeaningUpdates, []);
  const [isTouchDevice, setIsTouchDevice] = useState(false);
  const [isLandscapeMode, setIsLandscapeMode] = useState(false);
  const ayahAudio = useAyahAudio({
    onAudioError: (msg: string) => {
      setToastMessage(msg);
      setPlayingAyahId(null);
    },
    onMissingRecording: globalAyahNumber => {
      const verse = getAyahFromGlobalNumber(globalAyahNumber);
      if (!verse) return;
      const language = settings.language as Language;
      const name = translations[language]?.surahNames?.[verse.surahNumber - 1] ?? SURAHS[verse.surahNumber - 1].name;
      setPlayingAyahId(null);
      setToastMessage(personalRecitationText(language).missing(name, verse.ayahNumber.toLocaleString(language)));
    },
  });

  // ⭐ Wake Lock: إضاءة الشاشة - ساعة واحدة عند الفتح + دائم أثناء التلاوة
  useWakeLock(ayahAudio.isPlayingSeq);

  useEffect(() => {
    const checkTouch = () => {
      // Check for coarse pointer (touch) or no hover capability
      const hasCoarsePointer = window.matchMedia('(pointer: coarse)').matches;
      const noHover = window.matchMedia('(hover: none)').matches;
      setIsTouchDevice(hasCoarsePointer || noHover);
    };

    checkTouch();

    const checkOrientation = () => {
      const landscape = window.matchMedia('(orientation: landscape)').matches;
      const isMobileOrTablet = window.innerWidth <= 1440;
      setIsLandscapeMode(landscape && isMobileOrTablet);
    };

    checkOrientation();
    window.addEventListener('resize', checkTouch);
    window.addEventListener('resize', checkOrientation);
    window.addEventListener('orientationchange', checkOrientation);

    // Disable Context Menu (Right Click) globally for Native feeling
    const handleContextMenu = (e: MouseEvent) => {
      e.preventDefault();
    };
    window.addEventListener('contextmenu', handleContextMenu);

    return () => {
      window.removeEventListener('resize', checkTouch);
      window.removeEventListener('resize', checkOrientation);
      window.removeEventListener('orientationchange', checkOrientation);
      window.removeEventListener('contextmenu', handleContextMenu);
    };
  }, []);

  // Handle Global Toast Events (from hooks)
  useEffect(() => {
    const handleToastEvent = (e: any) => {
      const { message } = e.detail;
      if (message) setToastMessage(message);
    };
    window.addEventListener('showToast', handleToastEvent);
    
    return () => {
      window.removeEventListener('showToast', handleToastEvent);
    };
  }, []);

  const [settings, setSettings] = useState<AppSettings>(() => {
    try {
      const saved = localStorage.getItem('quran_app_settings');
      let finalSettings = DEFAULT_SETTINGS;

      // Remove legacy 'theme' key if exists (was causing issues)
      localStorage.removeItem('theme');

      if (saved) {
        const parsed = { ...DEFAULT_SETTINGS, ...JSON.parse(saved) };
        // Merge bottomBar with defaults (in case new keys were added)
        parsed.bottomBar = { ...DEFAULT_SETTINGS.bottomBar, ...parsed.bottomBar };

        // Validate theme - if old theme doesn't exist, use default
        const themeExists = THEMES.some(t => t.id === parsed.theme);
        if (!themeExists) {
          parsed.theme = 'classic-mushaf';
        }

        // Migration: Enable prayer mode for existing users (one-time)
        if (!localStorage.getItem('prayer_mode_migrated')) {
          parsed.bottomBar.showPrayerMode = true;
          localStorage.setItem('prayer_mode_migrated', '1');
        }

        localStorage.setItem('quran_app_settings', JSON.stringify(parsed));
        finalSettings = parsed;
      }

      // Set CSS variables immediately to prevent flash
      const theme = getThemeById(finalSettings.theme);
      document.documentElement.style.setProperty('--bg-primary', theme.colors.background);
      document.documentElement.style.setProperty('--bg-secondary', theme.colors.secondary);
      document.documentElement.style.setProperty('--bg-card', theme.colors.cardBg);
      document.documentElement.style.setProperty('--text-primary', theme.colors.text);
      document.documentElement.style.setProperty('--border-primary', theme.colors.border);
      document.documentElement.style.setProperty('--accent-primary', theme.colors.primary);
      document.documentElement.style.setProperty('--accent-color', theme.colors.accent);
      
      if (theme.isDark) {
        document.documentElement.classList.add('dark');
      } else {
        document.documentElement.classList.remove('dark');
      }

      return finalSettings;
    } catch {
      return DEFAULT_SETTINGS;
    }
  });

  const t = translations[settings.language as Language] || translations['ar'];
  const isRTL = t.dir === 'rtl';
  const paintedThemeRef = useRef(settings.theme);

  useEffect(() => {
    localStorage.setItem('quran_app_settings', JSON.stringify(settings));
  }, [settings]);

  // Update the reading surface and glyph palette in the same paint. Cross-
  // fading opposite text colors against the new background makes glyphs vanish.
  useLayoutEffect(() => {
    const theme = getThemeById(settings.theme);
    const root = document.documentElement;
    const switching = paintedThemeRef.current !== settings.theme;
    paintedThemeRef.current = settings.theme;
    if (switching) root.classList.add('mushaf-theme-switching');

    if (theme.isDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }

    root.style.setProperty('--bg-primary', theme.colors.background);
    root.style.setProperty('--bg-secondary', theme.colors.secondary);
    root.style.setProperty('--bg-card', theme.colors.cardBg);
    root.style.setProperty('--text-primary', theme.colors.text);
    root.style.setProperty('--border-primary', theme.colors.border);
    root.style.setProperty('--accent-primary', theme.colors.primary);
    root.style.setProperty('--accent-color', theme.colors.accent);

    // Set direction and language metadata
    root.setAttribute('dir', t.dir);
    root.setAttribute('lang', settings.language);

    // Sync HTML/Body backgrounds to theme color to fix safe-area gap
    let hexColor = theme.colors.background.trim();
    if (hexColor.startsWith('#') && hexColor.length === 4) {
      hexColor = '#' + hexColor[1] + hexColor[1] + hexColor[2] + hexColor[2] + hexColor[3] + hexColor[3];
    }
    document.documentElement.style.backgroundColor = hexColor;
    document.body.style.backgroundColor = hexColor;

    // Update meta theme-color
    let metaThemeColor = document.querySelector("meta[name='theme-color']");
    if (metaThemeColor) {
      metaThemeColor.setAttribute("content", hexColor);
    }

    // Dynamically update Native System Bars with Camouflage logic (DISABLED for Immersive Mode)
    // if (isNative) {
    //   applyDynamicSystemBars(theme.colors.background);
    // }
    let firstFrame = 0, secondFrame = 0;
    if (switching) firstFrame = requestAnimationFrame(() => {
      secondFrame = requestAnimationFrame(() => root.classList.remove('mushaf-theme-switching'));
    });
    return () => {
      cancelAnimationFrame(firstFrame);
      cancelAnimationFrame(secondFrame);
      root.classList.remove('mushaf-theme-switching');
    };
  }, [settings.theme, settings.language, t.dir]);

  // Force disable window scrolling programmatically (except in landscape for scrolling)
  useEffect(() => {
    const updateOverflow = () => {
      const isLandscape = window.matchMedia('(orientation: landscape)').matches;
      // Desktop detection matching the renderer logic
      const isDesktop = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

      if ((isLandscape && !isDesktop) || isDesktop) {
        // السماح بالتمرير للديسكتوب وللموبايل في الوضع الأفقي
        document.documentElement.style.overflow = 'auto';
        document.body.style.overflow = 'auto';
        document.documentElement.style.height = 'auto';
        document.body.style.height = 'auto';
        document.body.style.minHeight = '100dvh';
      } else {
        // منع التمرير في الوضع العمودي للموبايل والتابلت
        document.documentElement.style.overflow = 'hidden';
        document.body.style.overflow = 'hidden';
        document.documentElement.style.height = '100%';
        document.body.style.height = '100%';
      }
      document.body.style.width = '100%';
    };

    updateOverflow();
    window.addEventListener('resize', updateOverflow);
    window.addEventListener('orientationchange', updateOverflow);

    return () => {
      // Clean up
      document.body.style.overflow = '';
      document.documentElement.style.overflow = '';
      window.removeEventListener('resize', updateOverflow);
      window.removeEventListener('orientationchange', updateOverflow);
    };
  }, []);

  const [currentPage, setCurrentPage] = useState<number>(() => {
    const saved = localStorage.getItem('quran_last_page');
    return saved ? parseInt(saved, 10) : 1;
  });
  const [pageData, setPageData] = useState<PageData | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [showSplash, setShowSplash] = useState(true);
  const [showLanguageSelection, setShowLanguageSelection] = useState(false);
  const [initialDownloadLanguage, setInitialDownloadLanguage] = useState<string | null>(() => localStorage.getItem('qur…41435 tokens truncated…alPage) finalPage = 1;

            if (ayah !== undefined && surah !== undefined) {
              navigateToReaderAyah(finalPage, surah, ayah);
            } else setCurrentPage(finalPage);
          }}
          t={t}
        />

        {/* ⭐ مركز إشعارات Push الخارجية */}
        <PushNotificationCenter
          isOpen={isPushCenterOpen}
          onClose={() => setIsPushCenterOpen(false)}
          currentLanguage={settings.language as Language}
          onNavigateToPage={(page, ayah, surah) => {
            let finalPage = page;
            if (!finalPage && surah !== undefined) {
              const surahInfo = SURAHS.find(s => s.number === surah);
              if (surahInfo) finalPage = surahInfo.startPage;
            }
            if (!finalPage) finalPage = 1;

            if (ayah !== undefined && surah !== undefined) {
              navigateToReaderAyah(finalPage, surah, ayah);
            } else setCurrentPage(finalPage);
          }}
        />

        {
          ratingModalData && !recordingVerse && (
            <Suspense fallback={null}>
            <ReadingDialogScale><AyahOptionsModal
              isOpen={!!ratingModalData}
              onClose={() => setRatingModalData(null)}
              surahNumber={ratingModalData.surah}
              ayahNumber={ratingModalData.ayah}
              currentRating={getAyahRating(ratingModalData.surah, ratingModalData.ayah)}
              onPlay={() => handlePlaySingleAyah(ratingModalData.surah, ratingModalData.ayah)}
              onRecord={isNative ? undefined : () => openRecording(ratingModalData)}
              onRate={(r) => handleSaveRating(r)}
              onBookmark={() => {
                if (pageData) {
                  const foundAyah = pageData.ayahs.find((a: any) =>
                    a.numberInSurah === ratingModalData.ayah &&
                    (a.surah?.number === ratingModalData.surah)
                  );

                  if (foundAyah) {
                    toggleVerseBookmark(foundAyah);
                  } else {
                    const ayahObj: any = {
                      number: ratingModalData.ayah,
                      text: "...",
                      numberInSurah: ratingModalData.ayah,
                      juz: pageData.ayahs[0]?.juz || 1,
                      page: currentPage,
                      surah: { number: ratingModalData.surah, name: "", englishName: "", englishNameTranslation: "", revelationType: "" }
                    };
                    toggleVerseBookmark(ayahObj);
                  }
                }
              }}
              isBookmarked={verseBookmarks.some(vb => vb.id === `${currentPage}-${ratingModalData.surah}-${ratingModalData.ayah}`)}
              language={settings.language as Language}
              hasMutashabihat={!!findMutashabihatForAyah(ratingModalData.surah, ratingModalData.ayah, actualMutashabihatData)}
              selectedReciterId={selectedReciterId}
              shareMutashabihat={findAllMutashabihatForAyah(ratingModalData.surah,ratingModalData.ayah,actualMutashabihatData)}
              onOpenMutashabihat={() => {
                handleOpenMutashabihat(ratingModalData.surah, ratingModalData.ayah);
                setMutashabihatReturnAyah({surah:ratingModalData.surah,ayah:ratingModalData.ayah});
              }}
              tafsir={((window as any).__ma3anyData || {})[`${ratingModalData.surah}:${ratingModalData.ayah}`]?._tafsir}
              onOpenTranslationManager={() => setIsTranslationManagerOpen(true)}
            /></ReadingDialogScale>
            </Suspense>
          )
        }

        {
          surahRatingModalData && (
            <Suspense fallback={null}>
            <ReadingDialogScale><SurahRatingModal
              isOpen={!!surahRatingModalData}
              onClose={() => setSurahRatingModalData(null)}
              surahNumber={surahRatingModalData}
              currentRating={getSurahRating(surahRatingModalData)}
              onRate={(rating) => handleSaveSurahRating(surahRatingModalData, rating)}
              onRateAyah={handleSaveAyahRatingDirect}
              ayahCount={SURAHS.find(s => s.number === surahRatingModalData)?.ayahCount || 1}
              language={settings.language as Language}
            /></ReadingDialogScale>
            </Suspense>
          )
        }

        <ColorPickerModal
          isOpen={isColorPickerOpen}
          onClose={() => {
            setIsColorPickerOpen(false);
            setSettingsThemePicker(undefined);
          }}
          currentThemeId={settingsThemePicker?.theme ?? settings.theme}
          language={settings.language}
          onApplyTheme={(themeId) => {
            if (settingsThemePicker) {
              settingsThemePicker.apply(themeId);
              setSettingsThemePicker(undefined);
            } else {
              setSettings(prev => ({ ...prev, theme: themeId }));
            }
            setIsColorPickerOpen(false);
          }}
          t={t}
        />

        {tajweedLearningScreen && (
          <ReadingDialogScale fullScreen>
            <Suspense fallback={<div className="app-modal dialog-harmonized fixed inset-0 z-[1250] flex items-center justify-center" role="status">
              <p className="rounded-xl bg-[var(--bg-card)] px-5 py-3">{t.loading}</p>
            </div>}>
              <TajweedLearningSheet screen={tajweedLearningScreen} language={settings.language}
                currentPage={currentPage} currentSurah={pageData?.ayahs[0]?.surah?.number}
                onNavigate={navigateTajweedLessons} onOpenWitness={openTajweedWitness} />
            </Suspense>
          </ReadingDialogScale>
        )}
        {recordingVerse && (
          <Suspense fallback={null}>
            <ReadingDialogScale>
              <RecordAyahModal {...recordingVerse} language={settings.language as Language}
                switchGuard={dockWebTools ? recordingSwitchGuard : undefined}
                onBeforeCapture={() => {
                  stopAudio();
                  setPlayingAyahId(null);
                }}
                showAyahText={showRecordingAyah}
                onShowAyahTextChange={show => {
                  setShowRecordingAyah(show);
                  try { localStorage.setItem(RECORDING_SHOW_AYAH_KEY, String(show)); } catch { /* Keep the in-memory preference. */ }
                }}
                onClose={closeRecording}
                onSaveAndNext={recordingVerse.ayah < (SURAHS[recordingVerse.surah - 1]?.ayahCount ?? 0)
                  ? () => setRecordingVerse(current => current === recordingVerse
                    ? { surah: current.surah, ayah: current.ayah + 1, autoStart: true }
                    : current)
                  : undefined}
                onShare={() => {
                  setRecordings({ initialVerse: { surah: recordingVerse.surah, ayah: recordingVerse.ayah }, focusExport: true });
                  setRatingModalData(null);
                  setRecordingVerse(null);
                }} />
            </ReadingDialogScale>
          </Suspense>
        )}
        {recordings && !recordingVerse && (
          <ReadingDialogScale fullScreen>
            <Suspense fallback={null}>
              <PersonalRecitationsModal {...recordings} language={settings.language as Language}
                onOpenRecording={isNative ? undefined : openRecording}
                onOpenImportedSurah={handleOpenRecordedSurah}
                onClose={() => setRecordings(null)} />
            </Suspense>
          </ReadingDialogScale>
        )}
        {reciterSurahs && (
          <ReadingDialogScale>
            <Suspense fallback={null}>
              <ReciterSurahsSheet reader={reciterSurahs} language={settings.language as Language}
                onOpenSurah={handleOpenRecordedSurah} onClose={() => setReciterSurahs(null)} />
            </Suspense>
          </ReadingDialogScale>
        )}
        {!showWebShelf && tajweedControls && <div className="web-tajweed-overlay" dir={t.dir}>{tajweedControls}</div>}
        {isWebMutashabihatQuizOpen && (
          <Suspense fallback={null}>
            <ReadingDialogScale fullScreen>
              <WebMutashabihatQuiz key={webPractice.session} page={currentPage} data={actualMutashabihatData} language={settings.language} t={t}
                initialTab={webPractice.tab} keepModePickerOpen={showWebShelf && !mobileWeb}
                currentMode={viewMode} toggleState={toggleState} onSelectMode={handleSetMode}
                onClose={closeWebMutashabihatQuiz} onNavigate={(page, surah, ayah) => {
                  navigateToReaderAyah(page, surah, ayah);
                  if (!keepNavigationOpen) closeWebMutashabihatQuiz();
                }} />
            </ReadingDialogScale>
          </Suspense>
        )}

        {isMutashabihatIndexOpen && (
          <Suspense fallback={null}>
            <ReadingDialogScale fullScreen><MutashabihatIndex
              isOpen
              onClose={() => setIsMutashabihatIndexOpen(false)}
              mutashabihatData={actualMutashabihatData}
              isDarkMode={currentTheme.isDark}
              initialSurahId={mutashabihatIndexSurah}
              initialAyahId={mutashabihatIndexAyah}
              onNavigateToAyah={async (surah, ayah) => {
                const page = await getAyahPage(surah, ayah);
                navigateToReaderAyah(page, surah, ayah);
                if (!keepNavigationOpen) setIsMutashabihatIndexOpen(false);
              }}
              t={t}
              language={settings.language as Language}
            /></ReadingDialogScale>
          </Suspense>
        )}

        {isMutashabihatModalOpen && (
          <Suspense fallback={null}>
            <ReadingDialogScale><MutashabihatModal
              isOpen
              onClose={() => {setIsMutashabihatModalOpen(false);setMutashabihatReturnAyah(null);}}
              onBack={() => {setIsMutashabihatModalOpen(false);if(mutashabihatReturnAyah)setRatingModalData(mutashabihatReturnAyah);setMutashabihatReturnAyah(null);}}
              mutashabiha={currentMutashabiha}
              mutashabihatData={actualMutashabihatData}
              language={settings.language as Language}
              onNavigateToAyah={async (surah, ayah) => {
                const page = await getAyahPage(surah, ayah);
                navigateToReaderAyah(page, surah, ayah);
                if (!keepNavigationOpen) setIsMutashabihatModalOpen(false);
              }}
              onOpenInIndex={(surah, ayah) => {
                setMutashabihatIndexSurah(surah);
                setMutashabihatIndexAyah(ayah);
                setIsMutashabihatModalOpen(false);
                setIsMutashabihatIndexOpen(true);
              }}
              onDeleteSimilarAyah={handleDeleteSimilarAyah}
              onAddSimilarAyah={handleAddSimilarAyah}
            /></ReadingDialogScale>
          </Suspense>
        )}

        {isSelectorOpen && (
          <Suspense fallback={null}>
            <ReadingDialogScale><MutashabihatSelectorModal
              isOpen
              onClose={() => setIsSelectorOpen(false)}
              onSelect={handleSelectSimilarAyah}
              language={settings.language}
              lockedSurah={selectorIsInsideSurah ? currentMutashabiha?.sourceAyah.surahNumber : undefined}
              excludedSurah={!selectorIsInsideSurah ? currentMutashabiha?.sourceAyah.surahNumber : undefined}
            /></ReadingDialogScale>
          </Suspense>
        )}

        <ReadingDialogScale><AudioSettingsModal
            isOpen={isAudioSettingsOpen}
            onClose={() => setIsAudioSettingsOpen(false)}
            currentLanguage={settings.language as Language}
            settings={audioSettings}
            onApply={(newSettings) => {
                setAudioSettings(newSettings);
                setIsAudioSettingsOpen(false);
                if (showWebShelf) openAudioPlayer();
                // Restart playback if was playing or if just applied
                ayahAudio.stopAudio();
                startPagePlayback(selectedReciterId, newSettings);
            }}
        /></ReadingDialogScale>

        {/* Alarm Dismiss Overlay - Guaranteed visible on all devices */}
        {
          activeAlarm && (
            <div
              data-shelf-alarm
              style={{
                position: 'fixed',
                top: 0,
                left: 0,
                right: 0,
                bottom: 0,
                zIndex: 999999,
                backgroundColor: 'rgba(220, 38, 38, 0.95)',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'white',
                opacity: 1,
                visibility: 'visible',
              }}
            >
              {/* Pulsing bell icon */}
              <div style={{ position: 'relative', marginBottom: '2rem' }}>
                <div style={{
                  position: 'absolute', inset: 0,
                  backgroundColor: 'rgba(255,255,255,0.2)',
                  borderRadius: '50%',
                  animation: 'alarmPulse 1s ease-in-out infinite',
                }} />
                <div style={{
                  position: 'relative',
                  backgroundColor: 'white',
                  padding: '2rem',
                  borderRadius: '50%',
                  boxShadow: '0 25px 50px -12px rgba(0,0,0,0.5)',
                }}>
                  <Bell size={64} className="text-red-600" style={{ animation: 'alarmBounce 0.8s ease-in-out infinite' }} />
                </div>
              </div>

              <h2 style={{
                fontSize: '1.75rem',
                fontWeight: 'bold',
                marginBottom: '0.5rem',
                textAlign: 'center',
                padding: '0 1rem',
              }}>{
                activeAlarm.metadata?.surahNumber
                  ? t.surahNames[activeAlarm.metadata.surahNumber - 1]
                  : (activeAlarm.name || t.alarmMessage)
              }</h2>

              <p style={{
                fontSize: '1.25rem',
                opacity: 0.9,
                marginBottom: '3rem',
                textAlign: 'center',
              }}>{t.alarmMessage}</p>

              {/* Stop Alarm Button - Large and prominent for mobile */}
              <button
                onClick={() => {
                  stopAlarmAudio();
                }}
                style={{
                  backgroundColor: 'white',
                  color: '#dc2626',
                  padding: '1rem 3rem',
                  borderRadius: '9999px',
                  fontSize: '1.5rem',
                  fontWeight: 900,
                  boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)',
                  border: 'none',
                  cursor: 'pointer',
                  minWidth: '200px',
                  minHeight: '60px',
                }}
              >
                {t.stopAlarm}
              </button>

              {/* Snooze Feature */}
              <div style={{ 
                marginTop: '1.5rem', 
                display: 'flex', 
                alignItems: 'center', 
                justifyContent: 'center',
                backgroundColor: 'rgba(255,255,255,0.2)',
                borderRadius: '9999px',
                border: '1px solid rgba(255,255,255,0.4)',
                padding: '0.25rem 0.5rem'
              }}>
                {/* Increase Button (+) */}
                <button 
                  onClick={() => setSnoozeDuration(prev => Math.min(prev + 5, 60))}
                  style={{
                    color: 'white',
                    background: 'none',
                    border: 'none',
                    fontSize: '1.5rem',
                    cursor: 'pointer',
                    padding: '0.5rem 1rem',
                    opacity: snoozeDuration >= 60 ? 0.5 : 1
                  }}
                  disabled={snoozeDuration >= 60}
                >
                  +
                </button>

                {/* Snooze Execute Button */}
                <button
                  onClick={async () => {
                    if (!activeAlarm) return;

                    // إيقاف الصوت وإزالة مستمعي الهز والأزرار
                    stopAlarmAudio();
                    
                    const snoozeTime = new Date(Date.now() + snoozeDuration * 60000);
                    const snoozeYear = snoozeTime.getFullYear();
                    const snoozeMonth = String(snoozeTime.getMonth() + 1).padStart(2, '0');
                    const snoozeDate = String(snoozeTime.getDate()).padStart(2, '0');
                    const snoozeDateStr = `${snoozeYear}-${snoozeMonth}-${snoozeDate}`;
                    
                    const snoozeHour = snoozeTime.getHours().toString().padStart(2, '0');
                    const snoozeMinute = snoozeTime.getMinutes().toString().padStart(2, '0');
                    const snoozeTimeStr = `${snoozeHour}:${snoozeMinute}`;

                    const snoozeId = `snooze_${Date.now()}`;
                    const snoozeNotification: any = {
                      id: snoozeId,
                      name: `⏰ غفوة: ${activeAlarm.name || t.alarmMessage}`,
                      isEnabled: true,
                      isAlarm: true,
                      type: 'once',
                      days: [],
                      times: [snoozeTimeStr],
                      targetDate: snoozeDateStr,
                      sound: activeAlarm.sound || 'islamic_song.mp3',
                      metadata: activeAlarm.metadata
                    };

                    setNotifications(prev => {
                      const updated = [...prev, snoozeNotification];
                      localStorage.setItem('quran_alarm_notifications', JSON.stringify(updated));
                      return updated;
                    });
                    
                    if (isNative) {
                      try {
                        const { LocalNotifications } = await import('@capacitor/local-notifications');
                        const nativeSnoozeId = Math.floor(Math.random() * 1000000) + 1000000;
                        await LocalNotifications.schedule({
                          notifications: [{
                            id: nativeSnoozeId,
                            title: snoozeNotification.name,
                            body: `تذكير التأجيل بعد ${snoozeDuration} دقائق`,
                            schedule: { at: snoozeTime, allowWhileIdle: true },
                            channelId: 'quran_critical_alarm_v1',
                            sound: snoozeNotification.sound,
                            autoCancel: false,
                            extra: snoozeNotification.metadata || {}
                          }]
                        });
                      } catch (e) {}
                    }
                    
                    setToastMessage(settings.language === 'ar' ? `تم تأجيل المنبه لمدة ${snoozeDuration} دقيقة` : `Snoozed for ${snoozeDuration} min`);
                    setActiveAlarm(null);
                  }}
                  style={{
                    backgroundColor: 'transparent',
                    color: 'white',
                    padding: '0.5rem 1rem',
                    fontSize: '1.1rem',
                    fontWeight: 600,
                    border: 'none',
                    cursor: 'pointer',
                    minWidth: '150px'
                  }}
                >
                  {settings.language === 'ar' ? `التأخير ${snoozeDuration} دقائق` : `Snooze ${snoozeDuration} min`}
                </button>

                {/* Decrease Button (-) */}
                <button 
                  onClick={() => setSnoozeDuration(prev => Math.max(prev - 5, 5))}
                  style={{
                    color: 'white',
                    background: 'none',
                    border: 'none',
                    fontSize: '1.5rem',
                    cursor: 'pointer',
                    padding: '0.5rem 1rem',
                    opacity: snoozeDuration <= 5 ? 0.5 : 1
                  }}
                  disabled={snoozeDuration <= 5}
                >
                  -
                </button>
              </div>

              {/* Inline keyframes for guaranteed animation */}
              <style>{`
                @keyframes alarmPulse {
                  0%, 100% { transform: scale(1); opacity: 0.5; }
                  50% { transform: scale(1.5); opacity: 0; }
                }
                @keyframes alarmBounce {
                  0%, 100% { transform: translateY(0); }
                  50% { transform: translateY(-10px); }
                }
              `}</style>
            </div>
          )
        }
        </WebShelfDialogs>

        {toastMessage && (
          <Toast message={toastMessage} actions={toastActions} onClose={() => {
            setToastMessage(null);
            setToastActions(undefined);
          }} />
        )}

        {/* Prayer Mode Overlay Button (only when enabled and fullscreen is not blocking logic, though it can overlay fullscreen) */}
        {/* Prayer Mode Overlay Button - Hide when overlays are open */}
        {
          settings.prayerMode && !isIndexOpen && !isSettingsOpen && !isSearchOpen && !isMemorizationStatsOpen && !isNotificationOpen && (
            <PrayerModeButton
              t={t}
              onNextPage={handleNextPage}
              onDismiss={() => {
                setSettings(prev => ({ ...prev, prayerMode: false }));
              }}
            />
          )
        }

        {/* Fullscreen Exit Button - Hide when overlays are open */}
        {
          isFullscreen && !(showWebShelf && desktopFullscreen) &&
          !isIndexOpen && !isSettingsOpen && !isSearchOpen && !isMemorizationStatsOpen && !isNotificationOpen && (
            <FullscreenExitButton
              onDismiss={toggleFullScreen}
              currentPage={currentPage}
              t={t}
            />
          )
        }
        {shelfTourOpen && (
          <Suspense fallback={null}>
            <WebShelfTour stepIndex={shelfTourStep} language={language} t={t} mobile={mobileShelf}
              onStepChange={setShelfTourStep} onDismiss={finishShelfTour} />
          </Suspense>
        )}
        <WebShelfDialogs>
        <TourWelcomeModal
          isOpen={!desktopShelfLayout && showTourWelcome}
          onStart={handleStartTour}
          onClose={handleCloseTourWelcome}
          t={t}
        />
        </WebShelfDialogs>

        <TourClickOverlay
          isOpen={showTourClickOverlay}
          onComplete={handleClickTutorialComplete}
          t={t}
        />

        <WebShelfDialogs>
        {isHowToUseOpen && (
          <Suspense fallback={null}>
            <HowToUseGuide
              isOpen
              onClose={() => setIsHowToUseOpen(false)}
              language={settings.language as Language}
            />
          </Suspense>
        )}
        </WebShelfDialogs>
      </div >
    </FeedbackProvider >
    </WebShelfDialogPolicy.Provider>
    </WebShelfDialogTarget.Provider>
    </ReadingUiScaleProvider>
  );
}

