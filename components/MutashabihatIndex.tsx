import dialogLabels from '../i18n/webDialogLabels.json';
import AyahPronunciation from './AyahTransliteration';
import ModalTitleIcon from './ModalTitleIcon';
import AyahGuideTafsir from './AyahGuideTafsir';
import React, { useState, useEffect, useMemo, useRef } from 'react';
import { X, Search, ChevronRight, ChevronLeft, Filter, BookOpen, AlertCircle, Bookmark, Loader2 } from 'lucide-react';
import clsx from 'clsx';
import { AyahReference, Mutashabiha, Surah } from '../types';
import { SURAHS } from '../constants/surahData';
import { MUTASHABIHAT_DATA_FULL, AYAH_RULE_MAP } from '../constants/mutashabihatData';

import { getAyahText, getAyahTexts } from '../utils/ayahTextHelper';
import type { GuideTafsir } from '../services/guideTafsir';
import { useGuideTafsir } from '../hooks/useGuideTafsir';

import { getMatchingWords } from '../utils/similarityCalculator';
import { quranNormalize, quranStripConjunction, quranIsSymbol, findSharedPhrases, getRealWordCount } from '../utils/quranUtils';

import { formatNumber } from '../utils/quranUtils';
import { translations, type Language, type Translations } from '../i18n/translations';
import { guideTafsirUnavailable } from '../i18n/guideTafsirText';
import { useWebShelfDialogPolicy } from './WebShelfDialogs';
import { handleWebQuizKeys } from './webQuizKeyboard';
import './mutashabihatGuide.css';

function MutashabihatIcon({
    showGreenLine = false,
    showRedLine = false,
    size = "w-10 h-10",
    number = "1",
    language = "ar"
}: {
    showGreenLine?: boolean,
    showRedLine?: boolean,
    size?: string,
    number?: string,
    language?: string
}) {
    const markerColor = 'var(--dialog-accent)';
    const insideColor = 'color-mix(in srgb, #22c55e 60%, var(--dialog-ink))';
    const outsideColor = 'color-mix(in srgb, #ef4444 60%, var(--dialog-ink))';

    return (
        <div className={clsx("shrink-0", size)}>
            <svg viewBox="0 0 100 110" className="w-full h-full overflow-visible" aria-hidden="true">
                <g fill="none" stroke={markerColor} strokeWidth="4">
                    <path d="M50,12 C65,12 85,22 88,48 C91,74 72,88 50,88 C28,88 10,72 12,48 C14,24 35,12 50,12 Z" />
                </g>
                <text x="50" y="55" fill={markerColor} fontSize="40" fontWeight="bold" textAnchor="middle" dominantBaseline="central">
                    {formatNumber(number, language)}
                </text>

                {/* Underline Logic: Full width if single color, half each if dual */}
                {showGreenLine && !showRedLine && (
                    <line x1="20" y1="102" x2="80" y2="102" stroke={insideColor} strokeWidth="12" strokeLinecap="round" />
                )}
                {showRedLine && !showGreenLine && (
                    <line x1="20" y1="102" x2="80" y2="102" stroke={outsideColor} strokeWidth="12" strokeLinecap="round" />
                )}
                {showGreenLine && showRedLine && (
                    <>
                        <line x1="20" y1="102" x2="50" y2="102" stroke={insideColor} strokeWidth="12" strokeLinecap="round" />
                        <line x1="50" y1="102" x2="80" y2="102" stroke={outsideColor} strokeWidth="12" strokeLinecap="round" />
                    </>
                )}
            </svg>
        </div>
    );
}

/**
 * مكون لعرض النص مع تلوين الكلمات المتطابقة بناءً على القواعد
 */
