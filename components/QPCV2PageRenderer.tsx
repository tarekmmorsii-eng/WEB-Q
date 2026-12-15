import { getWebTajweedWordFont, webTajweedFamily, webTajweedPalette } from '../services/webTajweedFont';
import { getWebTafsirPassage, type WebTafsirEdition } from '../services/webMushafTafsir';
import { guideTafsirAyahUnavailable } from '../i18n/guideTafsirText';
import { useWordReviews, wordReviewKey, WordReview } from '../services/wordReview';

/**
 * QPC V2 Page Renderer - Merged Version
 * Combines V2 Data Logic (Correct Line Breaks) with V1 Features (Styling, Interactivity, Masking).
 */

import React, { useState, useEffect, useMemo, useRef, useCallback, useLayoutEffect } from 'react';
import clsx from 'clsx';
import { ViewMode, MemorizationRating, VerseBookmark, Mutashabiha } from '../types';
import { Bookmark, WifiOff } from 'lucide-react';
import WordMeaningTooltip from './WordMeaningTooltip';
import { STOP_SIGNS } from '../src/generated/stopSigns';
import { SURAHS } from '../constants/surahData'; // Or local SURAH_NAMES if defined there
import SurahFrame from './SurahFrame';
import DecorativePageFrame from './DecorativePageFrame';
import { PAGE_DIVISIONS } from '../constants/pageDivisions';
import { JUZ_SECTIONS } from '../constants';
import { translations, Language } from '../i18n/translations';
import { getMushafData, saveMushafData } from '../utils/db';
import { getWbwData, getWbwWordMeaning } from '../services/translationStorageService';
import { useLanguageDataVersion } from '../hooks/useLanguageDataVersion';
import { hasWbwSupport } from '../utils/translationMapper';
import { findAllMutashabihatForAyah } from '../utils/mutashabihatProcessor';
import { formatNumber } from '../utils/quranUtils';
import { useWordByWordAudio } from '../hooks/useWordByWordAudio';
import { LINE_STYLE_OVERRIDES } from '../constants/lineOverrides';
import { subscribeSwipeActive, isSwipeActive } from '../utils/swipeStore';

// --- Constants ---
const CENTERED_SURAHS = new Set([112, 113, 114, 110, 108, 107, 111, 106, 101, 89, 88, 80, 55, 53, 13]);

// --- Font pre-warming ---
// Each Mushaf page has its OWN ~150KB QCF v2 font (pN-v2). The page's glyphs
// (PUA codepoints) are INVISIBLE until that page's font is decoded, so turning
// to a page whose font isn't warm causes a ~0.5s blank delay. We decode the
// fonts for a window of upcoming/previous pages AHEAD of time so the swap is
// instant on swipe. This touches NOTHING about layout/data — only font decode.
const warmedFontPages = new Set<number>();
const ensurePageFontStyle = (p: number) => {
    const fontName = `p${p}-v2`;
    const styleId = `font-v2-p${p}`;
    if (!document.getElementById(styleId)) {
        const style = document.createElement('style');
        style.id = styleId;
        // block (not swap): during any residual load window the text stays
        // INVISIBLE rather than flashing garbage PUA glyphs.
        style.textContent = `@font-face { font-family: '${fontName}'; src: url('/fonts/v2/p${p}.woff2') format('woff2'); font-display: block; }`;
        document.head.appendChild(style);
    }
};
const ensurePageFontWarm = (p: number) => {
    if (p < 1 || p > 604 || typeof document === 'undefined') return;
    ensurePageFontStyle(p);
    if (warmedFontPages.has(p)) return;
    warmedFontPages.add(p);
    // Trigger an actual decode now (registered @font-face required first).
    const fonts = (document as any).fonts;
    if (fonts?.load) {
        fonts.load(`1em 'p${p}-v2'`).catch(() => { /* ignore */ });
    }
};

// --- Cold-jump font gate ---
// A direct jump (page-number search, surah index, bookmark, history, deep
// link) lands on a page whose ~150KB font has never been fetched. The page's
// text is PUA codepoints that render as garbage glyphs in any fallback font,
// so with font-display:swap the user saw ~seconds of mojibake until the real
// font decoded. We keep the loading spinner on screen until THIS page's font
// is actually decoded (fonts.load resolves), so the first paint of the page
// is already in the correct Mushaf font. A safety timeout unblocks the render
// if the font never arrives (font-display:block then shows blank, never
// garbage). Covers ALL cold jumps since every navigation path renders here.
const fontReadyPages = new Map<number, true>(); // decoded-once pages: re-jumps skip the gate
const FONT_GATE_TIMEOUT = 4000;

const requestPageFont = (p: number, onReady: () => void) => {
    if (typeof document === 'undefined') { onReady(); return; }
    ensurePageFontStyle(p);
    const fontName = `p${p}-v2`;
    let done = false;
    const finish = (decoded: boolean) => {
        if (done) return;
        done = true;
        // Only cache "ready" on a real decode; a timeout release must not
        // poison the map, or a later jump would skip the gate prematurely.
        if (decoded) fontReadyPages.set(p, true);
        onReady();
    };
    const fonts = (document as any).fonts;
    if (fonts?.load) {
        fonts.load(`1em '${fontName}'`).then(() => finish(true)).catch(() => finish(false));
    } else {
        finish(false);
    }
    // Safety valve: never trap the user on the spinner if the font stalls.
    setTimeout(() => finish(false), FONT_GATE_TIMEOUT);
};

// Synchronous readiness probe. fonts.check() answers instantly whether this
// family is already decoded, so warm pages (swipes back to a visited page)
// commit synchronously with ZERO spinner flash — the gate only engages for
// genuinely cold fonts. Falls back to our records when the API is missing.
const isPageFontReady = (p: number): boolean => {
    const fonts = (document as any).fonts;
    if (fonts?.check) return fonts.check(`1em 'p${p}-v2'`);
    return fontReadyPages.has(p);
};

// --- Processed-page cache ---
// The 3-slide carousel shifts its window on every swipe, so 2 of the 3 page
// renderers re-process a page that was ALREADY processed in another slot. That
// redundant CPU work on every swipe is what makes rapid consecutive swipes
// stall. processPageData is a pure function of (page, meaning flags), so we
// memoize its output across all instances and across swipes. Keyed to include
// the meanings-ready state so it never serves stale (meaning-less) data once
// __ma3anyData finishes loading.
const processedPageCache = new Map<string, AdaptedPage>();

// --- Fit-lines cache (avoids re-measuring already-aligned pages) ---
// fitLines forces a layout read per line (clientWidth/offsetWidth). On the
// 3-slide carousel, 2 of the 3 slots re-render a page that was ALREADY aligned
// in another slot — re-measuring it every swipe is wasted forced-reflow work.
// The fit result is a PURE function of (page + deviceType + orientation +
// fontSize + viewMode) once the page's own font is decoded, so we memoize the
// resolved per-line transforms and replay them on a hit (writes only, no reads).
//
// Keyed to include every input the fit depends on; when any of those global
// settings changes the whole map is cleared (old values are invalid for the new
// layout). Bounded to the most recent pages so it never grows without limit.
type FitLineEntry = { scale: number | null; origin: string };
type FitPageEntry = { byLineIdx: Record<number, FitLineEntry>; lineCount: number };
const fitCache = new Map<string, FitPageEntry>();
const FIT_CACHE_LIMIT = 50;
let fitCacheGen = ''; // last seen `${deviceType}|${orientation}|${fontSize}|${mode}`
const clearFitCache = () => fitCache.clear();
// Touch a cache slot: insert + evict the oldest entry past the cap (Map keeps
// insertion order, so keys().next().value is the oldest).
const storeFitCache = (key: string, entry: FitPageEntry) => {
    fitCache.set(key, entry);
    while (fitCache.size > FIT_CACHE_LIMIT) {
        const oldest = fitCache.keys().next().value;
        if (oldest === undefined) break;
        fitCache.delete(oldest);
    }
};

const normalizeArabic = (text: string) => {
    if (!text) return '';
    return text
        .replace(/[\u064B-\u065F\u0670\u06D6-\u06ED]/g, '') // Remove harakat, small alef, stop signs
        .replace(/ٱ/g, 'ا') // Alef Wasla -> regular Alef
        .replace(/[ـ]/g, '') // Remove tatweel
        .replace(/\s+/g, ' ')
        .trim();
};

// SURAH_NAMES moved to and managed by t.surahNames in translations.ts

// --- Types ---

interface WordV2 {
    id: number;
    position: number;
    text_uthmani: string;
    code_v2: string;
    verse_key: string;
    char_type: string; // 'word' or 'end'
}

interface PageV2 {
    page_number: number;
    lines: { [key: string]: WordV2[] };
}

interface MushafDataV2 {
    [key: string]: PageV2;
}

// Adapted Internal Type
interface AdaptedWord {
    id: number; // Unique ID from DF
    surah: number;
    ayah: number;
    word: number; // Position in Ayah (1-based)
    text: string; // V2 Code code
    originalText: string;
    isStop?: boolean;
    isEnd?: boolean;
    meaning?: string;
    meaningPhrase?: string;
    meaningColorIndex?: number;
}

interface Line {
    lineNumber: number;
    lineType: 'surah_name' | 'basmallah' | 'ayah';
    isCentered: boolean;
    words: AdaptedWord[];
    surahNumber?: number; // For Header
}

interface AdaptedPage {
    pageNumber: number;
    lines: Line[];
}

// --- Components ---

interface AyahSeparatorProps {
    surahNumber?: number;
    ayahNumber: number;
    accentColor: string;
    bookmarked?: boolean;
    rating?: 'weak' | 'medium' | 'good' | null;
    deviceType?: 'mobile' | 'tablet' | 'desktop';
    orientation?: 'portrait' | 'landscape';
    language?: string;
    mutashabihatType?: 'none' | 'inside' | 'outside' | 'both';
    onMutashabihatClick?: (e: React.MouseEvent) => void;
    id?: string;
}

const AyahSeparator: React.FC<AyahSeparatorProps> = ({
    surahNumber, ayahNumber, accentColor, bookmarked, rating, deviceType = 'desktop', orientation = 'portrait', language = 'ar',
    mutashabihatType = 'none', onMutashabihatClick, id
}) => {
    const arabicNumber = formatNumber(ayahNumber, language);
    const digitCount = ayahNumber.toString().length;

    const ratingColors = {
        good: '#22c55e',
        medium: '#eab308',
        weak: '#ef4444'
    };

    const activeColor = rating ? ratingColors[rating] : 'var(--accent-color, #B45309)';
    const fillColor = rating ? ratingColors[rating] : 'none';
    const isTabletLandscape = deviceType === 'tablet' && orientation === 'landscape';

    return (
        <span translate="no" className="notranslate ayah-separator-container"
            id={id}
            data-surah={surahNumber}
            data-ayah={ayahNumber}
            onClick={onMutashabihatClick}
            style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                position: 'relative',
                width: deviceType === 'mobile' ? '1.5em' : (isTabletLandscape ? '1.45em' : '1.9em'),
                height: deviceType === 'mobile' ? '1.5em' : (isTabletLandscape ? '1.45em' : '1.9em'),
                margin: deviceType === 'mobile' ? '0 2px' : (isTabletLandscape ? '0 3px' : '0 4px'),
                fontSize: deviceType === 'mobile' ? '0.9em' : (isTabletLandscape ? '0.95em' : '1.1em'),
                cursor: onMutashabihatClick ? 'pointer' : 'default',
                zIndex: 10
            }}
        >
            <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 100 100"
                style={{
                    width: '100%',
                    height: '100%',
                    overflow: 'visible'
                }}
            >
                {rating && (
                    <circle className="ayah-rating-circle" cx="50" cy="50" r="42" fill={fillColor} fillOpacity="0.2" stroke={activeColor} strokeWidth="3" />
                )}

                <g className="ayah-border-group" fill="none" stroke={activeColor} strokeLinecap="round" strokeLinejoin="round">
                    <path d="M50,12 C65,12 85,22 88,48 C91,74 72,88 50,88 C28,88 10,72 12,48 C14,24 35,12 50,12 Z" strokeWidth="3" />
                    <path d="M45,15 C60,13 82,25 85,50 C88,75 70,85 48,85 C26,85 15,75 14,52 C13,29 30,17 45,15" opacity="0.8" strokeWidth="2" />
                    <path d="M55,18 C70,20 80,30 82,52 C84,74 75,82 55,82 C35,82 20,74 22,50 C24,26 40,16 55,18" opacity="0.6" strokeWidth="1.5" />
                </g>
                {bookmarked && (
                    <Bookmark
                        data-ayah-bookmark-marker
                        x={28}
                        y={-6}
                        size={44}
                        className="pointer-events-none text-amber-600 dark:text-amber-400"
                        fill="currentColor"
                        stroke="var(--bg-primary)"
                        strokeWidth={1.5}
                        aria-hidden="true"
                    />
                )}
                <text
                    className="ayah-text"
                    x="50"
                    y="55"
                    fill={activeColor}
                    fontSize={digitCount >= 3 ? '32' : digitCount >= 2 ? '38' : '44'}
                    fontFamily="'Almarai', sans-serif"
                    fontWeight="700"
                    textAnchor="middle"
                    dominantBaseline="central"
                    style={{ userSelect: 'none' }}
                >
                    {arabicNumber}
                </text>

                {/* Mutashabihat Indicator Line */}
                {mutashabihatType !== 'none' && (
                    <g className="mutashabihat-line-indicator">
                        {mutashabihatType === 'inside' && (
                            <line x1="20" y1="96" x2="80" y2="96" stroke="#22c55e" strokeWidth="6" strokeLinecap="round" />
                        )}
                        {mutashabihatType === 'outside' && (
                            <line x1="20" y1="96" x2="80" y2="96" stroke="#ef4444" strokeWidth="6" strokeLinecap="round" />
                        )}
                        {mutashabihatType === 'both' && (
                            <>
                                <line x1="20" y1="96" x2="50" y2="96" stroke="#22c55e" strokeWidth="6" strokeLinecap="round" />
                                <line x1="50" y1="96" x2="80" y2="96" stroke="#ef4444" strokeWidth="6" strokeLinecap="round" />
                            </>
                        )}
                    </g>
                )}
            </svg>
        </span>
    );
};

// --- Props ---