const HighlightingText = React.memo(({ text, absoluteAyahNumber, rules: manualRules, onlyRule, referenceText, isInsideSurah, t }: {
    text: string,
    absoluteAyahNumber?: number,
    rules?: any[],
    onlyRule?: string,
    referenceText?: string | string[],
    isInsideSurah?: boolean,
    t: any
}) => {
    if (!text) return <span>{text}</span>;

    // Get all rules for this ayah from the global map PLUS any manual rules passed
    const autoRules = absoluteAyahNumber ? (AYAH_RULE_MAP.get(absoluteAyahNumber) || []) : [];
    let allRules = [...autoRules, ...(manualRules || [])];

    // Filter by specific rule if requested - support multi-part rules like "(A / B / C)"
    if (onlyRule) {
        const cleanOnly = onlyRule.replace(/[\(\)]/g, '');
        // Split by /, -, ..., or unicode ellipsis …
        const parts = cleanOnly.split(/\s*[\/\-]\s*|\s*\.\.\.\s*|\s*…\s*/).filter(p => p.length > 0);

        const originalRules = [...allRules];
        
        // Strategy: For each part of the rule, find if there's a shared phrase in the current text
        parts.forEach(p => {
            const pNorm = quranNormalize(p);
            // 1. Precise match in existing rules
            const exists = originalRules.some(r => quranNormalize(r.rule).includes(pNorm) || pNorm.includes(quranNormalize(r.rule)));
            
            if (!exists) {
                // 2. Dynamic discovery: Find what sequence in 'text' best matches this rule part 'p'
                const shared = findSharedPhrases(text, p);
                shared.forEach(sh => {
                    // Only add if it's a significant match (2+ real words)
                    if (getRealWordCount(sh.phrase) >= 2) {
                        allRules.push({
                            rule: sh.phrase,
                            type: 'MIDDLE',
                            isDynamic: true
                        });
                    }
                });
                
                // 3. Fallback: Literal match (original behavior)
                if (shared.length === 0 && pNorm.length >= 2) {
                    allRules.push({
                        rule: pNorm,
                        type: 'MIDDLE',
                        isDynamic: true
                    });
                }
            }
        });
        
        // Keep original matching rules too
        allRules = allRules.filter(r => {
            const normR = quranNormalize(r.rule);
            return parts.some(p => {
                const pn = quranNormalize(p);
                return normR.includes(pn) || pn.includes(normR);
            }) || r.isDynamic;
        });
    }

    const normalizedText = quranNormalize(text).toLowerCase();

    // 1. Filter manual rules: Only keep those relevant to the current comparison (if referenceText provided)
    let filteredRules = [...allRules];
    if (referenceText) {
        const refs = Array.isArray(referenceText) ? referenceText : [referenceText];
        const normalizedRefs = refs.map(r => quranNormalize(r).toLowerCase());

        filteredRules = filteredRules.filter(r => {
            if (r.isDynamic) return true; // Already derived from comparison
            const ruleNorm = quranNormalize(r.rule).toLowerCase();
            // A rule is relevant if it exists in BOTH the text and at least one reference text
            return normalizedText.includes(ruleNorm) && normalizedRefs.some(ref => ref.includes(ruleNorm));
        });
    }

    // 2. Dynamic Matching - DISABLED FOR PERFORMANCE if list is large or refs is array
    // Only use for explicit single comparison if not too heavy
    if (referenceText && !Array.isArray(referenceText) && text.length < 200) {
        const ref = referenceText;
        if (ref !== text) {
            const shared = findSharedPhrases(text, ref);
            shared.forEach(p => {
                const phraseNorm = quranNormalize(p.phrase);
                if (getRealWordCount(p.phrase) >= 2 && !filteredRules.some(r => quranNormalize(r.rule).includes(phraseNorm))) {
                    filteredRules.push({
                        rule: p.phrase,
                        type: 'MIDDLE',
                        isDynamic: true
                    });
                }
            });
        }
    }

    if (filteredRules.length === 0) return <span className={clsx("w-full", t.dir === 'ltr' ? "text-left" : "text-right")} dir="rtl">{text}</span>;

    // --- RULE SPLITTING ---
    const effectivelySplitRules: any[] = [];
    filteredRules.forEach(r => {
        if (!r.rule) return;
        const cleanRule = r.rule.replace(/[\(\)]/g, '');
        const parts = cleanRule.split(/\s*[\/\-]\s*|\s*\.\.\.\s*|\s*…\s*/);
        parts.forEach(p => {
            if (p.trim().length > 0) {
                effectivelySplitRules.push({ ...r, rule: p.trim() });
            }
        });
    });

    const rawWords = text.split(/\s+/).filter(w => w.length > 0);
    const wordInfos = rawWords.map(() => ({ color: '', type: '', isBold: false, prefixLen: 0 }));

    // Sort rules: Longest first
    const sortedRules = [...effectivelySplitRules].sort((a, b) => {
        const lenA = a.rule?.length || 0;
        const lenB = b.rule?.length || 0;
        return lenB - lenA;
    });

    sortedRules.forEach(rule => {
        if (!rule.rule) return;
        const ruleNormalized = quranNormalize(rule.rule);
        const ruleWords = ruleNormalized.trim().split(/\s+/);

        const isSingleWord = ruleWords.length === 1;

        const colors = {
            'START': isInsideSurah ? '#10b981' : '#ef4444',
            'END': isInsideSurah ? '#10b981' : '#ef4444',
            'MIDDLE': isInsideSurah ? '#10b981' : '#ef4444',
            'OTHER': isInsideSurah ? '#10b981' : '#ef4444'
        };

        const realWordIndices = rawWords.map((w, idx) => ({ norm: quranNormalize(w), idx })).filter(item => item.norm.length > 0);

        for (let i = 0; i <= realWordIndices.length - ruleWords.length; i++) {
            let match = true;
            let currentPrefixes = new Array(ruleWords.length).fill(0);
            let matchedRawIndices: number[] = [];

            for (let j = 0; j < ruleWords.length; j++) {
                const targetRealWord = realWordIndices[i + j];
                const res = quranStripConjunction(targetRealWord.norm, ruleWords[j]);
                const resRev = quranStripConjunction(ruleWords[j], targetRealWord.norm);

                if (res.match) {
                    currentPrefixes[j] = res.prefixLen;
                    matchedRawIndices.push(targetRealWord.idx);
                } else if (resRev.match) {
                    currentPrefixes[j] = 0;
                    matchedRawIndices.push(targetRealWord.idx);
                } else if (targetRealWord.norm === ruleWords[j]) {
                    currentPrefixes[j] = 0;
                    matchedRawIndices.push(targetRealWord.idx);
                } else {
                    match = false;
                    break;
                }
            }

            if (match) {
                const startRawIdx = matchedRawIndices[0];
                const endRawIdx = matchedRawIndices[matchedRawIndices.length - 1];

                let isStart = true;
                for (let k = 0; k < startRawIdx; k++) {
                    if (!quranIsSymbol(rawWords[k])) {
                        isStart = false;
                        break;
                    }
                }

                let isEnd = true;
                for (let k = endRawIdx + 1; k < rawWords.length; k++) {
                    if (!quranIsSymbol(rawWords[k])) {
                        isEnd = false;
                        break;
                    }
                }

                let effectiveType = rule.type;
                if (isStart) effectiveType = 'START';
                else if (isEnd) effectiveType = 'END';
                else effectiveType = 'MIDDLE';

                if (isSingleWord) {
                    if (!isInsideSurah || (!isStart && !isEnd)) {
                        continue;
                    }
                }

                const effectiveColor = (colors as any)[effectiveType] || colors.OTHER;

                for (let j = 0; j < matchedRawIndices.length; j++) {
                    const rawIdx = matchedRawIndices[j];
                    if (!wordInfos[rawIdx].color) {
                        wordInfos[rawIdx].color = effectiveColor;
                        wordInfos[rawIdx].type = effectiveType;
                        wordInfos[rawIdx].isBold = true;
                        wordInfos[rawIdx].prefixLen = currentPrefixes[j];
                    }
                }
            }
        }
    });

    return (
        <div className={clsx("flex flex-wrap gap-x-1 gap-y-1 w-full", t.dir === 'ltr' ? "justify-start text-left" : "justify-start text-right")} dir="rtl">
            {rawWords.map((word, i) => {
                const info = wordInfos[i];
                if (!info.color) {
                    return <span key={i} className="rounded px-0.5">{word}</span>;
                }
                const matchStyle = {
                    color: `color-mix(in srgb, ${info.color} 42%, var(--dialog-ink))`,
                    backgroundColor: `color-mix(in srgb, ${info.color} 12%, transparent)`,
                };

                if (info.prefixLen > 0) {
                    const splitIdx = info.prefixLen;
                    let extra = 0;
                    if (word.length > splitIdx && /[\u064B-\u0652]/.test(word[splitIdx])) extra = 1;

                    const pPart = word.substring(0, splitIdx + extra);
                    const mPart = word.substring(splitIdx + extra);

                    return (
                        <span key={i} className="flex">
                            <span>{pPart}</span>
                            <span
                                className="rounded px-0.5 font-bold"
                                style={matchStyle}
                            >
                                {mPart}
                            </span>
                        </span>
                    );
                }

                return (
                    <span
                        key={i}
                        className="rounded px-0.5 font-bold"
                        style={matchStyle}
                    >
                        {word}
                    </span>
                );
            })}
        </div>
    );
});