interface QPCV2PageRendererProps {
    showWebTajweed?: boolean;
    webShelfPage?: boolean;
    tajweedWitness?: import('../i18n/tajweedLessonTypes').LessonPassage;
    webReadingTafsir?: WebTafsirEdition;
    pageNumber: number;
    fontSize?: 'small' | 'medium' | 'large';
    isDarkMode?: boolean;
    className?: string;
    mode?: ViewMode;
    toggleState?: number;
    memorizationRatings?: MemorizationRating[];
    surahRatings?: { surahNumber: number; rating: 'weak' | 'medium' | 'good'; isUnified?: boolean }[];
    verseBookmarks?: VerseBookmark[];
    isPageBookmarked?: boolean;
    onRateAyah?: (surahNumber: number, ayahNumber: number, rating: 'weak' | 'medium' | 'good' | null) => void;
    onRateSurah?: (surahNumber: number) => void;
    colorStopSigns?: boolean;
    accentColor?: string;
    highlightedAyah?: { surah: number, ayah: number } | null;
    isPrayerMode?: boolean;
    language?: string;
    mutashabihatData?: Mutashabiha[];
    onOpenMutashabihat?: (mutOrSurah: Mutashabiha | number, ayah?: number) => void;
    onDeleteSimilarAyah?: (mutashabihaId: string, surahNumber: number, ayahNumber: number) => void;
    onAddSimilarAyah?: (mutashabihaId: string, isInsideSurah: boolean) => void;
    showMutashabihatIndicators?: boolean;
    enableWordLongPressAudio?: boolean;
    showWordMeanings?: boolean;
    wordMeaningsSource?: 'siraj' | 'new';
    isActive?: boolean;
    resetCounter?: number;
    audioModeActive?: boolean;
    playingAyahId?: string | null;
    onAyahClickForAudio?: (surah: number, ayah: number) => void;
    readingFontSize?: number;
    readingGestureRef?: React.MutableRefObject<boolean>;
}