interface MutashabihatIndexProps {
    isOpen: boolean;
    onClose: () => void;
    mutashabihatData: Mutashabiha[];
    isDarkMode?: boolean;
    onNavigateToAyah?: (surahNumber: number, ayahNumber: number) => void;
    initialSurahId?: number;
    initialAyahId?: number;
    t: Translations;
    language: Language;
}

export default function MutashabihatIndex({
    isOpen, onClose, mutashabihatData, isDarkMode, onNavigateToAyah, initialSurahId, initialAyahId, t, language
}: MutashabihatIndexProps) {
    const { docked } = useWebShelfDialogPolicy();
    const dialog = useRef<HTMLDivElement>(null);
    const scroll = useRef<HTMLDivElement>(null);
    const lastFocusedAyah = useRef<string | undefined>(undefined);
    const [selectedSurahId, setSelectedSurahId] = useState<number>(1);
    useEffect(() => {
        if (isOpen) dialog.current?.querySelector<HTMLElement>('h1')?.focus({ preventScroll: true });
    }, [isOpen]);

    const surahNameMap = useMemo(() => {
        const map: Record<number, string> = {};
        SURAHS.forEach(s => { map[s.number] = t.surahNames[s.number - 1]; });
        return map;
    }, []);

    useEffect(() => {
        if (isOpen && initialSurahId) {
            setSelectedSurahId(initialSurahId);
        }
    }, [isOpen, initialSurahId]);

    const [searchQuery, setSearchQuery] = useState("");
    const [activeTab, setActiveTab] = useState<'inside' | 'outside'>('inside');
    const [enrichedMutashabihat, setEnrichedMutashabihat] = useState<Mutashabiha[]>([]);
    const [visibleCount, setVisibleCount] = useState(15);
    const [isLoading, setIsLoading] = useState(false);
    const edition = useGuideTafsir(language, isOpen && language !== 'ar');
    const activeTafsir = edition === 'unavailable' ? null : edition;
    const unavailableTafsirMessage = edition === 'unavailable' ? guideTafsirUnavailable[language] : undefined;

    const currentSurahMutashabihat = useMemo(() => {
        return mutashabihatData.filter(m => m.sourceAyah.surahNumber === selectedSurahId);
    }, [mutashabihatData, selectedSurahId]);

    // Reset visible count when Surah changes to keep rendering light
    useEffect(() => {
        setVisibleCount(15);
    }, [selectedSurahId]);

    useEffect(() => {
        let isMounted = true;
        const loadTexts = async () => {
            if (!isOpen) return;

            if (currentSurahMutashabihat.length === 0) {
                setEnrichedMutashabihat([]);
                setIsLoading(false);
                return;
            }
            setIsLoading(true);

            try {
                const refsSet = new Set<string>();
                const uniqueRefs: Array<{ surahNumber: number; ayahNumber: number }> = [];

                currentSurahMutashabihat.forEach(mut => {
                    const sKey = `${mut.sourceAyah.surahNumber}-${mut.sourceAyah.ayahNumber}`;
                    if (!refsSet.has(sKey)) {
                        refsSet.add(sKey);
                        uniqueRefs.push({ surahNumber: mut.sourceAyah.surahNumber, ayahNumber: mut.sourceAyah.ayahNumber });
                    }
                    mut.similarAyahs.forEach(sim => {
                        const simKey = `${sim.surahNumber}-${sim.ayahNumber}`;
                        if (!refsSet.has(simKey)) {
                            refsSet.add(simKey);
                            uniqueRefs.push({ surahNumber: sim.surahNumber, ayahNumber: sim.ayahNumber });
                        }
                    });
                });

                const textsMap = await getAyahTexts(uniqueRefs);

                if (!isMounted) return;

                const enriched = currentSurahMutashabihat.map(mut => {
                    const sourceKey = `${mut.sourceAyah.surahNumber}-${mut.sourceAyah.ayahNumber}`;
                    const rawText = mut.sourceAyah.text || textsMap.get(sourceKey) || '';
                    return {
                        ...mut,
                        sourceAyah: {
                            ...mut.sourceAyah,
                            text: rawText,
                            normalizedText: quranNormalize(rawText).toLowerCase()
                        },
                        similarAyahs: mut.similarAyahs.map(sim => {
                            const simRawText = sim.text || textsMap.get(`${sim.surahNumber}-${sim.ayahNumber}`) || '';
                            return {
                                ...sim,
                                text: simRawText,
                                normalizedText: quranNormalize(simRawText).toLowerCase(),
                                normalizedRule: quranNormalize(sim.rule || "").toLowerCase()
                            };
                        })
                    };
                });

                setEnrichedMutashabihat(enriched);
            } catch (error) {
                console.error("Failed to load mutashabihat texts:", error);
            } finally {
                if (isMounted) setIsLoading(false);
            }
        };

        loadTexts();
        return () => { isMounted = false; };
    }, [currentSurahMutashabihat, isOpen]);

    useEffect(() => {
        if (isOpen && !isLoading && initialAyahId && selectedSurahId) {
            const elementId = `mut-ayah-${selectedSurahId}-${initialAyahId}`;
            if (lastFocusedAyah.current === elementId) return;
            const timer = setTimeout(() => {
                const scroller = scroll.current;
                const matches = Array.from(scroller?.querySelectorAll<HTMLElement>(`[id="${elementId}"]`) ?? []);
                const element = matches.find(match => match.getClientRects().length);
                if (!element && matches.length) {
                    const section = matches[0].closest<HTMLElement>('[data-guide-section]')?.dataset.guideSection;
                    if (section === 'inside' || section === 'outside') setActiveTab(section);
                }
                if (element && scroller) {
                    lastFocusedAyah.current = elementId;
                    const rect = element.getBoundingClientRect();
                    scroller.scrollTo({ top: scroller.scrollTop + rect.top - scroller.getBoundingClientRect().top
                        - (scroller.clientHeight - rect.height) / 2, behavior: 'smooth' });
                    element.classList.add('ring-4', 'ring-amber-400', 'ring-opacity-50', 'transition-all', 'duration-1000');
                    setTimeout(() => {
                        element.classList.remove('ring-4', 'ring-amber-400', 'ring-opacity-50');
                    }, 2000);
                }
            }, 500);
            return () => clearTimeout(timer);
        }
    }, [isOpen, isLoading, initialAyahId, selectedSurahId, activeTab]);

    const [targetSurahFilter, setTargetSurahFilter] = useState<number | null>(null);

    useEffect(() => {
        setTargetSurahFilter(null);
    }, [selectedSurahId]);

    const { inside, outside, availableTargetSurahs } = useMemo(() => {
        const insideGroup: { mut: Mutashabiha, targets: any[] }[] = [];
        const outsideBySource = new Map<number, { mut: Mutashabiha, targets: Mutashabiha['similarAyahs'] }>();
        const outsidePairs = new Set<string>();
        const targetSurahsSet = new Set<number>();

        const query = searchQuery.trim();
        const normalizedQuery = quranNormalize(query).toLowerCase();

        enrichedMutashabihat.forEach(mut => {
            if (mut.sourceAyah.surahNumber !== selectedSurahId) return;
            const sourceAyahNumber = mut.sourceAyah.ayahNumber;
            const normalizedSourceText = (mut.sourceAyah as any).normalizedText;
            const sourceMatch = normalizedSourceText.includes(normalizedQuery);
            const sourceAyahNumMatch = sourceAyahNumber.toString() === query;

            const insideTargets = mut.similarAyahs.filter(s => {
                if (s.surahNumber !== selectedSurahId || s.ayahNumber === sourceAyahNumber) return false;
                const normalizedTargetText = (s as any).normalizedText;
                const normalizedRule = (s as any).normalizedRule;
                const targetMatch = normalizedTargetText.includes(normalizedQuery) ||
                    normalizedRule.includes(normalizedQuery) ||
                    s.ayahNumber.toString() === query;
                return normalizedQuery === "" || targetMatch || sourceMatch || sourceAyahNumMatch;
            });

            const outsideTargets = mut.similarAyahs.filter(s => {
                if (s.surahNumber === selectedSurahId) return false;
                targetSurahsSet.add(s.surahNumber);
                if (targetSurahFilter && s.surahNumber !== targetSurahFilter) return false;

                const surahNameMatch = surahNameMap[s.surahNumber]?.includes(query);
                const normalizedTargetText = (s as any).normalizedText;
                const normalizedRule = (s as any).normalizedRule;
                const targetMatch = normalizedTargetText.includes(normalizedQuery) ||
                    normalizedRule.includes(normalizedQuery) ||
                    s.ayahNumber.toString() === query ||
                    surahNameMatch;
                if (!(normalizedQuery === "" || targetMatch || sourceMatch || sourceAyahNumMatch)) return false;

                const pair = `${sourceAyahNumber}:${s.surahNumber}:${s.ayahNumber}`;
                if (outsidePairs.has(pair)) return false;
                outsidePairs.add(pair);
                return true;
            });

            if (insideTargets.length > 0) {
                insideGroup.push({ mut, targets: insideTargets });
            }
            if (outsideTargets.length > 0) {
                const existing = outsideBySource.get(sourceAyahNumber);
                if (existing) {
                    existing.targets.push(...outsideTargets);
                } else {
                    outsideBySource.set(sourceAyahNumber, { mut, targets: outsideTargets });
                }
            }
        });

        insideGroup.sort((a, b) => a.mut.sourceAyah.ayahNumber - b.mut.sourceAyah.ayahNumber);
        const outside = [...outsideBySource.values()].sort((a, b) => a.mut.sourceAyah.ayahNumber - b.mut.sourceAyah.ayahNumber);

        return {
            inside: insideGroup,
            outside,
            availableTargetSurahs: Array.from(targetSurahsSet).sort((a, b) => a - b)
        };
    }, [enrichedMutashabihat, selectedSurahId, searchQuery, targetSurahFilter]);

    const groupedInside = useMemo(() => {
        const groups: Record<string, {
            rule: string,
            ruleType: string,
            ruleColor: string,
            ayahs: Map<number, any>
        }> = {};

        inside.forEach(item => {
            const { mut, targets } = item;
            targets.forEach(t => {
                const ruleKey = t.rule || 'OTHER';
                if (!groups[ruleKey]) {
                    const ruleNormalized = quranNormalize(ruleKey);
                    const ruleWords = ruleNormalized.trim().split(/\s+/);
                    const targetRawWords = (t.text || "").trim().split(/\s+/).filter(w => w.length > 0);

                    let detectedType = t.ruleType || 'OTHER';

                    if (targetRawWords.length > 0 && ruleWords.length > 0) {
                        for (let i = 0; i <= targetRawWords.length - ruleWords.length; i++) {
                            let match = true;
                            for (let j = 0; j < ruleWords.length; j++) {
                                const normTarget = quranNormalize(targetRawWords[i + j]);
                                const res = quranStripConjunction(normTarget, ruleWords[j]);
                                if (!res.match) { match = false; break; }
                            }
                            if (match) {
                                let isStart = true;
                                for (let k = 0; k < i; k++) { if (!quranIsSymbol(targetRawWords[k])) { isStart = false; break; } }
                                let isEnd = true;
                                for (let k = i + ruleWords.length; k < targetRawWords.length; k++) { if (!quranIsSymbol(targetRawWords[k])) { isEnd = false; break; } }

                                if (isStart) detectedType = 'START';
                                else if (isEnd) detectedType = 'END';
                                else detectedType = 'MIDDLE';

                                if (groups[ruleKey] && groups[ruleKey].ruleType === 'MIDDLE') {
                                    detectedType = 'MIDDLE';
                                }
                                break;
                            }
                        }
                    }

                    if (getRealWordCount(ruleKey) < 1) return;

                    const colors = {
                        'START': '#10b981',
                        'END': '#10b981',
                        'MIDDLE': '#10b981',
                        'OTHER': '#10b981'
                    };

                    groups[ruleKey] = {
                        rule: t.rule || '',
                        ruleType: detectedType,
                        ruleColor: (colors as any)[detectedType] || colors.OTHER,
                        ayahs: new Map()
                    };
                }

                if (mut.sourceAyah.absoluteAyahNumber) {
                    groups[ruleKey].ayahs.set(mut.sourceAyah.absoluteAyahNumber, {
                        ...mut.sourceAyah,
                        isSource: true
                    });
                }
                if (t.absoluteAyahNumber) {
                    groups[ruleKey].ayahs.set(t.absoluteAyahNumber, { ...t });
                }
            });
        });

        return Object.values(groups).filter(g => g.ayahs.size > 0).map(g => {
            return {
                ...g,
                ayahs: Array.from(g.ayahs.values()).sort((a, b) => a.ayahNumber - b.ayahNumber)
            };
        }).sort((a, b) => {
            const minA = Math.min(...a.ayahs.map((ay: any) => ay.ayahNumber));
            const minB = Math.min(...b.ayahs.map((ay: any) => ay.ayahNumber));
            if (minA !== minB) return minA - minB;
            return (a.rule || "").localeCompare(b.rule || "", 'ar');
        });
    }, [inside]);

    if (!isOpen) return null;

    const currentSurahName = surahNameMap[selectedSurahId];
    const currentSurah = SURAHS.find(s => s.number === selectedSurahId);
    const insideCount = groupedInside.length;
    const outsideCount = outside.length;
    const totalCount = (insideCount + outsideCount).toString();

    return (
        <div className="app-modal dialog-harmonized library-backdrop fixed inset-0 z-[110]">
        <div ref={dialog} data-mutashabihat-guide role="dialog" aria-modal={!docked} aria-labelledby="mutashabihat-guide-title"
            onKeyDown={event => handleWebQuizKeys(event, onClose)}
            className="mutashabihat-guide app-modal-panel modal-size-large modal-fit-content bg-[var(--bg-card)] flex flex-col animate-in fade-in duration-300" dir={t.dir}>
            {/* Header */}
            <div className="bg-[var(--bg-card)] border-b border-[var(--border-primary)] shadow-sm shrink-0">
                <div className="modal-standard-header" dir={t.dir}>
                    <ModalTitleIcon icon={BookOpen} />
                    <h1 id="mutashabihat-guide-title" tabIndex={-1}
                        className="min-w-0 flex-1 text-xl font-bold text-[var(--text-primary)]">{t.mutashabihatIndex}</h1>
                    <button type="button" onClick={onClose} aria-label={t.close} className="modal-standard-close"><X size={24}/></button>
                </div>

                <div className="mutashabihat-guide-toolbar">
                    <div className="mutashabihat-guide-surah relative min-w-0">
                        <select
                            value={selectedSurahId}
                            onChange={(e) => setSelectedSurahId(Number(e.target.value))}
                            aria-label={t.surah}
                            className="dialog-surface-subtle w-full min-h-11 py-2.5 ps-3 pe-9 border border-[var(--border-primary)] rounded-lg appearance-none text-start font-medium text-[var(--text-primary)]"
                        >
                            {SURAHS.map(surah => (
                                <option key={surah.number} value={surah.number}>
                                    {surah.number}. {t.surahNames[surah.number - 1]} ({surah.ayahCount} {t.ayahs})
                                </option>
                            ))}
                        </select>
                        {t.dir === 'rtl' ? (
                            <ChevronLeft className="dialog-muted absolute left-3 top-3 pointer-events-none" size={16} aria-hidden="true" />
                        ) : (
                            <ChevronRight className="dialog-muted absolute right-3 top-3 pointer-events-none" size={16} aria-hidden="true" />
                        )}
                    </div>

                    <div className="mutashabihat-guide-filter">
                        <div className="relative min-w-0">
                            <Search className={clsx("dialog-muted absolute top-1/2 -translate-y-1/2 pointer-events-none", t.dir === 'rtl' ? "right-3" : "left-3")} size={18} aria-hidden="true" />
                            <input
                                type="text"
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                placeholder={t.search}
                                aria-label={t.searchMutashabihatPlaceholder}
                                className={clsx(
                                    "dialog-surface-subtle w-full min-h-11 p-2.5 border border-[var(--border-primary)] rounded-lg text-[var(--text-primary)]",
                                    t.dir === 'rtl' ? "pr-10 pl-10 text-right" : "pl-10 pr-10 text-left"
                                )}
                                dir={t.dir}
                            />
                            {searchQuery && (
                                <button type="button" onClick={() => setSearchQuery("")} aria-label={t.cancel} className={clsx("dialog-muted absolute top-1/2 -translate-y-1/2", t.dir === 'rtl' ? "left-3" : "right-3")}>
                                    <X size={18} />
                                </button>
                            )}
                        </div>
                        <div className="dialog-muted shrink-0 text-sm">
                            <span className="flex items-center gap-1">
                                {dialogLabels[language].mutashabihatGroupCount?.replace('{count}', totalCount) || `${t.all} (${totalCount})`}
                            </span>
                        </div>
                    </div>
                </div>

                <div className="mutashabihat-guide-tabs dialog-surface-subtle gap-2 p-2 border-t border-[var(--border-primary)]">
                    <button
                        type="button"
                        onClick={() => { setActiveTab('inside'); scroll.current?.scrollTo({ top: 0 }); }}
                        aria-pressed={activeTab === 'inside'}
                        className="dialog-selection flex-1 min-w-0 p-2.5 text-sm font-medium text-center"
                    >
                        {dialogLabels[language].insideSurahCounted?.replace('{count}', insideCount.toString()) || `${t.insideSurah} (${insideCount})`}
                    </button>
                    <button
                        type="button"
                        onClick={() => { setActiveTab('outside'); scroll.current?.scrollTo({ top: 0 }); }}
                        aria-pressed={activeTab === 'outside'}
                        className="dialog-selection flex-1 min-w-0 p-2.5 text-sm font-medium text-center"
                    >
                        {dialogLabels[language].outsideSurahCounted?.replace('{count}', outsideCount.toString()) || `${t.outsideSurah} (${outsideCount})`}
                    </button>
                </div>
                {unavailableTafsirMessage && (
                    <p className="dialog-muted px-4 py-2 text-sm" dir={t.dir === 'rtl' ? 'rtl' : 'ltr'}>
                        {unavailableTafsirMessage}
                    </p>
                )}
            </div>

            <div className="relative flex min-h-0 flex-auto flex-col overflow-hidden">
                {isLoading && (
                    <div className="absolute inset-0 flex items-center justify-center bg-[color-mix(in_srgb,var(--bg-card)_70%,transparent)] backdrop-blur-sm z-10">
                        <div className="flex flex-col items-center gap-3">
                            <div className="w-10 h-10 border-4 border-[var(--accent-color)] border-t-transparent rounded-full animate-spin" aria-hidden="true" />
                            <span className="dialog-muted text-sm font-medium">{t.loadingTexts}</span>
                        </div>
                    </div>
                )}

                <div ref={scroll} data-guide-scroll className="mutashabihat-guide-scroll min-h-0 flex-auto overflow-y-auto">
                    <div className="mutashabihat-guide-results max-w-7xl mx-auto">
                        <div className="min-w-0 space-y-4" data-guide-section="inside" data-active={activeTab === 'inside'}>
                            <div className="flex items-center gap-2 mb-4 pb-2 border-b border-[var(--border-primary)]">
                                <MutashabihatIcon showGreenLine size="w-7 h-7" language={language} />
                                <h3 className="font-bold text-lg text-[var(--text-primary)]">
                                    {t.insideSurahTitle.replace('{surah}', t.surahNames[selectedSurahId - 1])}
                                    <span className="dialog-muted dialog-surface-subtle ms-2 text-sm font-normal px-2 py-0.5 rounded-full">
                                        {insideCount}
                                    </span>
                                </h3>
                            </div>

                            {groupedInside.length === 0 ? (
                                <div className="dialog-muted text-center py-10 italic">{t.noInternalMutashabihat}</div>
                            ) : (
                                <>
                                    {groupedInside.slice(0, visibleCount).map((group, idx) => (
                                        <InternalGroupSection key={`${group.rule}_${idx}`} group={group} onNavigateToAyah={onNavigateToAyah} tafsir={activeTafsir} language={language} t={t} />
                                    ))}
                                    {groupedInside.length > visibleCount && (
                                        <button
                                            type="button"
                                            onClick={() => setVisibleCount(prev => prev + 15)}
                                            className="dialog-action w-full py-3 font-bold"
                                        >
                                            {t.showMoreInternal.replace('{count}', Math.min(15, groupedInside.length - visibleCount).toString())}
                                        </button>
                                    )}
                                </>
                            )}
                        </div>

                        <div className="min-w-0 space-y-4" data-guide-section="outside" data-active={activeTab === 'outside'}>
                            <div className="flex flex-col gap-2 mb-4 pb-2 border-b border-[var(--border-primary)]">
                                <div className="flex items-center gap-2">
                                    <MutashabihatIcon showRedLine size="w-7 h-7" language={language} />
                                    <h3 className="font-bold text-lg text-[var(--text-primary)]">
                                        {t.outsideSurahTitle}
                                        <span className="dialog-muted dialog-surface-subtle ms-2 text-sm font-normal px-2 py-0.5 rounded-full">
                                            {outsideCount}
                                        </span>
                                    </h3>
                                </div>
                                <div className="flex items-center gap-2">
                                    <select
                                        value={targetSurahFilter || ""}
                                        onChange={(e) => setTargetSurahFilter(e.target.value ? Number(e.target.value) : null)}
                                        className="dialog-surface-subtle min-w-0 flex-1 p-2 text-sm border border-[var(--border-primary)] rounded-lg text-[var(--text-primary)]"
                                    >
                                        <option value="">{t.allSurahs}</option>
                                        {availableTargetSurahs.map(sNum => (
                                            <option key={sNum} value={sNum}>{t.surahNames[sNum - 1]}</option>
                                        ))}
                                    </select>
                                    <Filter size={16} className="dialog-muted" aria-hidden="true" />
                                </div>
                            </div>

                            {outside.length === 0 ? (
                                <div className="dialog-muted text-center py-10 italic">{t.noExternalMutashabihat}</div>
                            ) : (
                                <>
                                    {outside.slice(0, visibleCount).map((item, idx) => (
                                        <MutashabihaCard
                                            key={`${item.mut.id}_out_${idx}`}
                                            item={item}
                                            onNavigateToAyah={onNavigateToAyah}
                                            tafsir={activeTafsir}
                                            language={language}
                                            t={t}
                                        />
                                    ))}
                                    {outside.length > visibleCount && (
                                        <button
                                            type="button"
                                            onClick={() => setVisibleCount(prev => prev + 15)}
                                            className="dialog-action w-full py-3 font-bold"
                                        >
                                            {t.showMoreExternal.replace('{count}', Math.min(15, outside.length - visibleCount).toString())}
                                        </button>
                                    )}
                                </>
                            )}
                        </div>
                    </div>
                </div>
            </div>
        </div></div>
    );
}

const SimilarAyahCard = React.memo(({ item, onNavigateToAyah, tafsir, language, t }: {
    language: Language;
    item: { mut: Mutashabiha; targets: AyahReference[] };
    onNavigateToAyah?: (s: number, a: number) => void;
    tafsir: GuideTafsir | null;
    t: Translations;
}) => {
    const { mut, targets } = item;
    return (
        <div id={`mut-ayah-${mut.sourceAyah.surahNumber}-${mut.sourceAyah.ayahNumber}`} className="bg-[var(--bg-card)] rounded-xl border border-[var(--border-primary)] shadow-sm hover:shadow-md transition-shadow overflow-hidden scroll-mt-24">
            <div className="dialog-surface-subtle p-4 border-b border-[var(--border-primary)]">
                <div className="flex flex-wrap gap-2 justify-between items-center mb-2">
                    <span className="text-xs font-bold text-[var(--text-primary)] bg-[var(--bg-card)] px-2 py-1 rounded">
                        {t.ayahWithPositions.replace('{number}', mut.sourceAyah.ayahNumber.toString()).replace('{count}', targets.length.toString())}
                    </span>
                    <button type="button" onClick={() => onNavigateToAyah?.(mut.sourceAyah.surahNumber, mut.sourceAyah.ayahNumber)} className="dialog-action mutashabihat-guide-go">{t.goAction}</button>
                </div>
                <div className="text-right font-quran text-xl leading-loose text-[var(--text-primary)]">
                    <HighlightingText text={mut.sourceAyah.text || ''} absoluteAyahNumber={mut.sourceAyah.absoluteAyahNumber} referenceText={targets.map(target => target.text || '')} isInsideSurah={false} t={t} />
                </div>
                {mut.sourceAyah.text && <AyahPronunciation language={language} surah={mut.sourceAyah.surahNumber}
                    ayah={mut.sourceAyah.ayahNumber} />}
                <AyahGuideTafsir ayah={mut.sourceAyah} tafsir={tafsir} t={t} showMissing showSource />
            </div>
            <div className="divide-y divide-[var(--border-primary)] bg-[var(--bg-card)]">
                {targets.sort((a, b) => a.ayahNumber - b.ayahNumber).map((target, i) => (
                    <div key={i} id={`mut-ayah-${target.surahNumber}-${target.ayahNumber}`} className="p-4 hover:bg-[var(--bg-secondary)] transition-colors border-b border-[var(--border-primary)] last:border-0 scroll-mt-24">
                        <div className="flex flex-wrap justify-between items-center gap-2 mb-2">
                            <div className="flex flex-wrap items-center gap-2">
                                <span className="dialog-muted text-xs font-bold border border-[var(--border-primary)] px-2 py-0.5 rounded">
                                    {t.surahNames[target.surahNumber - 1]} : {target.ayahNumber}
                                </span>
                                <span className="dialog-muted dialog-surface-subtle text-xs px-1.5 py-0.5 rounded">{t.similarBadge}</span>
                            </div>
                            <button type="button" onClick={() => onNavigateToAyah?.(target.surahNumber, target.ayahNumber)} className="dialog-action mutashabihat-guide-go">{t.goAction}</button>
                        </div>
                        <div className="text-right font-quran text-lg leading-relaxed text-[var(--text-primary)]">
                            <HighlightingText text={target.text || ''} absoluteAyahNumber={target.absoluteAyahNumber} referenceText={mut.sourceAyah.text} isInsideSurah={false} t={t} />
                        </div>
                        {target.text && <AyahPronunciation language={language} surah={target.surahNumber} ayah={target.ayahNumber} />}
                        <AyahGuideTafsir ayah={target} tafsir={tafsir} t={t} showMissing showSource />
                    </div>
                ))}
            </div>
        </div>
    );
});