const QPCV2PageRenderer: React.FC<QPCV2PageRendererProps> = ({
    showWebTajweed = false,
    webShelfPage = false,
    tajweedWitness,
    webReadingTafsir,
    pageNumber,
    fontSize = 'medium',
    isDarkMode = false,
    className,
    mode = ViewMode.SHOW_ALL,
    toggleState = 0,
    memorizationRatings = [],
    surahRatings = [],
    verseBookmarks = [],
    isPageBookmarked = false,
    onRateAyah,
    onRateSurah,
    colorStopSigns = true,
    accentColor = '#B45309',
    highlightedAyah,
    isPrayerMode = false,
    language = 'ar',
    mutashabihatData = [],
    onOpenMutashabihat,
    onDeleteSimilarAyah,
    onAddSimilarAyah,
    showMutashabihatIndicators = true,
    enableWordLongPressAudio = true,
    showWordMeanings = true,
    wordMeaningsSource = 'siraj',
    isActive = true,
    resetCounter = 0,
    audioModeActive = false,
    playingAyahId = null,
    onAyahClickForAudio,
    readingFontSize,
    readingGestureRef
}) => {
    const isReadingView = readingFontSize !== undefined;
    // Force a local reference to ensure we use the latest prop value in closures
    const audioEnabledRef = useRef<boolean>(enableWordLongPressAudio);
    useEffect(() => {
        audioEnabledRef.current = enableWordLongPressAudio;
    }, [enableWordLongPressAudio]);

    // ── Swipe-transition awareness (perf: keep fitLines off the animation) ──
    // swipeActiveRef tracks whether a page-flip transition is currently running.
    // The cold measurement pass of fitLines forces a layout reflow; running it
    // MID-transition is what freezes the flip. We defer that pass until the
    // transition ends. This is a ref (not state) updated via an external-store
    // subscription, so reacting to swipe start/end does NOT re-render this
    // (heavy) component — it just flips the ref and nudges the fit scheduler.
    const swipeActiveRef = useRef(isSwipeActive());
    useEffect(() => {
        const cancelWordPress = () => {
            if(longPressTimerRef.current)clearTimeout(longPressTimerRef.current);
            pointerStartPosRef.current=null;
        };
        window.addEventListener('mushaf-pinch-start',cancelWordPress);
        return () => window.removeEventListener('mushaf-pinch-start',cancelWordPress);
    },[]);
    // isActiveRef lets the swipe-end callback tell apart the VISIBLE page (which
    // must be fitted immediately) from neighbour pages (which should be pre-fit
    // in idle time, so they don't compete with the gesture and never freeze it).
    const isActiveRef = useRef(isActive);
    useEffect(() => { isActiveRef.current = isActive; }, [isActive]);
    // scheduleFitRef holds the latest fit scheduler so the swipe-end subscription
    // callback can trigger a deferred fit without depending on effect closures.
    const scheduleFitRef = useRef<(() => void) | null>(null);
    useEffect(() => {
        return subscribeSwipeActive((v) => {
            swipeActiveRef.current = v;
            if (v || !scheduleFitRef.current) return; // mid-flip: do nothing
            const slide = linesContainerRef.current?.closest('.swiper-slide');
            if (slide ? slide.classList.contains('swiper-slide-active') : isActiveRef.current) {
                // The now-visible page: fit it right away so the user sees it
                // correctly aligned the instant the flip lands.
                scheduleFitRef.current();
            } else {
                // A neighbour page: pre-fit it in IDLE time so it's cached and
                // ready (free replay) when the user swipes to it. Running it
                // eagerly here, together with the active page, was what caused
                // the per-flip freeze — all neighbours measuring at once.
                const ric = (window as any).requestIdleCallback;
                if (typeof ric === 'function') {
                    ric(scheduleFitRef.current, { timeout: 1000 });
                } else {
                    setTimeout(scheduleFitRef.current, 300);
                }
            }
        });
    }, []);

    const t = translations[language as Language] || translations.ar;
    const isNativeApp = typeof window !== 'undefined' && !!(window as any).Capacitor?.isNativePlatform?.();

    // --- State ---
    const [pageData, setPageData] = useState<AdaptedPage | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(false);

    // Feature States
    const { activeWord, playWordAudio } = useWordByWordAudio();
    const [revealedIndices, setRevealedIndices] = useState<Set<string>>(new Set());
    const [randomMasks, setRandomMasks] = useState<Set<string>>(new Set());
    // تتبّع آخر عنصر (أو مجموعة) تم كشفه. التبديل ومنع ظهور القوائم يعملان عليه فقط،
    // أما العناصر المكشوفة قبله فتُعامل كنص عادي وتسمح بمرور النقرة لإظهار القوائم.
    const lastRevealedIdsRef = useRef<Set<string> | null>(null);
    const [deviceType, setDeviceType] = useState<'mobile' | 'tablet' | 'desktop'>(() => {
        if (typeof window !== 'undefined') {
            const width = window.innerWidth;
            const isTouch = window.matchMedia('(pointer: coarse)').matches;

            if (isTouch) {
                if (width < 900) return 'mobile';
                return 'tablet';
            } else {
                // Golden Settings Alignment: Desktop starts at > 1366 (approx 1440 in usage)
                // This ensures 1280/1366 screens get Tablet layout (scrollable)
                if (width >= 1367) return 'desktop';
                if (width > 700) return 'tablet';
                return 'mobile';
            }
        }
        return 'desktop';
    });

    const wordReviews = useWordReviews();
    const [selectedWordMeaning, setSelectedWordMeaning] = useState<{ word: string, meaning: string, x: number, y: number, isFallback?: boolean, review: WordReview } | null>(null);
    const [wbwTranslationData, setWbwTranslationData] = useState<any>(null);
    const languageDataVersion = useLanguageDataVersion(language);
    // ⭐ Ref لضمان الوصول لأحدث بيانات WbW في معالجات الأحداث (حل مشكلة Closure القديم)
    const wbwDataRef = useRef<any>(null);

    // ⭐ تحميل بيانات معاني الكلمات المترجمة من IndexedDB عند تغيير اللغة
    useEffect(() => {
        if (language === 'ar') {
            // العربية تستخدم الملف المدمج __ma3anyData
            setWbwTranslationData(null);
            wbwDataRef.current = null;
            return;
        }
        let cancelled = false;
        getWbwData(language).then(result => {
            if (cancelled) return;
            if (result?.data) {
                setWbwTranslationData(result.data);
                wbwDataRef.current = result.data;
                console.log(`✅ WbW translation data loaded for ${language}: ${Object.keys(result.data).length} ayahs`);
                // تشخيص: طباعة أول 3 مفاتيح للتأكد من البنية
                const sampleKeys = Object.keys(result.data).slice(0, 3);
                sampleKeys.forEach(key => {
                    const positions = Object.keys(result.data[key]);
                    console.log(`  📖 Key "${key}": ${positions.length} words, sample:`, result.data[key][positions[0]]);
                });
            } else {
                setWbwTranslationData(null);
                wbwDataRef.current = null;
                console.warn(`⚠️ No WbW data found in IndexedDB for language: ${language}`);
            }
        }).catch(err => {
            if (cancelled) return;
            console.warn('⚠️ Failed to load WbW data:', err);
            setWbwTranslationData(null);
            wbwDataRef.current = null;
        });
        return () => { cancelled = true; };
    }, [language, languageDataVersion]);

    const [orientation, setOrientation] = useState<'portrait' | 'landscape'>(() => {
        if (typeof window !== 'undefined') {
            return window.innerWidth > window.innerHeight ? 'landscape' : 'portrait';
        }
        return 'portrait';
    });




    // --- منطق تقييم الحفظ (V1 Logic) ---
    const getAyahRating = (surahNumber: number, ayahNumber: number): 'weak' | 'medium' | 'good' | null => {
        if (!memorizationRatings) return null;
        // Search by surah/ayah properties first (Standard format)
        const ratingObj = memorizationRatings.find((r: any) => r.surah === surahNumber && r.ayah === ayahNumber);
        if (ratingObj) return ratingObj.rating;

        // Fallback: Check ID format if legacy
        const ayahId = `${surahNumber}-${ayahNumber}`;
        const ratingById = memorizationRatings.find(r => r.ayahId === ayahId);
        return ratingById ? ratingById.rating : null;
    };

    const getSurahRating = (surahNumber: number): 'weak' | 'medium' | 'good' | null => {
        if (!surahRatings) return null;
        const rating = surahRatings.find(r => r.surahNumber === surahNumber);
        return rating ? rating.rating : null;
    };

    // Get effective rating: Ayah rating takes priority over Surah rating
    const getEffectiveRating = (surahNumber: number, ayahNumber: number): 'weak' | 'medium' | 'good' | null => {
        const ayahRating = getAyahRating(surahNumber, ayahNumber);
        if (ayahRating) return ayahRating;
        return getSurahRating(surahNumber);
    };

    // These decorations depend on verse data, not on hide/reveal or audio state.
    // Keep the original lookup/precedence rules, but do the scans only when their
    // inputs change rather than for every separator on every interaction.
    const verseDecorations = useMemo(() => {
        const result = new Map<string, {
            rating: 'weak' | 'medium' | 'good' | null;
            bookmarked: boolean;
            mutashabihatType: 'none' | 'inside' | 'outside' | 'both';
        }>();
        pageData?.lines.forEach(line => line.words.forEach(word => {
            if (!word.isEnd) return;
            const key = `${word.surah}-${word.ayah}`;
            if (result.has(key)) return;
            let hasInside = false, hasOutside = false;
            if (showMutashabihatIndicators) {
                findAllMutashabihatForAyah(word.surah, word.ayah, mutashabihatData).forEach(group => {
                    if (group.sourceAyah.surahNumber !== word.surah || group.sourceAyah.ayahNumber !== word.ayah) {
                        if (group.sourceAyah.surahNumber === word.surah) hasInside = true; else hasOutside = true;
                    }
                    group.similarAyahs.forEach(ayah => {
                        if (ayah.surahNumber === word.surah && ayah.ayahNumber === word.ayah) return;
                        if (ayah.surahNumber === word.surah) hasInside = true; else hasOutside = true;
                    });
                });
            }
            result.set(key, {
                rating: getEffectiveRating(word.surah, word.ayah),
                bookmarked: !!(word.surah && word.ayah && verseBookmarks?.some(b => b.id === `${pageNumber}-${word.surah}-${word.ayah}`)),
                mutashabihatType: hasInside && hasOutside ? 'both' : hasInside ? 'inside' : hasOutside ? 'outside' : 'none',
            });
        }));
        return result;
    }, [pageData, pageNumber, memorizationRatings, surahRatings, verseBookmarks, mutashabihatData, showMutashabihatIndicators]);

    const handleRateClick = (e: React.MouseEvent, surahNumber: number, ayahNumber: number) => {
        e.stopPropagation(); // Stop propagation to prevent hiding/revealing
        if (!onRateAyah) return;
        onRateAyah(surahNumber, ayahNumber, null);
    };
    const longPressTimerRef = useRef<NodeJS.Timeout | null>(null);
    const isLongPressRef = useRef<boolean>(false);
    const pointerStartPosRef = useRef<{ x: number, y: number } | null>(null);

    const linesContainerRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (!isReadingView) return;
        const scroll = linesContainerRef.current?.closest('.enlarged-reading-scroll');
        const dismiss = () => {
            setSelectedWordMeaning(null);
            if (longPressTimerRef.current) clearTimeout(longPressTimerRef.current);
        };
        scroll?.addEventListener('scroll', dismiss, { passive: true });
        return () => { dismiss(); scroll?.removeEventListener('scroll', dismiss); };
    }, [isReadingView, pageNumber, pageData]);

    // =============================================================
    // UNIFIED AYAH HIGHLIGHTING: DOM Overlays for all lines
    // Handles BOTH Search (highlightedAyah) and Audio (playingAyahId)
    // ⭐ FIX: Wrapped in requestAnimationFrame to ensure DOM is fully rendered
    // ⭐ FIX: Added pageNumber to dependencies for page-change reactivity
    // =============================================================
    useLayoutEffect(() => {
        if (isReadingView) return; // Reflow uses word highlights, never fixed-line overlays.
        const container = linesContainerRef.current;
        if (!container) return;

        // Use requestAnimationFrame to ensure DOM is fully painted before querying
        const rafId = requestAnimationFrame(() => {
            // 1. Remove old overlays
            container.querySelectorAll('.hl-ayah-overlay').forEach(el => el.remove());

            // 2. Determine target status
            let targetSurah: number | null = null;
            let targetAyah: number | null = null;

            if (highlightedAyah) {
                targetSurah = highlightedAyah.surah;
                targetAyah = highlightedAyah.ayah;
            } else if (playingAyahId) {
                const parts = playingAyahId.split('-');
                if (parts.length >= 2) {
                    targetSurah = parseInt(parts[0]);
                    targetAyah = parseInt(parts[1]);
                }
            }

            if (!targetSurah || !targetAyah) return;

            // 3. Find lines container
            const lineEls = container.querySelectorAll('.qpc-v2-line[data-line-type="ayah"], .qpc-v2-line[data-line-type="basmallah"]');

            lineEls.forEach((lineEl) => {
                const el = lineEl as HTMLElement;
                
                // Match ONLY the outer word spans (direct children of the line,
                // so their offsetParent IS the line). The ayah-end number is
                // itself an outer word span, so it's included — no need for the
                // nested [data-surah][data-ayah] separator selector, which pointed
                // at an element nested inside the word span whose offsetLeft is
                // relative to its OWN wrapper (~0), corrupting the bounds and
                // making the highlight span the whole line.
                const hlElements = el.querySelectorAll<HTMLElement>(
                    `:scope > [data-word-surah="${targetSurah}"][data-word-ayah="${targetAyah}"]`
                );
                
                if (hlElements.length === 0) return;

                // Highlight EXACTLY this ayah's span on this line — from its first
                // word to its last word / verse-end marker — never the whole line.
                // (Removed the old "pure line = full width" case, which bled edge
                // to edge and into the neighbouring ayah on shared lines.)
                //
                // Position the line first so it is the offsetParent, then measure
                // in LAYOUT coords (offsetLeft/offsetWidth). These are immune to
                // the scaleX auto-fit transform, so the overlay scales together
                // with the words and stays perfectly aligned.
                el.style.position = 'relative';
                let minLeft = Infinity, maxRight = -Infinity;
                hlElements.forEach(item => {
                    const l = item.offsetLeft;
                    const r = l + item.offsetWidth;
                    minLeft = Math.min(minLeft, l);
                    maxRight = Math.max(maxRight, r);
                });
                if (minLeft === Infinity) return;

                // Small 2px bleed so glyph edges aren't clipped; clamp to the line.
                const finalLeft = Math.max(0, minLeft - 2);
                const finalRight = Math.min(el.clientWidth, maxRight + 2);

                const overlay = document.createElement('div');
                overlay.className = 'hl-ayah-overlay';
                overlay.style.position = 'absolute';
                overlay.style.height = `${el.offsetHeight + 4}px`;
                overlay.style.top = '50%';
                overlay.style.transform = 'translateY(-47%)';
                overlay.style.left = `${finalLeft}px`;
                overlay.style.width = `${finalRight - finalLeft}px`;

                el.style.position = 'relative';
                el.appendChild(overlay);
            });
        });

        return () => cancelAnimationFrame(rafId);
    }, [highlightedAyah, playingAyahId, pageData, pageNumber, isDarkMode, toggleState, deviceType, orientation, isReadingView]);

    useEffect(() => {
        if (!isActive || pageData?.pageNumber !== pageNumber || (!isReadingView && !webShelfPage)) return;
        const target = highlightedAyah || (isReadingView && playingAyahId ? {
            surah: Number(playingAyahId.split('-')[0]), ayah: Number(playingAyahId.split('-')[1]),
        } : null);
        if (!target) return;
        const frame = requestAnimationFrame(() => {
            const word = linesContainerRef.current?.querySelector<HTMLElement>(`[data-word-surah="${target.surah}"][data-word-ayah="${target.ayah}"]`);
            const scroll = word?.closest<HTMLElement>(isReadingView ? '.enlarged-reading-scroll' : '.swiper-slide');
            if (!word || !scroll) return;
            const bounds = scroll.getBoundingClientRect(), rect = word.getBoundingClientRect();
            if (rect.top < bounds.top || rect.bottom > bounds.bottom) {
                scroll.scrollTo({ top: scroll.scrollTop + rect.top - bounds.top - (scroll.clientHeight - rect.height) / 2,
                    behavior: 'smooth' });
            }
        });
        return () => cancelAnimationFrame(frame);
    }, [isActive, isReadingView, webShelfPage, highlightedAyah, playingAyahId, pageData, pageNumber]);

    // --- Device Detection & Resize Handler ---
    useEffect(() => {
        // A virtual pager mounts seven expensive pages. Resizing all seven
        // blocks WebView's first correctly sized frame; Android displays the
        // previous raster stretched into the new surface while JS is busy.
        const slide = isReadingView ? null : document.querySelector<HTMLElement>(
            `.swiper-slide[data-swiper-slide-index="${pageNumber - 1}"]`
        );
        const handleResize = () => {
            if (slide && !slide.classList.contains('swiper-slide-active')) return;
            const isMobile = window.matchMedia(
                '(max-width: 899px) and (hover: none) and (pointer: coarse)'
            ).matches;

            const isTablet = window.matchMedia(
                '(min-width: 900px) and (max-width: 1366px) and (hover: none) and (pointer: coarse)'
            ).matches;

            // الكمبيوتر: ماوس (fine pointer)
            const isDesktop = window.matchMedia(
                '(hover: hover) and (pointer: fine)'
            ).matches;

            // تحديث الاتجاه
            setOrientation(window.innerWidth > window.innerHeight ? 'landscape' : 'portrait');

            // المنطق النهائي المحسن
            if (isMobile) {
                setDeviceType('mobile');
            } else if (isTablet) {
                setDeviceType('tablet');
            } else if (isDesktop) {
                setDeviceType('desktop');
            } else {
                const width = window.innerWidth;
                const isTouch = window.matchMedia('(pointer: coarse)').matches;
                if (isTouch) {
                    if (width < 900) setDeviceType('mobile');
                    else setDeviceType('tablet');
                } else {
                    if (width >= 1367) setDeviceType('desktop');
                    else if (width > 700) setDeviceType('tablet');
                    else setDeviceType('mobile');
                }
            }
        };

        window.addEventListener('resize', handleResize);
        handleResize();

        // Catch up deferred pages when Swiper activates them, before a user
        // sees their text. Standalone/enlarged renderers keep normal resizing.
        const activeObserver = slide ? new MutationObserver(() => {
            if (!slide.classList.contains('swiper-slide-active')) return;
            handleResize();
            scheduleFitRef.current?.();
        }) : null;
        if (slide) activeObserver?.observe(slide, { attributes: true, attributeFilter: ['class'] });
        return () => {
            window.removeEventListener('resize', handleResize);
            activeObserver?.disconnect();
        };
    }, [pageNumber, isReadingView]);

    // --- Data Processing (V2 Logic) ---
    const processPageData = (rawPage: any, pageNum: number, fullMushafData?: MushafDataV2, showWordMeanings: boolean = true, wordMeaningsSource: 'siraj' | 'new' = 'siraj'): AdaptedPage => {
        // Serve memoized result if this page was already processed (cuts the
        // redundant per-swipe work for pages shifting between carousel slots).
        const meaningsVersion = (window as any).__ma3anyData ? 1 : 0;
        const cacheKey = `${pageNum}|${showWordMeanings ? 1 : 0}|${wordMeaningsSource}|${meaningsVersion}`;
        const cachedProcessed = processedPageCache.get(cacheKey);
        if (cachedProcessed) return cachedProcessed;

        // rawPage is { lines: { "1": [...], "2": [...] } }
        const linesMap = rawPage.lines;
        if (!linesMap) return { pageNumber: pageNum, lines: [] };
        const finalLines: Line[] = [];

        // Map words into a raw lines cache (pre-assembly).
        // === STRICT SORTING: Surah ASC → Ayah ASC → Position ASC ===
        const rawLinesCache: { [key: number]: AdaptedWord[] } = {};
        for (let i = 1; i <= 15; i++) {
            const wordsV2 = linesMap[i.toString()];
            if (wordsV2 && wordsV2.length > 0) {
                // First, sort the raw words to prevent mixing issues
                const sortedWordsV2 = [...wordsV2].sort((a, b) => {
                    const [surahA, ayahA] = a.verse_key.split(/[:\-_]/).map(Number);
                    const [surahB, ayahB] = b.verse_key.split(/[:\-_]/).map(Number);
                    if (surahA !== surahB) return surahA - surahB;
                    if (ayahA !== ayahB) return ayahA - ayahB;
                    return a.position - b.position;
                });

                rawLinesCache[i] = sortedWordsV2.map(w => {
                    const pts = w.verse_key.split(/[:\-_]/);
                    const s = parseInt(pts[0]);
                    const a = parseInt(pts[1]);

                    const ayahKey = `${s}:${a}`;
                    const ma3anyData = (window as any).__ma3anyData || {};
                    const meaningsObj = ma3anyData[ayahKey] || {};
                    let meaning = undefined;
                    let meaningPhrase = undefined;
                    let meaningColorIndex = undefined;

                    if (meaningsObj && showWordMeanings) {
                        const wordData = meaningsObj[w.position.toString()];
                        if (wordData) {
                            meaning = wordData.meaning;
                            meaningPhrase = wordData.phrase;
                            // Calculate color index based on distinct phrases in this ayah
                            const uniquePhrases = Array.from(new Set(Object.values(meaningsObj).map((x: any) => x.phrase)));
                            meaningColorIndex = uniquePhrases.indexOf(wordData.phrase);
                        }
                    }

                    return {
                        id: w.id,
                        surah: s,
                        ayah: a,
                        word: Number(w.position),
                        text: w.code_v2,
                        originalText: w.text_uthmani,
                        isEnd: w.char_type === 'end',
                        meaning: meaning,
                        meaningPhrase: meaningPhrase,
                        meaningColorIndex: meaningColorIndex
                    };
                });
            }
        }

        // The bundled 604 pages explicitly include every surah heading and
        // standalone basmallah. Preserve those rows exactly. A heading can be
        // on the PREVIOUS page (e.g. 76/77), so guessing from ayah 1 duplicates
        // it on cold/direct navigation and makes layout depend on cache order.
        for (let i = 1; i <= 15; i++) {
            const source = linesMap[i.toString()]?.[0];
            if (source?.line_type === 'surah_name' || source?.char_type === 'surah_name') {
                const surahNumber = Number(source.surah_number) || parseInt(source.verse_key.split(/[:\-_]/)[0]);
                finalLines.push({ lineNumber: i, lineType: 'surah_name', isCentered: true, words: [], surahNumber });
                continue;
            }
            if (source?.line_type === 'basmallah' || source?.char_type === 'bismillah') {
                const surahNumber = rawLinesCache[i]?.[0]?.surah || 0;
                finalLines.push({ lineNumber: i, lineType: 'basmallah', isCentered: true, words: [], surahNumber });
                continue;
            }

            // Append the actual text line if it exists
            if (rawLinesCache[i]) {
                // Regular Ayah Line
                const lineWords = rawLinesCache[i];
                const currentSurah = lineWords[lineWords.length - 1]?.surah;
                let nextLineSurah: number | null = null;
                const nextLine = rawLinesCache[i + 1];
                if (nextLine && nextLine.length > 0) nextLineSurah = nextLine[0].surah;

                let isLastLineOfSurah = false;
                if (nextLineSurah !== null) {
                    isLastLineOfSurah = (currentSurah !== nextLineSurah);
                } else if (fullMushafData) {
                    const nextPageData = fullMushafData[(pageNum + 1).toString()];
                    const firstLineOfNextPage = nextPageData?.lines ? nextPageData.lines["1"] : null;
                    if (firstLineOfNextPage && firstLineOfNextPage.length > 0) {
                        const nextSurahNum = parseInt(firstLineOfNextPage[0].verse_key.split(/[:\-_]/)[0]);
                        isLastLineOfSurah = (currentSurah !== nextSurahNum);
                    } else if (pageNum === 604) {
                        isLastLineOfSurah = true;
                    }
                }

                const isShort = lineWords.length < 8;
                let shouldCenter = (pageNum <= 2);
                if (pageNum === 604 && (i === 14 || i === 15)) {
                    shouldCenter = true;
                } else if (currentSurah && CENTERED_SURAHS.has(currentSurah) && isShort && isLastLineOfSurah) {
                    shouldCenter = true;
                }

                finalLines.push({
                    lineNumber: i,
                    lineType: 'ayah',
                    isCentered: shouldCenter,
                    words: lineWords
                });
            }
        }

        const result = { pageNumber: pageNum, lines: finalLines };
        processedPageCache.set(cacheKey, result);
        return result;
    };

    // --- Synchronous cache update (runs before browser paint) ---
    // When pageNumber changes and data is in cache, update pageData BEFORE the browser paints.
    // This prevents the 3-slide carousel from showing stale content when jumping to center.
    // Prevent stale content flashes
    // GATED on font readiness: serving a page whose font is still cold would
    // paint its PUA codepoints in a fallback font (garbage glyphs) — the exact
    // cold-jump bug. When the font isn't decoded yet we skip the sync serve and
    // let the async effect gate on the font instead.
    React.useLayoutEffect(() => {
        const cachedRaw = (window as any).qpcV2Cache?.[pageNumber.toString()];
        if (cachedRaw && isPageFontReady(pageNumber)) {
            const fullData = (window as any).qpcV2Cache;
            const processed = processPageData(cachedRaw, pageNumber, fullData, showWordMeanings, wordMeaningsSource);
            setPageData(processed);
            setLoading(false);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [pageNumber, showWordMeanings, wordMeaningsSource]);

    // --- Data & Font Fetching (async, for non-cached pages) ---

    useEffect(() => {
        let isMounted = true;

        const loadContent = async () => {
            const isCached = !!(window as any).qpcV2Cache?.[pageNumber.toString()];
            // If data was already processed by useLayoutEffect, only handle font injection
            if (isCached && isPageFontReady(pageNumber)) {
                // Font injection only — data already set by useLayoutEffect
                ensurePageFontStyle(pageNumber);
                return; // Skip entire async loading path
            }
            // Data cached but FONT still cold (e.g. JS memory cache from a previous
            // session's prefetch, font evicted): fall through to the gated path
            // below so the spinner still covers the font decode.
            setLoading(true);
            setError(false);

            try {
                // 1. Load Page Data on-demand (only what's needed)
                let rawPage = null;
                let fullData: MushafDataV2 | null = null;

                // Check Memory Cache — process SYNCHRONOUSLY if cached
                if ((window as any).qpcV2Cache && (window as any).qpcV2Cache[pageNumber.toString()]) {
                    fullData = (window as any).qpcV2Cache;
                    rawPage = fullData[pageNumber.toString()];
                    // Same cold-font gate as the fetch path: warm fonts commit
                    // immediately (swipes), cold fonts hold the spinner.
                    const gate = isPageFontReady(pageNumber)
                        ? null
                        : new Promise<void>((resolve) => requestPageFont(pageNumber, resolve));
                    const processedData = processPageData(rawPage, pageNumber, fullData || undefined, showWordMeanings, wordMeaningsSource);
                    if (gate) await gate;
                    if (isMounted) {
                        setPageData(processedData);
                        setLoading(false);
                    }
                } else {
                    // Try Fetching specific page JSON (Fast: ~40KB)
                    try {
                        // Kick the page-font fetch off IN PARALLEL with the data
                        // fetch (register @font-face + fonts.load immediately), so
                        // the font download overlaps instead of starting after.
                        const gate = isPageFontReady(pageNumber)
                            ? null
                            : new Promise<void>((resolve) => requestPageFont(pageNumber, resolve));

                        const res = await fetch(`/data/v2/pages/${pageNumber}.json`);
                        if (res.ok) {
                            rawPage = await res.json();

                            if (!rawPage) {
                                if (isMounted) { setError(true); setLoading(false); }
                                return;
                            }
                            const processedData = processPageData(rawPage, pageNumber, (window as any).qpcV2Cache || undefined, showWordMeanings, wordMeaningsSource);
                            // Hold the spinner until the FONT (not just the data)
                            // is decoded — this is the cold-jump gate.
                            if (gate) await gate;
                            if (!isMounted) return;
                            // Commit cache + state in ONE synchronous block AFTER
                            // the gate: storing the raw JSON earlier would flip
                            // isPageInCache while pageData still holds the previous
                            // page, and a re-render in that window would paint the
                            // old page's glyphs under the NEW page's font family.
                            if (!(window as any).qpcV2Cache) (window as any).qpcV2Cache = {};
                            (window as any).qpcV2Cache[pageNumber.toString()] = rawPage;
                            fullData = (window as any).qpcV2Cache;
                            setPageData(processedData);
                            setLoading(false);
                        } else {
                            if (isMounted) { setError(true); setLoading(false); }
                        }
                    } catch (err) {
                        console.error("Failed to fetch page data / فشل في تحميل بيانات الصفحة", err);
                        if (isMounted) { setError(true); setLoading(false); }
                    }
                }

                // 2. Inject and Load Font using FontFace API (faster than <style> injection)
                // Unified through the shared helper (block display-policy).
                ensurePageFontStyle(pageNumber);

                // 3. Prefetch neighboring pages (JSON data + fonts) in background
                // Use setTimeout to not block current page render
                setTimeout(() => {
                    [pageNumber - 1, pageNumber + 1, pageNumber + 2].forEach(p => {
                        if (p > 0 && p <= 604) {
                            // Prefetch JSON data
                            if (!(window as any).qpcV2Cache?.[p.toString()]) {
                                fetch(`/data/v2/pages/${p}.json`, { priority: 'low' } as any)
                                    .then(r => r.ok ? r.json() : null)
                                    .then(data => {
                                        if (data) {
                                            if (!(window as any).qpcV2Cache) (window as any).qpcV2Cache = {};
                                            (window as any).qpcV2Cache[p.toString()] = data;
                                        }
                                    })
                                    .catch(() => { });
                            }

                            // Prefetch font
                            const neighborStyleId = `font-v2-p${p}`;
                            if (!document.getElementById(neighborStyleId)) {
                                const nStyle = document.createElement('style');
                                nStyle.id = neighborStyleId;
                                nStyle.textContent = `@font-face { font-family: 'p${p}-v2'; src: url('/fonts/v2/p${p}.woff2') format('woff2'); font-display: block; }`;
                                document.head.appendChild(nStyle);
                                new FontFace(`p${p}-v2`, `url('/fonts/v2/p${p}.woff2')`).load().catch(() => { });
                            }
                        }
                    });
                }, 300); // 300ms delay — after current page render

            } catch (err) {
                if (isMounted) {
                    console.error("Load failed:", err);
                    setError(true);
                    setLoading(false);
                }
            }
        };

        loadContent();

        return () => { isMounted = false; };
    }, [pageNumber]);

    // --- Ayah Mapping (from V1) ---
    // Helper to generate IDs
    const getId = (lineIdx: number, wordIdx: number) => `${pageNumber}-${lineIdx}-${wordIdx}`;

    const ayahWordMap = useMemo(() => {
        if (!pageData) return new Map();
        const map = new Map<string, { firstWordId: number, lastWordId: number, revealKeys: string[], stopIndices: number[] }>();
        const tempAyahs = new Map<string, { word: AdaptedWord, key: string }[]>();

        pageData.lines.forEach((line, lineIdx) => {
            line.words.forEach((word, wordIdx) => {
                if (word.surah && word.ayah) {
                    const key = `${word.surah}-${word.ayah}`;
                    if (!tempAyahs.has(key)) tempAyahs.set(key, []);
                    if (!word.isEnd) { // Don't include End markers in hiding logic usually? V1 included numbers.
                        tempAyahs.get(key)!.push({ word, key: getId(lineIdx, wordIdx) });
                    }
                }
            });
        });

        tempAyahs.forEach((items, key) => {
            if (items.length > 0) {
                const sorted = items.sort((a, b) => a.word.id - b.word.id);
                // Calculate Stop Indices for this Ayah using STOP_SIGNS database
                const stopsForAyah = STOP_SIGNS[key] || [];

                const stopIndices = sorted
                    .map((item, idx) => {
                        const wordPosIndex = item.word.word - 1;
                        // Special detection for start of Hizb/Quarter (which has an ornament but isn't a pause)
                        const isHizbMark = item.word.word === 1 && JUZ_SECTIONS.some(s => s.surahNum === item.word.surah && s.ayahNum === item.word.ayah);
                        // A word is a stop boundary IF (it's in STOP_SIGNS OR it has stop-glyph length) AND it's NOT a Hizb mark
                        const hasStop = !isHizbMark && ((stopsForAyah && stopsForAyah.includes(wordPosIndex)) || (item.word.text && item.word.text.length > 1));
                        return hasStop ? idx : -1;
                    })
                    .filter(idx => idx !== -1);

                map.set(key, {
                    firstWordId: sorted[0].word.id,
                    lastWordId: sorted[sorted.length - 1].word.id,
                    revealKeys: sorted.map(i => i.key),
                    stopIndices
                });
            }
        });
        return map;
    }, [pageData, pageNumber]);


    // --- Interaction Logic (V1) ---

    // --- Visibility Logic (V1 Port) - Placed after ayahWordMap ---

    // 1. Reset/Load Logic: Load from global cache if available, otherwise reset
    useEffect(() => {
        // Initialize global cache if it doesn't exist
        if (!(window as any).revealedCache) {
            (window as any).revealedCache = {};
        }

        const cacheKey = `${pageNumber}-${mode}-${toggleState}`;
        const cachedSet = (window as any).revealedCache[cacheKey];

        // عند تغيير الصفحة أو الوضع أو حالة التبديل: لا يوجد "آخر عنصر مكشوف"
        // في السياق الجديد، فأفرّغ التتبع ليبقى متسقاً مع إعادة ضبط قائمة المكشوف.
        lastRevealedIdsRef.current = null;

        const next = new Set<string>(cachedSet || []);
        setRevealedIndices(previous => {
            // Restoring the same contents must not trigger another commit and
            // synchronous shadow measurement on every mounted neighbour page.
            if (previous.size === next.size && [...previous].every(id => next.has(id))) return previous;
            return next;
        });
    }, [mode, pageNumber, toggleState]);

    const lastResetRef = useRef(resetCounter);
    useEffect(() => {
        if (resetCounter > lastResetRef.current) {
            // Force reset current cache and state
            const cacheKey = `${pageNumber}-${mode}-${toggleState}`;
            if ((window as any).revealedCache) {
                delete (window as any).revealedCache[cacheKey];
            }
            setRevealedIndices(previous => previous.size === 0 ? previous : new Set());
            lastRevealedIdsRef.current = null;
        }
        lastResetRef.current = resetCounter;
    }, [resetCounter, pageNumber, mode, toggleState]);

    // 1.5. Save to Cache Logic: Update global cache whenever revealed indices change
    useEffect(() => {
        if (!(window as any).revealedCache) return;

        const cacheKey = `${pageNumber}-${mode}-${toggleState}`;
        (window as any).revealedCache[cacheKey] = revealedIndices;
    }, [revealedIndices, pageNumber, mode, toggleState]);

    // 2. Mask Calculation Logic: Updates masks including when ratings change
    useEffect(() => {
        const newMasks = new Set<string>();

        if (!pageData) return;

        if (mode === ViewMode.HIDE_RANDOM_AYAHS) {
            const ayahsOnPage = Array.from(ayahWordMap.keys());
            // 0: Simple Random
            if (toggleState === 0) {
                ayahsOnPage.forEach(ayahKey => {
                    if (Math.random() > 0.5) newMasks.add(ayahKey);
                });
            }
            // 1-4: Memorization Rating Filter
            else {
                ayahsOnPage.forEach(key => {
                    const [s, a] = key.split('-').map(Number);
                    const rating = getAyahRating(s, a);
                    if (toggleState === 1 && rating === 'weak') newMasks.add(key);
                    else if (toggleState === 2 && rating === 'medium') newMasks.add(key);
                    else if (toggleState === 3 && rating === 'good') newMasks.add(key);
                    else if (toggleState === 4 && rating === null) newMasks.add(key);
                });
            }
            setRandomMasks(newMasks);

        } else if (mode === ViewMode.HIDE_RANDOM_WORDS) {
            // toggleState 0: Random
            // toggleState 1: Hide All (Review Mode - Legacy)
            if (toggleState === 2) {
                // Difficult words are selected dynamically by occurrence below.
            } else if (toggleState === 1) {
                pageData.lines.forEach((line, lineIdx) => {
                    if (line.lineType === 'ayah') {
                        line.words.forEach((word, wordIdx) => {
                            newMasks.add(getId(lineIdx, wordIdx));
                        });
                    }
                });
            } else {
                pageData.lines.forEach((line, lineIdx) => {
                    if (line.lineType === 'ayah') {
                        line.words.forEach((word, wordIdx) => {
                            const isNumber = /[\u0660-\u0669]/.test(word.text) || word.text.includes('\u06dd');
                            if (isNumber) return;
                            if (Math.random() > 0.5) newMasks.add(getId(lineIdx, wordIdx));
                        });
                    }
                });
            }
            setRandomMasks(newMasks);
        } else {
            // Most pages need no second commit for an already empty mask. Keep
            // the existing settling pass on centered short-surah pages: their
            // font-dependent line widths can settle after the first measurement.
            const needsLayoutSettle = pageData.lines.some(line => line.lineType === 'ayah' && line.isCentered);
            setRandomMasks(previous => previous.size === 0 && !needsLayoutSettle ? previous : newMasks);
        }
    }, [mode, pageNumber, toggleState, memorizationRatings, ayahWordMap, pageData]);


    const toggleReveal = useCallback((id: string, surah?: number, ayah?: number) => {
        let idsToReveal: string[] = [id];

        if (surah && ayah && mode === ViewMode.HIDE_ALL_AYAHS) {
            const info = ayahWordMap.get(`${surah}-${ayah}`);
            if (info) {
                const currentState = Number(toggleState);
                if (currentState === 0) {
                    // الزرار الأول (الآيات): يكشف الآية كاملة بضغطة واحدة
                    idsToReveal = info.revealKeys;
                } else if (currentState === 1) {
                    // الزرار الثاني (علامات الوقف): يكشف المقطع الحالي فقط (بين علامتين وقف)
                    const wordIndex = info.revealKeys.indexOf(id);
                    if (wordIndex !== -1) {
                        const stops = info.stopIndices || [];
                        const prevStop = stops.filter((s: number) => s < wordIndex).pop();
                        const start = (prevStop !== undefined) ? prevStop + 1 : 0;
                        const nextStop = stops.find((s: number) => s >= wordIndex);
                        const end = (nextStop !== undefined) ? nextStop : (info.revealKeys.length - 1);
                        idsToReveal = info.revealKeys.slice(start, end + 1);
                    }
                }
            }
        } else if (surah && ayah && mode === ViewMode.HIDE_RANDOM_AYAHS) {
            const info = ayahWordMap.get(`${surah}-${ayah}`);
            if (info) {
                const wordIndex = info.revealKeys.indexOf(id);
                if (wordIndex !== -1) {
                    const stops = info.stopIndices || [];
                    const prevStop = stops.filter((s: number) => s < wordIndex).pop();
                    const start = (prevStop !== undefined) ? prevStop + 1 : 0;
                    const nextStop = stops.find((s: number) => s >= wordIndex);
                    const end = (nextStop !== undefined) ? nextStop : (info.revealKeys.length - 1);
                    idsToReveal = info.revealKeys.slice(start, end + 1);
                } else {
                    idsToReveal = info.revealKeys;
                }
            }
        } else if (surah && ayah && mode === ViewMode.TOGGLE_FIRST_WORD && toggleState === 1) {
            const info = ayahWordMap.get(`${surah}-${ayah}`);
            if (info) {
                const wordIndex = info.revealKeys.indexOf(id);
                if (wordIndex !== -1) {
                    const stops = info.stopIndices || [];
                    const prevStop = stops.filter((s: number) => s < wordIndex).pop();
                    const start = (prevStop !== undefined) ? prevStop + 1 : 0;
                    const nextStop = stops.find((s: number) => s >= wordIndex);
                    const end = (nextStop !== undefined) ? nextStop : (info.revealKeys.length - 1);
                    idsToReveal = info.revealKeys.slice(start, end + 1);
                }
            }
        } else if (surah && ayah && mode === ViewMode.TOGGLE_LAST_WORD && toggleState === 1) {
            const info = ayahWordMap.get(`${surah}-${ayah}`);
            if (info) {
                const wordIndex = info.revealKeys.indexOf(id);
                if (wordIndex !== -1) {
                    const stops = info.stopIndices || [];
                    const prevStop = stops.filter((s: number) => s < wordIndex).pop();
                    const start = (prevStop !== undefined) ? prevStop + 1 : 0;
                    const nextStop = stops.find((s: number) => s >= wordIndex);
                    const end = (nextStop !== undefined) ? nextStop : (info.revealKeys.length - 1);
                    idsToReveal = info.revealKeys.slice(start, end + 1);
                }
            }
        }
        setRevealedIndices(prev => {
            const next = new Set(prev);
            // منطق التبديل (Toggle): إن كان العنصر المضغوط مكشوفاً أصلاً (موجوداً في القائمة)
            // أعد إخفاءه بحذف نفس المجموعة، وإن كان مخفياً فاكشفه بإضافة المجموعة.
            // هكذا: الضغطة الأولى تُظهر، والضغطة الثانية تُخفي مجدداً.
            const shouldUnreveal = prev.has(id);
            if (shouldUnreveal) {
                idsToReveal.forEach((revealId: string) => next.delete(revealId));
                // أُخفي العنصر الأخير المكشوف → فرّغ التتبع فلا يبقى عنصر "أخير" بعد الآن.
                lastRevealedIdsRef.current = null;
            } else {
                idsToReveal.forEach((revealId: string) => next.add(revealId));
                // كشف عنصر مخف�� → عيّنه (هو ومجموعته) كآخر عنصر مكشوف حالياً.
                lastRevealedIdsRef.current = new Set(idsToReveal);
            }
            return next;
        });
    }, [mode, toggleState, ayahWordMap, setRevealedIndices]);

    const isHidden = useCallback((lineIdx: number, wordIdx: number) => {
        const id = getId(lineIdx, wordIdx);
        if (revealedIndices.has(id)) return false;

        const line = pageData?.lines[lineIdx];
        const word = line?.words[wordIdx];
        if (!word) return false;

        switch (mode) {
            case ViewMode.HIDE_ALL_AYAHS:
                return true;
            case ViewMode.HIDE_RANDOM_AYAHS:
                if (word.surah && word.ayah) {
                    const key = `${word.surah}-${word.ayah}`;
                    return randomMasks.has(key);
                }
                return false;
            case ViewMode.HIDE_RANDOM_WORDS:
                return toggleState === 2 ? !!(wordReviews[wordReviewKey(word.surah, word.ayah, word.word)]?.forgotten || wordReviews[wordReviewKey(word.surah, word.ayah, word.word)]?.pronunciation) && !word.isEnd : randomMasks.has(id);
            case ViewMode.TOGGLE_FIRST_WORD:
                return toggleState === 0 ? word.word === 1 : word.word !== 1;
            case ViewMode.TOGGLE_LAST_WORD:
                if (word.surah && word.ayah) {
                    const info = ayahWordMap.get(`${word.surah}-${word.ayah}`);
                    if (!info) return false;
                    const isLast = word.id === info.lastWordId;
                    return toggleState === 0 ? isLast : !isLast;
                }
                return false;
            default:
                return false;
        }
    }, [mode, toggleState, pageData, revealedIndices, randomMasks, ayahWordMap, getId, wordReviews]);

    // هل تنتمي الكلمة إلى نظام الإخفاء في الوضع الحالي؟
    // نفس منطق isHidden لكن بتجاهل حالة الكشف (revealedIndices)، أي: هل ستكون مخفية
    // لو لم يكشفها المستخدم بعد؟ تُستخدم لتمييز الكلمة المكشوفة التي تنتمي للنظام
    // كي نوقف انتشار نقرتها (stopPropagation) ونعيدها للحالة المخفية عند الضغط عليها،
    // مع ترك الكلمات الطبيعية الخارجة عن النظام تعمل كالسابق دون أي اعتراض.
    const wouldBeHidden = useCallback((lineIdx: number, wordIdx: number) => {
        const line = pageData?.lines[lineIdx];
        const word = line?.words[wordIdx];
        if (!word) return false;

        switch (mode) {
            case ViewMode.HIDE_ALL_AYAHS:
                return true;
            case ViewMode.HIDE_RANDOM_AYAHS:
                if (word.surah && word.ayah) {
                    const key = `${word.surah}-${word.ayah}`;
                    return randomMasks.has(key);
                }
                return false;
            case ViewMode.HIDE_RANDOM_WORDS:
                return toggleState === 2 ? !!(wordReviews[wordReviewKey(word.surah, word.ayah, word.word)]?.forgotten || wordReviews[wordReviewKey(word.surah, word.ayah, word.word)]?.pronunciation) && !word.isEnd : randomMasks.has(getId(lineIdx, wordIdx));
            case ViewMode.TOGGLE_FIRST_WORD:
                return toggleState === 0 ? word.word === 1 : word.word !== 1;
            case ViewMode.TOGGLE_LAST_WORD:
                if (word.surah && word.ayah) {
                    const info = ayahWordMap.get(`${word.surah}-${word.ayah}`);
                    if (!info) return false;
                    const isLast = word.id === info.lastWordId;
                    return toggleState === 0 ? isLast : !isLast;
                }
                return false;
            default:
                return false;
        }
    }, [mode, toggleState, pageData, randomMasks, ayahWordMap, getId, wordReviews]);

    // =============================================================
    // UNIFIED AYAH SHADOW: DOM Overlays for HIDE_ALL_AYAHS mode
    // Creates a single continuous shadow block per ayah per line
    // =============================================================
    useLayoutEffect(() => {
        if (isReadingView) return; // Each hidden word owns its shadow in flowing text.
        const container = linesContainerRef.current;
        if (!container) return;

        // 1. Remove old shadow overlays (single query, batch removal)
        container.querySelectorAll('.ayah-shadow-overlay').forEach(el => el.remove());

        // 2. Only active in ayah hiding modes (unified shadow)
        if (mode !== ViewMode.HIDE_ALL_AYAHS && mode !== ViewMode.HIDE_RANDOM_AYAHS && !(mode === ViewMode.TOGGLE_FIRST_WORD) && !(mode === ViewMode.TOGGLE_LAST_WORD)) return;

        // Establish the offsetParent BEFORE reading word offsets. Previously
        // this happened after the reads, so a redundant state-reset commit was
        // inadvertently needed to correct the first measurement on each line.
        container.querySelectorAll('.qpc-v2-line[data-line-type="ayah"], .qpc-v2-line[data-line-type="basmallah"]').forEach(lineEl => {
            (lineEl as HTMLElement).style.position = 'relative';
        });

        // ===== PERF: read ALL layout once, then write. The old code ran a triple-
        // nested loop (line × ayah × word) with a querySelectorAll PER (line,ayah)
        // pair AND interleaved reads (offsetLeft/offsetWidth/clientWidth) with
        // writes (appendChild) — classic layout thrashing that forced a synchronous
        // reflow on EVERY iteration, across all 5 mounted pages = the multi-second
        // freeze on every hide/show tap. PHASE 1 reads once; PHASE 2 writes once.
        const groups = new Map<HTMLElement, Map<string, { minLeft: number; maxRight: number }>>();
        const lineWidths = new Map<HTMLElement, number>();

        // Bounding box is computed in LAYOUT coords (offsetLeft/offsetWidth) so the
        // shadow shares the words' untransformed coordinate space and stays aligned
        // even when the line has a scaleX auto-fit transform (getBoundingClientRect
        // would double-apply the scale).
        const hiddenWordEls = container.querySelectorAll<HTMLElement>('[data-reveal-key]');
        for (let i = 0; i < hiddenWordEls.length; i++) {
            const wordEl = hiddenWordEls[i];
            const revealKey = wordEl.getAttribute('data-reveal-key');
            // revealed words are not hidden → skip
            if (!revealKey || revealedIndices.has(revealKey)) continue;

            const lineEl = wordEl.closest('.qpc-v2-line') as HTMLElement | null;
            if (!lineEl) continue;

            // READ once per line (no writes yet → no forced reflow)
            if (!lineWidths.has(lineEl)) {
                lineWidths.set(lineEl, lineEl.clientWidth);
            }

            // READ word layout (batched)
            const l = wordEl.offsetLeft;
            const r = l + wordEl.offsetWidth;

            const surah = wordEl.getAttribute('data-word-surah');
            const ayah = wordEl.getAttribute('data-word-ayah');
            const ayahKey = `${surah}-${ayah}`;

            let lineMap = groups.get(lineEl);
            if (!lineMap) { lineMap = new Map(); groups.set(lineEl, lineMap); }
            let box = lineMap.get(ayahKey);
            if (!box) { box = { minLeft: Infinity, maxRight: -Infinity }; lineMap.set(ayahKey, box); }
            if (l < box.minLeft) box.minLeft = l;
            if (r > box.maxRight) box.maxRight = r;
        }

        // ===== PHASE 2 (WRITE): create + append every overlay AFTER all reads,
        // so the browser invalidates layout once for the whole batch, not per word.
        groups.forEach((lineMap, lineEl) => {
            const lineWidth = lineWidths.get(lineEl) || lineEl.clientWidth;

            lineMap.forEach((box, ayahKey) => {
                // Check if ALL words in this ayah are fully revealed → skip entirely
                const info = ayahWordMap.get(ayahKey);
                if (!info || info.revealKeys.length === 0) return;
                const allRevealed = info.revealKeys.every((rk: string) => revealedIndices.has(rk));
                if (allRevealed) return;

                if (box.minLeft === Infinity) return;

                const finalLeft = Math.max(0, box.minLeft - 3);
                const finalRight = Math.min(lineWidth, box.maxRight + 3);

                const overlay = document.createElement('div');
                overlay.className = 'ayah-shadow-overlay';
                overlay.style.position = 'absolute';
                overlay.style.top = '50%';
                overlay.style.transform = 'translateY(-50%)';
                overlay.style.height = '85%';
                overlay.style.left = `${finalLeft}px`;
                overlay.style.width = `${finalRight - finalLeft}px`;
                overlay.style.backgroundColor = isDarkMode ? '#1e293b' : '#334155';
                overlay.style.borderRadius = '4px';
                overlay.style.zIndex = '5';
                overlay.style.pointerEvents = 'none';

                lineEl.appendChild(overlay);
            });
        });
    }, [mode, pageData, revealedIndices, isDarkMode, toggleState, deviceType, orientation, ayahWordMap, randomMasks, isReadingView]);

    // --- Prefetching Neighbor Pages ---
    useEffect(() => {
        if (!isActive || loading || error) return;

        const prefetch = async (p: number) => {
            if (p < 1 || p > 604) return;
            if ((window as any).qpcV2Cache && (window as any).qpcV2Cache[p.toString()]) return;

            try {
                const res = await fetch(`/data/v2/pages/${p}.json`);
                if (res.ok) {
                    const data = await res.json();
                    if (!(window as any).qpcV2Cache) (window as any).qpcV2Cache = {};
                    (window as any).qpcV2Cache[p.toString()] = data;
                }
            } catch (e) { /* ignore prefetch errors */ }
        };

        // Prefetch next and prev in background - FASTER for quick swiping
        const timer = setTimeout(() => {
            // High priority neighbors
            prefetch(pageNumber + 1);
            prefetch(pageNumber - 1);
            // Extended neighbors for fast momentum
            prefetch(pageNumber + 2);
            prefetch(pageNumber - 2);
        }, 100); // Only 100ms delay to be ready for fast swipes

        return () => clearTimeout(timer);
    }, [pageNumber, loading, error, isActive]);

    // --- Font Injection (V2) ---
    useEffect(() => {
        // Unified: block (never garbage) + reuse the shared helper.
        ensurePageFontStyle(pageNumber);
        const fonts = (document as any).fonts;
        if (fonts?.load && !warmedFontPages.has(pageNumber)) {
            fonts.load(`1em 'p${pageNumber}-v2'`).catch(() => { /* ignore */ });
        }
    }, [pageNumber]);

    const webCommentary = useMemo(() => {
        if (!webReadingTafsir || !pageData) return;
        const ends: { key: string; surah: number; ayah: number }[] = [];
        const hiddenVerses = new Set<string>();
        pageData.lines.forEach((line, lineIndex) => {
            if (line.lineType !== 'ayah') return;
            line.words.forEach((word, wordIndex) => {
                const key = word.surah + ':' + word.ayah;
                if (word.isEnd) ends.push({ key, surah: word.surah, ayah: word.ayah });
                else if (mode !== ViewMode.SHOW_ALL && isHidden(lineIndex, wordIndex)) hiddenVerses.add(key);
            });
        });
        const blocks = new Map<string, { first: number; hidden: boolean; passage?: number }>();
        let previous: typeof ends[number] | undefined;
        for (const verse of ends) {
            const passage = getWebTafsirPassage(webReadingTafsir, verse.key);
            const previousBlock = previous && blocks.get(previous.key);
            const grouped = passage !== undefined && previousBlock?.passage === passage &&
                previous?.surah === verse.surah && previous.ayah + 1 === verse.ayah;
            if (grouped) blocks.delete(previous.key);
            blocks.set(verse.key, {
                first: grouped ? previousBlock.first : verse.ayah,
                hidden: hiddenVerses.has(verse.key) || (grouped && previousBlock.hidden),
                passage,
            });
            previous = verse;
        }
        return blocks;
    }, [webReadingTafsir, pageData, mode, isHidden]);

    const renderWebTafsir = (word: AdaptedWord) => {
        if (!word.isEnd || !webReadingTafsir) return null;
        const verseKey = word.surah + ':' + word.ayah;
        const block = webCommentary?.get(verseKey);
        if (!block || block.hidden) return null;
        const passage = block.passage === undefined ? undefined : webReadingTafsir.passages[block.passage];
        const label = block.first === word.ayah ? formatNumber(word.ayah, language)
            : `${formatNumber(block.first, language)}–${formatNumber(word.ayah, language)}`;
        return (
            <article key={verseKey} data-web-tafsir-verse={verseKey} className="web-tafsir-card"
                lang={webReadingTafsir.language} dir={webReadingTafsir.direction}>
                <h3>{t.tafsirAyah} · {label}</h3>
                <p>{passage?.text || guideTafsirAyahUnavailable[webReadingTafsir.language]}</p>
                {passage?.footnotes && <p className="web-tafsir-footnotes">{passage.footnotes}</p>}
            </article>
        );
    };

    // --- Styling Helpers ---
    const containerStyles = useMemo<React.CSSProperties>(() => {
        const isTabLandscape = deviceType === 'tablet' && orientation === 'landscape';
        const isMobLandscape = deviceType === 'mobile' && orientation === 'landscape';
        const isLandscape = isTabLandscape || isMobLandscape;
        const isDesktop = deviceType === 'desktop';

        let paddingValue = '10px 5px'; // Minimized side padding
        if (deviceType === 'tablet') {
            paddingValue = orientation === 'portrait' ? '50px 70px' : '15px 20px 20px 20px';
        }
        return {
            width: '100%',
            maxWidth: isDesktop ? '800px' : (isTabLandscape ? '1200px' : '800px'),
            height: (isLandscape || isDesktop) ? 'auto' : '100%',
            minHeight: (isLandscape || isDesktop) ? '100dvh' : '100%',
            padding: paddingValue,
            marginLeft: 'auto',
            marginRight: 'auto',
            display: 'flex',
            flexDirection: 'column' as const,
            boxSizing: 'border-box' as const,
            touchAction: 'pan-y',
            overflowX: 'hidden' as const,
            overflowY: isDesktop ? 'auto' : undefined,
            gap: isDesktop ? '1.5vh' : undefined,
        };
    }, [deviceType, orientation]);

    // Helper to reveal next hidden item (Shared logic for Click and Space key)
    const revealNextHidden = useCallback(() => {
        if (!pageData) return;

        // Iterate through lines and words to find the first one that is hidden
        for (let lineIdx = 0; lineIdx < pageData.lines.length; lineIdx++) {
            const line = pageData.lines[lineIdx];
            if (line.lineType === 'ayah') {
                for (let wordIdx = 0; wordIdx < line.words.length; wordIdx++) {
                    const word = line.words[wordIdx];
                    if (!word.isEnd) { // Don't reveal verse numbers
                        const wordId = getId(lineIdx, wordIdx);

                        // Check if currently hidden
                        const isCurrentlyHidden = isHidden(lineIdx, wordIdx);

                        if (isCurrentlyHidden) {
                            // FOUND IT! Reveal this one and stop.
                            toggleReveal(wordId, word.surah, word.ayah);

                            // Scroll into view if the bottom of the ayah is outside the visible area
                            setTimeout(() => {
                                let targetElement: HTMLElement | null = null;

                                if (word.surah !== undefined && word.ayah !== undefined) {
                                    const allWordsOfAyah = Array.from(document.querySelectorAll(`[data-word-surah="${word.surah}"][data-word-ayah="${word.ayah}"]`)) as HTMLElement[];
                                    if (allWordsOfAyah.length > 0) {
                                        targetElement = allWordsOfAyah[allWordsOfAyah.length - 1];
                                    }
                                }

                                if (targetElement) {
                                    const rect = targetElement.getBoundingClientRect();
                                    const isVisible = (
                                        rect.top >= 0 &&
                                        rect.bottom <= (window.innerHeight || document.documentElement.clientHeight)
                                    );

                                    if (!isVisible) {
                                        targetElement.scrollIntoView({ behavior: 'smooth', block: 'center' });
                                    }
                                }
                            }, 50);

                            return;
                        }
                    }
                }
            }
        }
    }, [pageData, isHidden, toggleReveal]);

    const isMobileLandscape = useMemo(() => deviceType === 'mobile' && orientation === 'landscape', [deviceType, orientation]);
    const isTabletLandscape = useMemo(() => deviceType === 'tablet' && orientation === 'landscape', [deviceType, orientation]);

    const fontSizeClass = useMemo(() => {
        if (deviceType === 'desktop') return 'clamp(16px, 1.8vw, 19px)';
        if (deviceType === 'mobile') return isMobileLandscape ? '4.8vw' : 'min(2.7vh, 5.0vw)';
        // خط اللوحي الأفقي كان ثابتاً 54px لا يتكيف مع عرض الشاشة، فكانت
        // الأسطر المزدحمة تتجاوز وتُقتطع على الأجهزة ذات العرض الأفقي 900-1100px
        // (يشملها الجوالات الكبيرة عند التدوير). صرناه مرناً بنفس منطق الجوال.
        if (deviceType === 'tablet') return isTabletLandscape ? 'clamp(36px, 4.4vw, 54px)' : '20px';
        return '20px';
    }, [deviceType, isMobileLandscape, isTabletLandscape]);

    // Handle Space Key for Sequential Reveal (Always Active)
    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.code === 'Space' && !e.defaultPrevented) {
                // Let focused controls handle their own keyboard activation.
                if (document.activeElement?.closest('button, a[href], input, textarea, select, summary, [role="button"], [contenteditable="true"]')) return;
                e.preventDefault(); // Prevent scrolling
                revealNextHidden();
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [revealNextHidden]);

    // Line Height
    // خُفّض ارتفاع السطر قليلاً للموبايل والتابلت (من 1.1 إلى 1.05) ليتسع
    // ارتفاع الأسطر الخمسة عشر داخل الحاوية دون قص السطر الأخير.
    // قيمة الكمبيوتر (2.2) لم تُمَس.
    const lineHeightVal = deviceType === 'desktop' ? '2.2' : '1.05'; // Standard QPC V2 Line height

    const fontName = showWebTajweed ? webTajweedFamily(pageNumber) : `p${pageNumber}-v2`;

    // --- Renderers ---
    // ... SurahName and Basmallah remain similar ...

    const renderSurahName = (line: Line) => {
        const surahRating = getSurahRating(line.surahNumber || 1);
        const isUnified = surahRatings?.find(r => r.surahNumber === (line.surahNumber || 1))?.isUnified || false;

        return (
            <div className={clsx("w-full flex items-center justify-center", isSpecialPage ? "mb-2 h-auto" : "h-full")}>
                <SurahFrame
                    surahNumber={line.surahNumber || 1}
                    t={t}
                    language={language}
                    onClick={() => onRateSurah?.(line.surahNumber || 1)}
                    currentRating={surahRating}
                    isUnified={isUnified}
                    isActive={isActive}
                />
            </div>
        );
    };

    const renderBasmallah = (line: Line, isHighlighted: boolean) => (
        <div
            className={clsx(
                "flex items-center justify-center w-full qpc-basmalah transition-colors duration-500 notranslate",
                isSpecialPage && "mb-2",
                isHighlighted && "target-ayah-highlight px-4 py-1"
            )}
            translate="no"
            style={{
                height: isSpecialPage ? (deviceType === 'desktop' ? '1.9em' : '2.8em') : '100%',
                marginTop: isSpecialPage ? (deviceType === 'desktop' ? '0' : '0.5rem') : 0,
                marginBottom: isSpecialPage ? (deviceType === 'desktop' ? '0' : '0.5rem') : 0
            }}
        >
            <div
                style={{
                    fontFamily: 'QPC_V2_Basmalah', // Use Page 1 V2 Font
                    fontSize: isSpecialPage ? '1.5rem' : fontSizeClass,
                    direction: 'rtl',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: isSpecialPage ? '0.4em' : '0.15em' // Reduced consistent spacing between words
                }}
                className={clsx(
                    "text-slate-800 dark:text-slate-200 qpc-v2-text transition-colors duration-500",
                    isHighlighted && "text-amber-900 dark:text-amber-200"
                )}
            >
                {/* Split glyphs for consistent spacing: Bism, Allah, ARrahman, ARrahim */}
                <span>ﱁ</span>
                <span>ﱂ</span>
                <span>ﱃ</span>
                <span>ﱄ</span>
            </div>
        </div>
    );

    // =============================================================
    // AUTO-FIT LINES: Prevent edge clipping of last word / ayah number
    // Each KFGQPC line is rendered with flex `space-between` + nowrap inside
    // a container with `overflow-x: hidden`. When a line's natural content
    // width exceeds the line box (e.g. responsive font drift across devices),
    // the inline-start side (last word / ayah number in RTL) overflows and is
    // clipped. We measure the natural width and apply a horizontal `scaleX`
    // (origin = right in RTL) just enough to bring it back inside the box.
    //
    // - transform is immune to the `!important` font-size rules in index.css.
    // - Hand-tuned overrides still apply to the legacy page layout. The shelf
    //   measures every line because it uses a different measure and word gap.
    // - Must re-measure AFTER the page font loads (font is injected dynamically),
    //   otherwise widths are measured against a fallback font.
    // =============================================================
    useLayoutEffect(() => {
        if (isReadingView) return; // Font scaling / fixed-line fitting belongs only to the original view.
        const container = linesContainerRef.current;
        if (!container) return;

        let raf = 0;                 // pending rAF id (0 = none)
        let fitScheduled = false;    // guard: at most one rAF fit per frame
        let needsRefit = false;      // a trigger fired mid-flight → one more pass

        const settingsKey = `${deviceType}|${orientation}|${fontSizeClass}|${webShelfPage}`;
        if (fitCacheGen !== settingsKey) {
            fitCacheGen = settingsKey;
            clearFitCache();
        }
        const cacheKey = `${settingsKey}|p${pageNumber}|font:${fontName}`;

        const fitLines = () => {
            // Auto-fit applies in BOTH portrait and landscape: in portrait lines
            // are fixed-height/overflow-hidden; in landscape they scroll, yet a
            // line wider than the viewport still gets clipped at the edge. Scaling
            // only the overflowing lines (origin 'right') pulls the cut-off side
            // back in without distorting the rest of the page.
            const lines = container.querySelectorAll<HTMLElement>('.qpc-v2-line[data-line-type="ayah"]');

            // ===== CACHE HIT: replay the resolved transforms WRITE-ONLY. =====
            // This page was already aligned under the exact same settings, so we
            // skip every layout read (clientWidth/offsetWidth) — zero forced
            // reflow — and just re-apply the stored per-line transforms. The DOM
            // elements are freshly mounted on carousel re-render, so we must
            // re-apply (we can't rely on a previous transform still being inline).
            // We also guard on line count: if the page's structure changed since
            // the entry was stored (e.g. pageData refreshed with different lines),
            // we treat it as a miss and re-measure instead of trusting stale data.
            const cached = fitCache.get(cacheKey);
            if (cached && cached.lineCount === lines.length) {
                lines.forEach((line) => {
                    const lineIdx = Number(line.getAttribute('data-line-index'));
                    // احترم الإصلاح اليدوي: لا نلمس هذه الأسطر، نترك React inline
                    // (scaleX من LINE_STYLE_OVERRIDES) ساريًا. مسح الـ transform هنا
                    // كان يُعطّل الإصلاح اليدوي فيعود اقتطاع نهاية السطر.
                    if (!webShelfPage && LINE_STYLE_OVERRIDES[pageNumber]?.[lineIdx]) return;
                    const entry = cached.byLineIdx[lineIdx];
                    if (entry) {
                        line.style.transformOrigin = entry.origin;
                        line.style.transform = entry.scale === null ? '' : `scaleX(${entry.scale})`;
                    } else {
                        // A line added since the cache was filled (defensive) -> clear.
                        line.style.transform = '';
                        line.style.transformOrigin = '';
                    }
                });
                fitScheduled = false;
                if (needsRefit) {
                    needsRefit = false;
                    scheduleFit();
                }
                return;
            }

            // ===== DEFER COLD MEASUREMENT while it would harm the user =====
            // Two situations where measuring now is wrong or wasteful, never both
            // corrupting the cache:
            //
            // 1) A flip transition is running (swipeActiveRef). The measurement
            //    forces a synchronous layout reflow; doing it mid-flip is exactly
            //    what freezes the animation. The cached replay above already keeps
            //    already-visited pages fitted for free (writes only, no reflow), so
            //    deferring ONLY the cold measurement costs nothing visible — when
            //    the flip ends the scheduler is nudged (see subscribeSwipeActive)
            //    and this runs against a fully settled page.
            // 2) This slide is currently paint-skipped by content-visibility:auto
            //    (off-screen, non-active). Layout is NOT computed for skipped
            //    content, so widths read as the placeholder (0), and we would cache
            //    a corrupt fit. Wait until the page is actually rendered. We detect
            //    this via checkVisibility when available; if the API is missing we
            //    fall through and measure normally.
            if (swipeActiveRef.current) {
                fitScheduled = false;
                return; // re-triggered on swipe end via scheduleFitRef nudge
            }

            // ===== PHASE 1: READ — gather every line's measurement in one pass
            // with NO style write interleaved. The OLD code wrote transform then
            // read the next line's width (and summed children offsetWidth) inside
            // the same loop, forcing the browser to flush its layout queue on
            // every single line — classic "layout thrashing" (the ~200ms cost).
            // Reading everything first, with nothing written in between, lets the
            // browser batch a single layout pass. offsetWidth is unaffected by
            // transforms, so no per-line reset is needed before measuring. =====
            const pending: Array<{ el: HTMLElement; scale: number | null; origin: string }> = [];
            lines.forEach((line) => {
                const lineIdx = Number(line.getAttribute('data-line-index'));
                // احترم الإصلاح اليدوي: لا نضيفه لقائمة التعديل ولا نلمس transform.
                // (سابقًا كنا ندفع scale:null ثم نمسح transform في المرحلة الثانية،
                //  فكنا نُلغي scaleX الذي ضبطه LINE_STYLE_OVERRIDES.)
                if (!webShelfPage && LINE_STYLE_OVERRIDES[pageNumber]?.[lineIdx]) {
                    return;
                }
                const avail = line.clientWidth; // READ
                if (!avail) {
                    pending.push({ el: line, scale: null, origin: '' });
                    return;
                }

                // Natural content width = sum of direct children's layout widths.
                // Skip absolutely-positioned overlays (shadow/highlight) that are
                // appended as direct children in hiding/search/audio modes.
                const isCentered = line.dataset.isCentered === 'true';
                let natural = 0;
                let itemCount = 0;
                line.querySelectorAll<HTMLElement>(':scope > *').forEach((ch) => {
                    if (ch.classList.contains('ayah-shadow-overlay') || ch.classList.contains('hl-ayah-overlay')) return;
                    // Keep fractional glyph advances when summing shelf lines.
                    const width = webShelfPage ? parseFloat(getComputedStyle(ch).width) : ch.offsetWidth;
                    natural += Number.isFinite(width) ? width : ch.offsetWidth;
                    itemCount++;
                });
                if (webShelfPage && isCentered && itemCount > 1) {
                    natural += (parseFloat(getComputedStyle(line).columnGap) || 0) * (itemCount - 1);
                }

                // +1px tolerance to ignore sub-pixel rounding.
                if (natural > avail + 1) {
                    const ratio = avail / natural;
                    const scale = webShelfPage ? ratio : Math.max(0.78, ratio);
                    const origin = isCentered ? 'center' : 'right center';
                    pending.push({ el: line, scale, origin });
                } else {
                    pending.push({ el: line, scale: null, origin: '' });
                }
            });

            // ===== PHASE 2: WRITE — apply every transform AFTER all reads are
            // done, so the browser invalidates layout once for the whole batch
            // instead of once per line. The computed scaleX values are identical
            // to the old per-line version; only the ORDER changed (reads, then
            // writes), which is what removes the thrashing. =====
            const byLineIdx: Record<number, FitLineEntry> = {};
            pending.forEach(({ el, scale, origin }) => {
                if (scale === null) {
                    el.style.transform = '';
                    el.style.transformOrigin = '';
                } else {
                    el.style.transformOrigin = origin;
                    el.style.transform = `scaleX(${scale})`;
                }
                const idx = Number(el.getAttribute('data-line-index'));
                byLineIdx[idx] = { scale, origin };
            });

            // Cache the resolved fit so the next visit (or a carousel re-render
            // of an already-aligned page) replays it write-only.
            storeFitCache(cacheKey, { byLineIdx, lineCount: lines.length });

            // Release the per-frame guard AFTER running. If another trigger
            // landed while we were pending/running, give it exactly one more
            // pass — this is what keeps the post-font re-measure (visual parity)
            // while never running more than once per animation frame.
            fitScheduled = false;
            if (needsRefit) {
                needsRefit = false;
                scheduleFit();
            }
        };

        // Unified scheduler. This effect used to fire fitLines from THREE
        // separate triggers (mount rAF, font-ready rAF, settle timer) plus a raw
        // `resize` listener that fired on every tick — each one a full forced
        // reflow. Now every trigger goes through scheduleFit, which collapses
        // concurrent triggers into a single fit per animation frame (the guard)
        // while still guaranteeing one extra pass if a trigger lands mid-flight
        // (needsRefit) — so the post-font re-measure is never lost.
        const scheduleFit = () => {
            if (fitScheduled) {
                needsRefit = true;
                return;
            }
            fitScheduled = true;
            cancelAnimationFrame(raf);
            raf = requestAnimationFrame(fitLines);
        };

        // Expose the latest scheduler so the swipe-end subscription (outside this
        // effect) can nudge a deferred cold measurement to run once the flip ends.
        scheduleFitRef.current = scheduleFit;

        scheduleFit();   // was: requestAnimationFrame(fitLines)

        // Re-fit once THIS page's own font is ready (targeted, not the global
        // document.fonts.ready — that re-fires on every font load during swipes
        // and caused repeated forced reflows).
        const fonts = (document as any).fonts;
        if (fonts?.load) {
            const alreadyDecoded = isPageFontReady(pageNumber);
            fonts.load(`1em '${fontName}'`)
                .then(() => {
                    // The pre-font pass measured against the fallback font; drop
                    // that cached entry so the re-fit measures the true glyph
                    // widths and stores the correct transforms.
                    if (!alreadyDecoded) fitCache.delete(cacheKey);
                    scheduleFit();   // was: requestAnimationFrame(fitLines)
                })
                .catch(() => { });
        }

        // Debounced resize. A live drag fires `resize` dozens of times per
        // second; the old code reflowed on each. Now we coalesce into one fit
        // shortly after the gesture settles. Actual container width changes are
        // fitted before paint by the observer below.
        let resizeTimer: ReturnType<typeof setTimeout>;
        const onResize = () => {
            const slide = container.closest('.swiper-slide');
            if (slide && !slide.classList.contains('swiper-slide-active')) return;
            clearTimeout(resizeTimer);
            resizeTimer = setTimeout(() => {
                // Every page's available width changes with the window, so the
                // stored transforms are wrong at the new size — drop them all
                // and let each page re-measure on its next fit.
                clearFitCache();
                scheduleFit();
            }, 120);
        };
        window.addEventListener('resize', onResize);

        // Observe the actual line area, including Swiper's new slide width.
        // ResizeObserver runs before paint, so no frame uses the previous
        // orientation's fit or waits for a delayed corrective pass.
        const getFitSize = () => webShelfPage ? `${container.clientWidth}x${container.clientHeight}` : container.clientWidth;
        let measuredSize = getFitSize();
        const widthObserver = new ResizeObserver(() => {
            const size = getFitSize();
            if (size === measuredSize) return;
            measuredSize = size;
            fitCache.delete(cacheKey);
            const slide = container.closest('.swiper-slide');
            if (slide && !slide.classList.contains('swiper-slide-active')) return;
            cancelAnimationFrame(raf);
            fitLines();
        });
        widthObserver.observe(container);

        return () => {
            cancelAnimationFrame(raf);
            widthObserver.disconnect();
            clearTimeout(resizeTimer);
            window.removeEventListener('resize', onResize);
            scheduleFitRef.current = null; // effect torn down — drop the stale nudge handle
        };
    }, [pageData, pageNumber, deviceType, orientation, mode, toggleState, fontSizeClass, isReadingView, fontName, webShelfPage]);

    // Clear meaning on page change
    useEffect(() => {
        setSelectedWordMeaning(null);
    }, [pageNumber]);

    // Pre-decode upcoming page fonts so swiping doesn't freeze.
    // Each page has its own ~150KB font; decoding it the first time you land on
    // a page blocks the main thread (the "freeze on swipe"). We warm a window
    // AHEAD of time, but carefully to avoid the past startup regression:
    //   - ONLY the active page schedules warming (not all 5 buffered slides),
    //   - deferred to idle (never blocks first paint or the swipe gesture).
    // TWO tiers (this is the fix for the swipe freeze):
    //   - URGENT ±1/±2/±3 with a SHORT idle timeout (~100ms) so the very next
    //     few swipes land on an already-decoded font even during fast
    //     consecutive paging. The old single tier used a 1500ms timeout, so
    //     mid-swipe the next page's font was usually still cold -> ~0.5s blank.
    //   - BACKGROUND ±4..±7 with a longer timeout to absorb momentum swipes.
    useEffect(() => {
        if (!isActive) return;
        let cancelled = false;
        let timer: ReturnType<typeof setTimeout>;
        let idleId: number | undefined;
        const queue = Array.from({ length: 7 }, (_, i) => [pageNumber + i + 1, pageNumber - i - 1])
            .flat().filter(p => p >= 1 && p <= 604 && !warmedFontPages.has(p));
        const ric = (window as any).requestIdleCallback;
        const schedule = (delay: number) => {
            if (cancelled || !queue.length) return;
            timer = setTimeout(() => {
                if (typeof ric === 'function') idleId = ric(step, { timeout: 500 });
                else step();
            }, delay);
        };
        const step = () => {
            idleId = undefined;
            if (cancelled) return;
            // Idle callbacks with a timeout may fire during an active gesture.
            // Never start a burst of font decodes in the middle of that gesture.
            if (isSwipeActive()) { schedule(80); return; }
            const next = queue.shift();
            if (next !== undefined) ensurePageFontWarm(next);
            schedule(queue.length && Math.abs(queue[0] - pageNumber) > 3 ? 200 : 40);
        };
        schedule(60);
        return () => {
            cancelled = true;
            clearTimeout(timer);
            if (idleId !== undefined) (window as any).cancelIdleCallback?.(idleId);
        };
    }, [isActive, pageNumber]);

    // Final check: is this page in our global memory cache?
    const isPageInCache = !!(window as any).qpcV2Cache?.[pageNumber.toString()];

    // Only show spinner if we have NO data for this page AND it's not in memory cache.
    // This effectively makes cached pages load INSTANTLY with zero flicker.
    // Font-readiness join: with cold fonts (direct jumps) we keep the spinner
    // even when the JSON is cached — rendering PUA codepoints in a fallback
    // font is the garbage-glyph bug this whole gate exists to prevent.
    const fontReady = isPageFontReady(pageNumber);
    if ((!pageData || pageData.pageNumber !== pageNumber) && (!isPageInCache || !fontReady)) return (
        <div className="flex flex-col h-full items-center justify-center min-h-[400px]">
            <div className="w-12 h-12 border-4 border-amber-200 border-t-amber-600 rounded-full animate-spin mb-4" />
            <p className="text-amber-800/60 dark:text-amber-200/60 text-sm font-bold tracking-widest">{t.loading}</p>
        </div>
    );
    if (error || !pageData) return (
        <div className="flex flex-col h-full items-center justify-center min-h-[400px]">
            <WifiOff size={48} className="text-red-400 mb-4" />
            <p className="text-slate-600 dark:text-slate-400">{t.dataError}</p>
        </div>
    );

    const isSpecialPage = pageNumber === 1 || pageNumber === 2;

    const renderContent = () => (
        <div
            data-device-type={deviceType}
            data-orientation={orientation}
            translate="no"
            className={clsx(
                isReadingView ? "reading-page-qpc relative notranslate" : "mushaf-page-qpc w-full mx-auto flex flex-col justify-between px-2 pb-2 pt-0 shadow-lg mt-0 mb-0 rounded-sm relative notranslate",
                webShelfPage && !isReadingView && "shelf-mushaf-page",
                !isReadingView && isSpecialPage && "special-page-frame",
                className
            )}
            data-web-tajweed-page={showWebTajweed ? pageNumber : undefined}
            data-web-tafsir-page={webReadingTafsir ? pageNumber : undefined}
            style={{
                ...(isReadingView ? { fontFamily: fontName } : containerStyles),
                backgroundColor: 'var(--bg-primary)',
                color: 'var(--text-primary)',
                // Apply "Book" constraint
                aspectRatio: (!isReadingView && deviceType === 'desktop' && !isSpecialPage) ? '0.65' : undefined,
                // NOTE: content-visibility:auto is intentionally NOT used here.
                // Diagnostics proved it HURTS: when a slide leaves the viewport it
                // gets un-painted, and on return the browser RE-PAINTS it from
                // scratch — that re-paint was the recurring freeze even when
                // flipping back and forth between the SAME two pages. Instead we
                // rely on `will-change`/`contain` on .swiper-slide (index.css)
                // which keeps each painted slide on a GPU layer, so a return visit
                // is a cheap composite, not a re-paint. The active page is always
                // painted normally.
            }}
        >
            {/* الترويسة العلوية لكافة الأجهزة */}
            <div
                className="page-header pb-1 mb-2 border-b border-amber-200/40 dark:border-amber-800/40"
                style={{
                    fontFamily: "'Almarai', sans-serif",
                    fontSize: '0.85rem',
                    color: accentColor,
                    display: 'grid',
                    gridTemplateColumns: '1fr auto 1fr',
                    alignItems: 'center',
                    width: '100%',
                    padding: '0.1rem 5px',
                    position: 'relative',
                    zIndex: 10,
                    backgroundColor: 'transparent',
                    textAlign: 'center',
                    direction: 'rtl'
                }}
            >
                {(() => {
                    const currentSurahNum = (() => {
                        const header = pageData.lines.find(l => l.surahNumber);
                        if (header && header.surahNumber) return header.surahNumber;

                        for (const line of pageData.lines) {
                            if (line.words && line.words.length > 0) {
                                const firstS = line.words.find(w => w.surah)?.surah;
                                if (firstS) return firstS;
                            }
                        }
                        return 1;
                    })();

                    const sIndex = currentSurahNum - 1;
                    const surahName = t.surahNames[sIndex] || '...';
                    const surahDisplay = language === 'ar' ? `${t.surahPrefix} ${surahName}` : `${surahName} ${t.surah}`;
                    const pageNumberOnRight = pageNumber % 2 !== 0;
                    const pageNumDisplay = (
                        <span className="relative">
                            {formatNumber(pageNumber, language)}
                            {isPageBookmarked && (
                                <Bookmark width={13} height={22} preserveAspectRatio="none" fill="currentColor"
                                    className="pointer-events-none absolute text-red-700 dark:text-red-400"
                                    style={{ top: 'calc(50% - 4px)',
                                        [pageNumberOnRight ? 'insetInlineStart' : 'insetInlineEnd']: 'calc(100% + 7px)' }}
                                    data-page-bookmark={pageNumber} role="img" aria-label={t.bookmark} />
                            )}
                        </span>
                    );

                    return (
                        <>
                            <span className={clsx("text-right whitespace-nowrap min-w-0", !pageNumberOnRight && "truncate")}>
                                {pageNumberOnRight ? pageNumDisplay : surahDisplay}
                            </span>

                            <div className="flex flex-col items-center justify-center gap-0 px-2 opacity-90">
                                {(() => {
                                    const div = PAGE_DIVISIONS[pageNumber];
                                    if (!div) return null;

                                    const juzNum = formatNumber(div.juz, language);
                                    const hizbNum = formatNumber(Math.ceil(div.hizbQuarter / 4), language);
                                    const rubNum = formatNumber((((div.hizbQuarter - 1) % 4) + 1), language);

                                    return (
                                        <div className="flex items-center gap-1.5 text-[0.70rem] md:text-[0.80rem] whitespace-nowrap">
                                            <span>{t.juz} {juzNum}</span>
                                            <span className="w-1 h-1 rounded-full bg-current opacity-30" />
                                            <span>{t.hizb} {hizbNum}</span>
                                            <span className="w-1 h-1 rounded-full bg-current opacity-30" />
                                            <span>{t.rub} {rubNum}</span>
                                        </div>
                                    );
                                })()}
                            </div>

                            <span className={clsx("text-left whitespace-nowrap min-w-0", pageNumberOnRight && "truncate")}>
                                {pageNumberOnRight ? surahDisplay : pageNumDisplay}
                            </span>
                        </>
                    );
                })()}
            </div>

            <div ref={linesContainerRef} className={isReadingView ? 'reading-lines-container' : 'quran-lines-container flex-1 flex flex-col'} style={{
                direction: 'rtl',
                margin: '0 auto',
                width: !isReadingView && isNativeApp && (deviceType === 'mobile' || deviceType === 'tablet') ? '96%' : '100%'
            }}>
                {pageData.lines.map((line, idx) => (
                    <React.Fragment key={`line-${idx}`}>
                    <div
                        data-line-type={line.lineType}
                        data-is-centered={line.isCentered}
                        data-line-index={idx}
                        data-word-count={line.words.length}
                        className={clsx(
                            "w-full flex items-center qpc-v2-line",
                            line.isCentered ? "justify-center force-center" : "justify-between"
                        )}
                        style={{
                            flex: (isSpecialPage || orientation === 'landscape') ? '0 0 auto' : '1 1 0px',
                            height: (isSpecialPage || orientation === 'landscape') ? 'auto' : 'auto',
                            minHeight: (isSpecialPage || orientation === 'landscape') ? 'auto' : '0',
                            maxHeight: 'none',
                            fontFamily: fontName,
                            fontPalette: showWebTajweed && isDarkMode ? webTajweedPalette(pageNumber) : undefined,
                            direction: 'rtl',
                            lineHeight: isSpecialPage ? '1.4' : lineHeightVal,
                            whiteSpace: 'nowrap',
                            flexWrap: 'nowrap',
                            justifyContent: line.isCentered ? 'center' : 'space-between',
                            alignSelf: 'stretch',
                            width: '100%',
                            gap: line.isCentered ? '4px' : '0px',
                            marginTop: deviceType === 'desktop' ? '1.5vh' : undefined,
                            marginBottom: deviceType === 'desktop' ? '1.5vh' : undefined,
                            // Manual clipping fixes apply in both orientations: the
                            // same overflowing lines get cut in landscape too.
                            ...(!webShelfPage ? LINE_STYLE_OVERRIDES[pageNumber]?.[idx] : {}),
                            ...(isReadingView ? { display: line.lineType === 'ayah' ? 'contents' : 'flex', flex: '0 0 100%', minHeight: 'auto', margin: 0, transform: 'none' } : {}),
                        }}
                    >
                        {line.lineType === 'surah_name' && renderSurahName(line)}
                        {line.lineType === 'basmallah' && renderBasmallah(line, (highlightedAyah?.ayah === 0 && highlightedAyah?.surah === line.surahNumber) || (playingAyahId === `${line.surahNumber}-1` && line.surahNumber === 1))}
                        {line.lineType === 'ayah' && (() => {
                            return (
                                <>
                                    {line.words.map((word, wIdx) => {
                                        const shouldHide = isHidden(idx, wIdx) && !word.isEnd;
                                        const wordId = getId(idx, wIdx);
                                        const verseKey = word.surah + ':' + word.ayah;
                                        const decoration = word.isEnd ? verseDecorations.get(`${word.surah}-${word.ayah}`) : undefined;
                                        const isWitnessWord = !word.isEnd && tajweedWitness?.verse === verseKey && tajweedWitness.focus.includes(word.word);
                                        const tajweedWordFont = showWebTajweed && !word.isEnd
                                            ? getWebTajweedWordFont(pageNumber, verseKey + ':' + word.word, shouldHide, isDarkMode) : undefined;
                                        const review = !word.isEnd ? wordReviews[wordReviewKey(word.surah, word.ayah, word.word)] : undefined;

                                        return (
                                            <React.Fragment key={wIdx}>
                                                <span
                                                    id={isActive && word.surah === 1 && word.ayah === 2 && word.word === 1 ? 'tour-word-long-press' : undefined}
                                                    data-word-surah={word.surah}
                                                    data-word-ayah={word.ayah}
                                                    data-open-ayah-options={word.isEnd ? verseKey : undefined}
                                                    data-tajweed-witness-word={isWitnessWord ? word.word : undefined}
                                                    data-word-position={isReadingView ? word.word : undefined}
                                                    data-reveal-key={shouldHide ? wordId : undefined}
                                                    className={clsx(
                                                        `qpc-v2-text cursor-pointer transition-colors duration-300 relative`,
                                                        (activeWord?.surah === word.surah && activeWord?.ayah === word.ayah && activeWord?.word === word.word) && "bg-amber-300 dark:bg-amber-700/80 rounded px-1",
                                                        isReadingView && ((highlightedAyah?.surah === word.surah && highlightedAyah?.ayah === word.ayah) || playingAyahId === `${word.surah}-${word.ayah}`) && 'reading-word-highlight',
                                                        shouldHide
                                                            ? (mode === ViewMode.HIDE_RANDOM_WORDS
                                                                ? "rounded-sm" // Per-word shadow: bg applied via style below
                                                                : "text-transparent") // Unified shadow: no bg on individual words
                                                            : "hover:text-amber-600 outline-none"
                                                    )}
                                                    style={{
                                                        ...tajweedWordFont,
                                                        fontSize: isSpecialPage ? '1.5rem' : fontSizeClass,
                                                        lineHeight: '1.2',
                                                        flexShrink: line.isCentered ? 0 : 1,
                                                        color: shouldHide ? 'transparent' : (isDarkMode ? '#f5f5f5' : '#1a1a1a'),
                                                        backgroundColor: shouldHide && mode === ViewMode.HIDE_RANDOM_WORDS ? (isDarkMode ? '#1e293b' : '#334155') : review?.forgotten ? 'rgba(250,204,21,0.16)' : review?.pronunciation ? 'rgba(251,146,60,0.16)' : undefined,
                                                        boxShadow: !shouldHide && review?.forgotten && review?.pronunciation ? 'inset 0 -1px rgba(251,146,60,0.55)' : undefined,
                                                        borderRadius: shouldHide && mode === ViewMode.HIDE_RANDOM_WORDS ? '3px' : undefined,
                                                        zIndex: 10,
                                                        ...(isReadingView ? {
                                                            fontSize: readingFontSize,
                                                            flexShrink: 0,
                                                            backgroundColor: shouldHide ? (isDarkMode ? '#1e293b' : '#334155') : review?.forgotten ? 'rgba(250,204,21,0.16)' : review?.pronunciation ? 'rgba(251,146,60,0.16)' : undefined,
                                                            borderRadius: shouldHide ? '3px' : undefined,
                                                        } : {}),
                                                    }}
                                                    onPointerDown={(e) => {
                                                        if (readingGestureRef?.current) return;
                                                        // A second finger must not orphan the first finger's
                                                        // timer before the pinch-start cancellation can run.
                                                        if (longPressTimerRef.current) clearTimeout(longPressTimerRef.current);
                                                        isLongPressRef.current = false;
                                                        const startX = e.clientX;
                                                        const startY = e.clientY;
                                                        pointerStartPosRef.current = { x: startX, y: startY };

                                                        longPressTimerRef.current = setTimeout(() => {
                                                            if (readingGestureRef?.current) return;
                                                            isLongPressRef.current = true;
                                                            const currentAyahKey = `${word.surah}-${word.ayah}`;

                                                            if (shouldHide) {
                                                                const isAyahHiddenMode = (mode === ViewMode.HIDE_RANDOM_AYAHS && randomMasks.has(currentAyahKey)) || (mode === ViewMode.HIDE_ALL_AYAHS);
                                                                if (isAyahHiddenMode) {
                                                                    toggleReveal(wordId, word.surah, word.ayah);
                                                                    if (navigator.vibrate) navigator.vibrate(50);
                                                                    return;
                                                                }

                                                                const isWordHiddenMode = (mode === ViewMode.HIDE_RANDOM_WORDS) || (mode === ViewMode.TOGGLE_FIRST_WORD) || (mode === ViewMode.TOGGLE_LAST_WORD);
                                                                if (isWordHiddenMode) {
                                                                    const info = ayahWordMap.get(currentAyahKey);
                                                                    if (info) {
                                                                        const currentIdx = info.revealKeys.indexOf(wordId);
                                                                        if (currentIdx !== -1) {
                                                                            const stops = info.stopIndices || [];
                                                                            const prevStop = stops.filter((s: number) => s < currentIdx).pop();
                                                                            const start = (prevStop !== undefined) ? prevStop + 1 : 0;
                                                                            const nextStop = stops.find((s: number) => s >= currentIdx);
                                                                            const end = (nextStop !== undefined) ? nextStop : (info.revealKeys.length - 1);
                                                                            const idsToReveal = info.revealKeys.slice(start, end + 1);

                                                                            setRevealedIndices(prev => {
                                                                                const next = new Set(prev);
                                                                                idsToReveal.forEach((revealId: string) => next.add(revealId));
                                                                                return next;
                                                                            });
                                                                            if (navigator.vibrate) navigator.vibrate(50);
                                                                        }
                                                                    }
                                                                    return;
                                                                }
                                                            }

                                                            if (audioEnabledRef.current && word.surah && word.ayah && word.word) {
                                                                playWordAudio(word.surah, word.ayah, word.word);
                                                                if (navigator.vibrate) navigator.vibrate(50);
                                                            }

                                                            // ⭐ منطق المعاني المزدوج: عربي + مترجم
                                                            if (showWordMeanings) {
                                                                // استخراج المعنى العربي من __ma3anyData
                                                                const ma3anyData = (window as any).__ma3anyData || {};
                                                                const ayahKey = `${word.surah}:${word.ayah}`;
                                                                const meaningsObj = ma3anyData[ayahKey] || {};
                                                                const arabicMeaning = !word.isEnd ? meaningsObj[word.word.toString()] : null;

                                                                // الكلمة العربية النظيفة من phrase
                                                                const displayWord = arabicMeaning?.phrase || word.originalText || "";

                                                                // للغات غير العربية: ابحث في بيانات WbW المحفوظة
                                                                const currentWbwData = wbwDataRef.current;
                                                                let foreignMeaning: string | null = null;
                                                                if (language !== 'ar' && !word.isEnd && currentWbwData) {
                                                                    const wbwMeaning = getWbwWordMeaning(
                                                                        currentWbwData,
                                                                        word.surah,
                                                                        word.ayah,
                                                                        word.word
                                                                    );
                                                                    if (wbwMeaning) {
                                                                        foreignMeaning = wbwMeaning;
                                                                    }
                                                                }

                                                                // الترجمة الأجنبية أولاً، ثم المعنى العربي كاحتياطي
                                                                const displayMeaning = foreignMeaning || arabicMeaning?.meaning || word.meaning || null;

                                                                // ⭐ كشف Fallback: إذا لم تتوفر ترجمة أجنبية واستخدمنا العربية/الإنجليزية كبديل
                                                                const isFallback = language !== 'ar' && !foreignMeaning && !hasWbwSupport(language);

                                                                if (!word.isEnd) {
                                                                    setSelectedWordMeaning({
                                                                        review: {key:wordReviewKey(word.surah,word.ayah,word.word),surah:word.surah,ayah:word.ayah,position:word.word,page:pageNumber,word:word.originalText || displayWord,forgotten:false,pronunciation:false,note:''},
                                                                        word: displayWord,
                                                                        meaning: displayMeaning || t.wordReview.meaningUnavailable,
                                                                        x: startX,
                                                                        y: startY,
                                                                        isFallback
                                                                    });
                                                                }
                                                            }
                                                        }, 600);
                                                    }}
                                                    onPointerMove={(e) => {
                                                        if (pointerStartPosRef.current && longPressTimerRef.current) {
                                                            const dx = e.clientX - pointerStartPosRef.current.x;
                                                            const dy = e.clientY - pointerStartPosRef.current.y;
                                                            if (Math.sqrt(dx * dx + dy * dy) > 20) {
                                                                clearTimeout(longPressTimerRef.current);
                                                                longPressTimerRef.current = null;
                                                            }
                                                        }
                                                    }}
                                                    onPointerUp={() => {
                                                        if (longPressTimerRef.current) clearTimeout(longPressTimerRef.current);
                                                        pointerStartPosRef.current = null;
                                                    }}
                                                    onPointerCancel={isReadingView ? () => {
                                                        if (longPressTimerRef.current) clearTimeout(longPressTimerRef.current);
                                                        pointerStartPosRef.current = null;
                                                    } : undefined}
                                                    onPointerLeave={() => {
                                                        if (longPressTimerRef.current) clearTimeout(longPressTimerRef.current);
                                                        pointerStartPosRef.current = null;
                                                    }}
                                                    onClick={(e) => {
                                                        if (readingGestureRef?.current) { e.stopPropagation(); return; }
                                                        if (isLongPressRef.current) {
                                                            isLongPressRef.current = false;
                                                            e.stopPropagation();
                                                            return;
                                                        }

                                                        if (isReadingView && audioModeActive && !word.isEnd && !shouldHide) {
                                                            // Keep the normal page tap bubbling to the shared
                                                            // player/menu toggle while recitation is active.
                                                            onAyahClickForAudio?.(word.surah, word.ayah);
                                                            return;
                                                        }

                                                        if (word.isEnd) {
                                                            const ak = `${word.surah}-${word.ayah}`;
                                                            if (mode === ViewMode.HIDE_RANDOM_AYAHS && randomMasks.has(ak)) {
                                                                const info = ayahWordMap.get(ak);
                                                                if (info && info.revealKeys.length > 0 && !revealedIndices.has(info.revealKeys[0])) {
                                                                    e.stopPropagation();
                                                                    toggleReveal(wordId, word.surah, word.ayah);
                                                                    return;
                                                                }
                                                            }
                                                            handleRateClick(e, word.surah, word.ayah);
                                                        } else if (shouldHide) {
                                                            // عنصر مخفي → اكشفه وعيّنه كآخر عنصر مكشوف، وأوقف انتشار النقرة
                                                            // كي لا تصل إلى المستمع العام الذي يُظهر/يُخفي الأشرطة.
                                                            e.stopPropagation();
                                                            toggleReveal(wordId, word.surah, word.ayah);
                                                        } else if (wouldBeHidden(idx, wIdx) && revealedIndices.has(wordId)) {
                                                            // عنصر مكشوف ينتمي للنظام (سبق إخفاؤه ثم كشفه).
                                                            // التبديل (إعادة الإخفاء) ومنع القوائم يعملان على آخر عنصر مكشوف فقط:
                                                            if (lastRevealedIdsRef.current?.has(wordId) === true) {
                                                                // هذا هو العنصر الأخير المكشوف → أعد إخفائه وأوقف انتشار النقرة.
                                                                e.stopPropagation();
                                                                toggleReveal(wordId, word.surah, word.ayah);
                                                            }
                                                            // وإلا (عنصر مكشوف سابق وليس الأخير): لا تخفِه ولا توقف انتشار النقرة،
                                                            // فتمر النقرة بسلام لإظهار القوائم العامة كأنه نص عادي تماماً.
                                                        }
                                                        // كلمة طبيعية (خارجة عن النظام): لا شيء → النقرة تمر لإظهار/إخفاء القوائم.
                                                    }}
                                                >
                                                    {!webShelfPage && decoration?.bookmarked && (
                                                        <div className="absolute left-1/2 -translate-x-1/2 text-amber-500 animate-in zoom-in duration-200 z-10 drop-shadow-sm select-none pointer-events-none" style={{ bottom: '100%', marginBottom: deviceType === 'desktop' ? '-6px' : '-5px' }}>
                                                            <Bookmark size={14} fill="currentColor" />
                                                        </div>
                                                    )}

                                                    {word.isEnd ? (
                                                        <span className="ayah-number-wrapper" style={{ position: 'relative', display: 'inline-flex', alignItems: 'center' }}>
                                                            <AyahSeparator
                                                                id={isActive && word.surah === 1 && word.ayah === 1 ? 'tour-ayah-number' : undefined}
                                                                surahNumber={word.surah}
                                                                ayahNumber={word.ayah}
                                                                accentColor={accentColor}
                                                                deviceType={deviceType}
                                                                orientation={orientation}
                                                                bookmarked={webShelfPage && decoration?.bookmarked}
                                                                rating={decoration?.rating ?? null}
                                                                language={language}
                                                                mutashabihatType={decoration?.mutashabihatType ?? 'none'}
                                                            />
                                                        </span>
                                                    ) : (
                                                        <span style={showWebTajweed && shouldHide ? { visibility: 'hidden' } : undefined} dangerouslySetInnerHTML={{
                                                            __html: (() => {
                                                                const text = word.text || '';
                                                                if (shouldHide) return text;

                                                                if (colorStopSigns) {
                                                                    const key = `${word.surah}-${word.ayah}`;
                                                                    const stops = STOP_SIGNS[key] || [];
                                                                    const isStopWord = stops.includes(word.word - 1);

                                                                    if (isStopWord && text.length > 0) {
                                                                        if (text.length === 1) return `<span style="color: ${accentColor}">${text}</span>`;
                                                                        const isQuarterStart = JUZ_SECTIONS.some(s => s.surahNum === word.surah && s.ayahNum === word.ayah && Number(word.word) === 1);
                                                                        if (isQuarterStart && Number(word.word) === 1) return `<span style="color: ${accentColor}">${text[0]}</span>${text.slice(1)}`;
                                                                        const base = text.slice(0, -1), sign = text.slice(-1);
                                                                        return `${base}<span style="color: ${accentColor}">${sign}</span>`;
                                                                    }
                                                                }
                                                                return text;
                                                            })()
                                                        }} />
                                                    )}
                                                </span>
                                                {isReadingView && webCommentary && renderWebTafsir(word)}
                                                {!isReadingView && !isSpecialPage && !line.isCentered && wIdx < line.words.length - 1 && (() => {
                                                    // In unified shadow modes: skip spacer between hidden words of same ayah
                                                    if (mode === ViewMode.HIDE_ALL_AYAHS || mode === ViewMode.HIDE_RANDOM_AYAHS || (mode === ViewMode.TOGGLE_FIRST_WORD && toggleState === 1) || (mode === ViewMode.TOGGLE_LAST_WORD && toggleState === 1)) {
                                                        const nextWord = line.words[wIdx + 1];
                                                        const nextShouldHide = nextWord && isHidden(idx, wIdx + 1) && !nextWord.isEnd;
                                                        if (shouldHide && nextShouldHide && word.surah === nextWord.surah && word.ayah === nextWord.ayah) {
                                                            return null;
                                                        }
                                                    }
                                                    return <span className="flex-grow" style={{ minWidth: deviceType === 'mobile' ? '1px' : '4px' }} />;
                                                })()}
                                            </React.Fragment>
                                        );
                                    })}
                                    {line.words.length === 0 && <div className="h-full" />}
                                </>
                            );
                        })()}
                    </div>
                    {!isReadingView && webCommentary && line.words.map(renderWebTafsir)}
                    </React.Fragment>
                ))}

                {selectedWordMeaning && (
                    <WordMeaningTooltip
                        language={language}
                        review={wordReviews[selectedWordMeaning.review.key] || selectedWordMeaning.review}
                        word={selectedWordMeaning.word}
                        meaning={selectedWordMeaning.meaning}
                        position={{ x: selectedWordMeaning.x, y: selectedWordMeaning.y }}
                        onClose={() => setSelectedWordMeaning(null)}
                        isFallback={selectedWordMeaning.isFallback}
                        fallbackMessage={t.wbwFallbackMessage || undefined}
                        hideTooltipHint={t.hideTooltipHint || undefined}
                    />
                )}
            </div>
        </div>
    );

    return renderContent();
};

// Memoized: skip re-rendering this heavy page when its props are referentially
// unchanged (e.g. App re-renders for timers/audio/counter unrelated to this
// slide). Reference comparison only — no risk of stale handler closures.
export default React.memo(QPCV2PageRenderer);