const MutashabihaCard = SimilarAyahCard;

const InternalGroupSection = React.memo(({ group, onNavigateToAyah, tafsir, language, t }: {
    language: Language;
    group: any;
    onNavigateToAyah?: (s: number, a: number) => void;
    tafsir: GuideTafsir | null;
    t: Translations;
}) => {
    const { rule, ruleType, ruleColor, ayahs } = group;
    // Descriptions for color coded rules (START, END, MIDDLE)
    const typeDesc = '';

    return (
        <div className="bg-[var(--bg-card)] rounded-xl border border-[var(--border-primary)] shadow-sm overflow-hidden mb-6 border-r-4" style={{ borderRightColor: `color-mix(in srgb, ${ruleColor} 60%, var(--dialog-ink))` }}>
            <div className="dialog-surface-subtle p-3 border-b border-[var(--border-primary)] flex flex-col gap-1">
                <div className="flex flex-wrap items-center justify-between gap-2 w-full">
                    <div className="flex min-w-0 items-center gap-2" style={{ color: `color-mix(in srgb, ${ruleColor} 42%, var(--dialog-ink))` }}>
                        <span className="text-xl font-bold" aria-hidden="true">*</span>
                        <span className="font-bold text-lg">({rule}) :</span>
                    </div>
                    <span className="dialog-muted bg-[var(--bg-card)] text-xs font-bold px-2 py-0.5 rounded">
                        {t.allPositions.includes('{count}') ? t.allPositions.replace('{count}', ayahs.length.toString()) : `${ayahs.length} ${t.allPositions}`}
                    </span>
                </div>

            </div>
            <div className="divide-y divide-[var(--border-primary)]">
                {ayahs.map((ayah: any, i: number) => (
                    <div key={i} id={`mut-ayah-${ayah.surahNumber}-${ayah.ayahNumber}`} className="p-3 hover:bg-[var(--bg-secondary)] transition-colors scroll-mt-24">
                        <div className="text-right font-quran text-lg leading-loose text-[var(--text-primary)]">
                            <HighlightingText text={ayah.text} absoluteAyahNumber={ayah.absoluteAyahNumber} onlyRule={rule} referenceText={ayahs.map((a: any) => a.text)} isInsideSurah={true} t={t} />
                        </div>
                        {ayah.text && <AyahPronunciation language={language} surah={ayah.surahNumber} ayah={ayah.ayahNumber} />}
                        <AyahGuideTafsir ayah={ayah} tafsir={tafsir} t={t} showMissing showSource />
                        <div className="text-right font-quran text-lg leading-loose text-[var(--text-primary)]">
                            <div className="flex items-center gap-1 mt-1 justify-end">
                                <button type="button" onClick={() => onNavigateToAyah?.(ayah.surahNumber, ayah.ayahNumber)} className="dialog-action mutashabihat-guide-go">{t.goAction}</button>
                                <span className="dialog-muted dialog-surface-subtle inline-flex text-sm font-bold px-2 py-0.5 rounded-full border border-[var(--border-primary)] whitespace-nowrap">({ayah.ayahNumber})</span>
                            </div>
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
});
