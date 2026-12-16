import AyahGuideTafsir from './AyahGuideTafsir';
import { useGuideTafsir } from '../hooks/useGuideTafsir';
import { useDialogBack } from '../hooks/useDialogBack';
import AyahDialogButton from './AyahDialogButton';
import ModalTitleIcon from './ModalTitleIcon';
import TafsirSourceCredit from './TafsirSourceCredit';
import React, { useState, useEffect, useLayoutEffect, useRef, useCallback, lazy, Suspense } from 'react';
import TajweedModal from './TajweedModal';
import JuzOneTajweedModal from './JuzOneTajweedModal';
import { isJuzOne, tajweedTrialEnabled } from '../services/juzOneTajweed';
import { hasMushafIrab, loadIrabCatalog } from '../services/ayahIrabCorpus';
import { AudioLines, Bookmark, BookOpen, BookOpenText, Check, ListChecks, Mic, Play, ScrollText, StickyNote, Share2, ThumbsUp as GoodIcon, ThumbsDown as WeakIcon, Settings as SettingsIcon } from 'lucide-react';
import clsx from 'clsx';
import { translations, Language } from '../i18n/translations';
import { arabicAyahSourceName } from '../i18n/guideTafsirText';
import { getTranslation } from '../services/translationStorageService';
import { useLanguageDataVersion } from '../hooks/useLanguageDataVersion';
import { extractAyahText } from '../utils/extractAyahTranslation';
import { getEditionInfo, TRANSLATION_EDITIONS } from '../utils/translationMapper';
import type { Mutashabiha } from '../types';
import { getAyahNote } from '../services/ayahNotes';
import { ayahToolsText } from '../i18n/ayahToolsText';
import { personalRecitationText } from '../i18n/personalRecitationText';
import irabText from '../i18n/webIrabText.json';
import { hasOwnRecitation } from '../services/personalRecitations';
import { useWebShelfDialogPolicy } from './WebShelfDialogs';
const AyahToolsModal=lazy(()=>import('./AyahToolsModal'));
const AyahIrabModal = lazy(() => import('./AyahIrabModal'));
const EMPTY_SIMILAR:Mutashabiha[]=[];

interface AyahOptionsModalProps {
    isOpen: boolean;
    onboardingPreview?: boolean;
    onClose: () => void;
    surahNumber: number;
    ayahNumber: number;
    currentRating: 'weak' | 'medium' | 'good' | null;
    onRate: (rating: 'weak' | 'medium' | 'good' | null) => void;
    onBookmark: () => void;
    isBookmarked: boolean;
    language: string;
    hasMutashabihat?: boolean;
    onOpenMutashabihat?: () => void;
    onPlay?: () => void;
    onRecord?: () => void;
    tafsir?: string;
    onOpenTranslationManager?: () => void;
    selectedReciterId?: string;
    shareMutashabihat?: Mutashabiha[];
}

export default function AyahOptionsModal({
    isOpen,
    onboardingPreview,
    onClose,
    surahNumber,
    ayahNumber,
    currentRating,
    onRate,
    onBookmark,
    isBookmarked,
    language,
    hasMutashabihat,
    onOpenMutashabihat,
    onPlay,
    onRecord,
    tafsir,
    onOpenTranslationManager,
    selectedReciterId='husary',
    shareMutashabihat=EMPTY_SIMILAR
}: AyahOptionsModalProps) {
    const { docked } = useWebShelfDialogPolicy();
    const [showTafsir, setShowTafsir] = useState(false);
    const hasArabicTafsir = language === 'ar' && !tafsir?.trim();
    const localExplanation = useGuideTafsir('ar', isOpen && showTafsir && hasArabicTafsir);
    const dialogBackdrop = useRef<HTMLDivElement>(null);
    useLayoutEffect(() => { dialogBackdrop.current?.scrollTo(0, 0); }, [showTafsir]);
    const [showTajweed, setShowTajweed] = useState(false);
    const [showIrab, setShowIrab] = useState(false);
    const irabTrigger = useRef<HTMLButtonElement>(null);
    const restoreIrabFocus = useRef(false);
    const [hasIrabCorpus, setHasIrabCorpus] = useState(false);
    const hasIrab = hasIrabCorpus && hasMushafIrab(surahNumber, ayahNumber);
    useEffect(() => {
        if (!isOpen) return;
        let active = true;
        void loadIrabCatalog().then(() => { if (active) setHasIrabCorpus(true); }).catch(() => {});
        return () => { active = false; };
    }, [isOpen]);
    const irabOpen = isOpen && hasIrab && showIrab;
    const handleIrabBack = useCallback(() => {
        restoreIrabFocus.current = true;
        setShowIrab(false);
    }, []);
    const [storedVerse, setStoredVerse] = useState<{ text: string; sourceName?: string } | null>(null);
    const translatedText = storedVerse?.text ?? null;
    const [tools,setTools]=useState<'notes'|'share'|null>(null);
    const [hasNote,setHasNote]=useState(false);
    const [hasRecording, setHasRecording] = useState(false);
    useEffect(() => {
        if (!isOpen || !onRecord || onboardingPreview) return;
        let active = true;
        setHasRecording(false);
        hasOwnRecitation(surahNumber, ayahNumber).then(exists => {
            if (active) setHasRecording(exists);
        }).catch(() => {});
        return () => { active = false; };
    }, [isOpen, surahNumber, ayahNumber, Boolean(onRecord), onboardingPreview]);
    useEffect(()=>{let cancelled=false;setHasNote(false);if(isOpen&&!tools)getAyahNote(surahNumber,ayahNumber).then(value=>{if(!cancelled)setHasNote(!!value.trim())}).catch(()=>{});return()=>{cancelled=true}},[isOpen,surahNumber,ayahNumber,tools]);

    const t = translations[language as Language] || translations['ar'];
    const languageDataVersion = useLanguageDataVersion(language);
    // جلب الترجمة من IndexedDB عند فتح المودال
    useEffect(() => {
        if (!isOpen || language === 'ar') return;

        let cancelled = false;
        setStoredVerse(null);

        const fetchTranslation = async () => {
            try {
                const stored = await getTranslation(language);
                if (cancelled) return;

                if (stored && stored.data) {
                    const text = extractAyahText(stored.data, surahNumber, ayahNumber);
                    if (typeof text === 'string' && text.trim()) {
                        setStoredVerse({ text, sourceName: stored.data?._meta?.author || getEditionInfo(stored.languageCode)?.author });
                    } else {
                        setStoredVerse({ text: '__NOT_FOUND__' });
                    }
                } else {
                    setStoredVerse({ text: '__NO_TRANSLATION__' });
                }
            } catch (err) {
                console.warn('Error fetching translation:', err);
                if (!cancelled) {
                    setStoredVerse({ text: '__NO_TRANSLATION__' });
                }
            }
        };

        fetchTranslation();

        return () => { cancelled = true; };
    }, [isOpen, surahNumber, ayahNumber, language, languageDataVersion]);

    // إعادة تعيين حالة العرض عند إغلاق المودال
    useEffect(() => {
        if (!isOpen) {
            setShowTafsir(false);
            setShowTajweed(false);
            setShowIrab(false);
            restoreIrabFocus.current = false;
            setTools(null);
        }
    }, [isOpen]);

    useDialogBack('ayah', isOpen && !onboardingPreview, () => {
        if (irabOpen) handleIrabBack();
        else if (showTajweed) setShowTajweed(false);
        else if (showTafsir) setShowTafsir(false);
        else if (tools) setTools(null);
        else return false;
    });

    useLayoutEffect(() => {
        if (!irabOpen && restoreIrabFocus.current && irabTrigger.current) {
            irabTrigger.current.focus();
            restoreIrabFocus.current = false;
        }
    }, [irabOpen]);

    if (!isOpen) return null;
    if (irabOpen) {
        return <Suspense fallback={<div role="status" className="app-modal dialog-harmonized fixed inset-0 z-[70] flex items-center justify-center bg-black/60"><div className="modal-size-small px-4 py-3 text-center">{t.loading}</div></div>}>
            <AyahIrabModal key={`${surahNumber}:${ayahNumber}`} surahNumber={surahNumber} ayahNumber={ayahNumber} language={language}
                onBack={handleIrabBack} onClose={onClose} />
        </Suspense>;
    }
    if(tools)return <Suspense fallback={<div role="status" className="app-modal dialog-harmonized fixed inset-0 z-[70] flex items-center justify-center bg-black/60"><div className="modal-size-small px-4 py-3 text-center">{t.loading}</div></div>}><AyahToolsModal mode={tools} surah={surahNumber} ayah={ayahNumber} language={language} reciter={selectedReciterId} translation={language === 'ar' ? null : storedVerse} groups={shareMutashabihat} onBack={()=>setTools(null)} onClose={onClose}/></Suspense>;
    if (tajweedTrialEnabled && isJuzOne(surahNumber, ayahNumber) && showTajweed) return <JuzOneTajweedModal surahNumber={surahNumber} ayahNumber={ayahNumber} language={language} onBack={() => setShowTajweed(false)} onClose={onClose} />;
    if (import.meta.env.DEV && showTajweed) return <TajweedModal surahNumber={surahNumber} ayahNumber={ayahNumber} language={language} onBack={() => setShowTajweed(false)} onClose={onClose} />;

    const handleBackdropClick = (e: React.MouseEvent) => {
        if (e.target === e.currentTarget) {
            onClose();
        }
    };

    const handleRate = (rating: 'weak' | 'medium' | 'good') => {
        if (currentRating === rating) {
            onRate(null);
        } else {
            onRate(rating);
        }
    };

    const handleBookmark = () => {
        onBookmark();
        if (!docked) onClose();
    };

    const arabicTafsir = tafsir;
    const hasTafsirContent = language === 'ar' || !!translatedText;
    const tafsirButtonLabel = language === 'ar' ? t.tafsirAyah : ((t as any).translationAyah || t.tafsirAyah);
    const tafsirPanelTitle = language === 'ar' ? t.tafsirAyah : ((t as any).translationAyah || t.tafsirAyah);

    const editionInfo = TRANSLATION_EDITIONS[language];
    const translationDir = editionInfo?.direction || 'ltr';
    const actionClass = 'dialog-action min-w-0 min-h-[var(--ayah-menu-touch-size)] w-full rounded-lg flex !flex-nowrap items-center justify-center gap-[var(--ayah-menu-space)] p-1 transition-colors font-bold text-xs leading-tight [&>span]:min-w-0 [&>span]:break-words [&>svg]:shrink-0';
    const ratingClass = 'dialog-rating size-[var(--ayah-menu-touch-size)] rounded-full flex items-center justify-center transition-all border-2';

    return (
        <div
            ref={dialogBackdrop}
            dir={t.dir} lang={language}
            className={clsx('app-modal dialog-harmonized fixed inset-0 z-50 flex bg-black/60 backdrop-blur-sm p-4 animate-in fade-in duration-200', showTafsir ? 'items-center justify-center' : 'app-modal--notes-aligned')}
            onClick={handleBackdropClick}
            style={{
                fontFamily: "'Almarai', sans-serif",
                ...(!showTafsir && {
                    '--ayah-menu-touch-size': 'calc(clamp(32px, 8dvh, 44px) / var(--modal-scale, 1))',
                    '--ayah-menu-space': 'calc(clamp(3px, .75dvh, 8px) / var(--modal-scale, 1))',
                    '--ayah-menu-padding': 'calc(clamp(8px, 2dvh, 12px) / var(--modal-scale, 1))',
                }),
            } as React.CSSProperties}
        >
            <div role="dialog" aria-modal={!docked} aria-labelledby="ayah-options-title" data-ayah-options
                onKeyDown={event => {
                    if (event.key !== "Escape") return;
                    event.stopPropagation();
                    if (showTafsir) setShowTafsir(false);
                    else onClose();
                }} data-reading-onboarding-ayah-menu={!showTafsir && onboardingPreview || undefined}
                data-tafsir-panel={showTafsir || undefined}
                className={clsx('modal-size-small w-full min-h-0 flex flex-col rounded-xl shadow-xl border border-[var(--border-primary)] relative bg-[var(--bg-card)] text-[var(--text-primary)]', showTafsir ? 'p-3 animate-in zoom-in-95 duration-200' : 'p-[var(--ayah-menu-padding)]')}>
                {!showTafsir && <>
                {/* Header */}
                <header className="mb-[var(--ayah-menu-space)] grid shrink-0 grid-cols-[minmax(0,1fr)_auto] items-start gap-2">
                    <div className="min-w-0 flex-1 text-center">
                    <h2 id="ayah-options-title" className="dialog-heading modal-branded-title text-base font-bold"><ModalTitleIcon icon={ListChecks} />
                        {t.ayahOptions.replace('{ayah}', (() => {
                            if (language === 'ar') return ayahNumber.toLocaleString('ar-EG');
                            if (language === 'ur') return ayahNumber.toLocaleString('ur-PK');
                            if (language === 'fa') return ayahNumber.toLocaleString('fa-IR');
                            return ayahNumber.toString();
                        })())}
                    </h2>
                    <p className="dialog-muted text-[10px] leading-tight">{t.rateMemorization}</p>
                    </div>
                    <AyahDialogButton language={language} label={t.close} onClick={onClose}/>
                </header>

                {/* Rating Buttons */}
                <div className="mb-[var(--ayah-menu-space)] grid grid-cols-3 items-start gap-2">
                    <div className="flex flex-col items-center gap-1">
                        <button
                            type="button"
                            data-rating="weak"
                            aria-label={t.weak}
                            aria-pressed={currentRating === 'weak'}
                            onClick={() => handleRate('weak')}
                            className={clsx(
                                ratingClass,
                                currentRating === 'weak' && "scale-110"
                            )}
                        >
                            <WeakIcon aria-hidden="true" className={clsx("dialog-rating-icon transition-transform", currentRating === 'weak' && "scale-110")} size={16} strokeWidth={2} fill="currentColor" />
                        </button>
                        <span className="dialog-rating-label text-[10px] font-bold" aria-hidden="true">{t.weak}</span>
                    </div>

                    <div className="flex flex-col items-center gap-1">
                        <button
                            type="button"
                            data-rating="medium"
                            aria-label={t.medium}
                            aria-pressed={currentRating === 'medium'}
                            onClick={() => handleRate('medium')}
                            className={clsx(
                                ratingClass,
                                currentRating === 'medium' && "scale-110"
                            )}
                        >
                            <span aria-hidden="true" className={clsx("dialog-rating-icon text-base transition-transform", currentRating === 'medium' && "scale-110")}>👌</span>
                        </button>
                        <span className="dialog-rating-label text-[10px] font-bold" aria-hidden="true">{t.medium}</span>
                    </div>

                    <div className="flex flex-col items-center gap-1">
                        <button
                            type="button"
                            data-rating="good"
                            aria-label={t.good}
                            aria-pressed={currentRating === 'good'}
                            onClick={() => handleRate('good')}
                            className={clsx(
                                ratingClass,
                                currentRating === 'good' && "scale-110"
                            )}
                        >
                            <GoodIcon aria-hidden="true" className={clsx("dialog-rating-icon transition-transform", currentRating === 'good' && "scale-110")} size={16} strokeWidth={2} fill="currentColor" />
                        </button>
                        <span className="dialog-rating-label text-[10px] font-bold" aria-hidden="true">{t.good}</span>
                    </div>
                </div>

                {/* Action Buttons */}
                <div data-ayah-options-actions className="flex flex-col gap-[var(--ayah-menu-space)]">
                    <button
                        type="button"
                        onClick={() => { onPlay?.(); if (!docked) onClose(); }}
                        className={`${actionClass} dialog-action--primary`}
                    >
                        <Play size={16} fill="currentColor" aria-hidden="true" /><span>{t.playAyah}</span>
                    </button>

                    {onRecord && (
                        <button type="button" data-has-recording={hasRecording} onClick={onRecord}
                            className={actionClass}>
                            <Mic size={16} aria-hidden="true" />
                            <span>{hasRecording ? personalRecitationText(language).savedRecording : personalRecitationText(language).recordAyah}</span>
                        </button>
                    )}

                    <button
                        type="button"
                        onClick={() => { onOpenMutashabihat?.(); onClose(); }}
                        className={actionClass}
                    >
                        <BookOpen size={16} aria-hidden="true" />
                        <span>{hasMutashabihat ? t.viewMutashabihat : t.addMutashabihat}</span>
                    </button>


                    {hasTafsirContent && (
                        <button
                            type="button"
                            data-ayah-tafsir-trigger
                            onClick={() => setShowTafsir(true)}
                            className={actionClass}
                        >
                            <ScrollText size={16} aria-hidden="true" />
                            <span>{tafsirButtonLabel} <span className="dialog-muted">{(() => {
                                if (language === 'ar') return ayahNumber.toLocaleString('ar-EG');
                                if (language === 'ur') return ayahNumber.toLocaleString('ur-PK');
                                if (language === 'fa') return ayahNumber.toLocaleString('fa-IR');
                                return ayahNumber.toString();
                            })()}</span></span>
                        </button>
                    )}

                    {hasIrab && (
                        <button
                            type="button"
                            ref={irabTrigger}
                            data-testid="ayah-irab-trigger"
                            onClick={() => { if (!onboardingPreview) setShowIrab(true); }}
                            className={actionClass}
                        >
                            <BookOpenText size={16} aria-hidden="true" />
                            <span>{(irabText[language as Language] ?? irabText.ar).title}</span>
                        </button>
                    )}

                    <button type="button" aria-label={ayahToolsText(language).notes} data-has-note={hasNote?'true':'false'} onClick={()=>setTools('notes')} className={actionClass}><StickyNote size={16} aria-hidden="true"/><span>{ayahToolsText(language).notes}</span>{hasNote&&<Check data-note-check aria-label={ayahToolsText(language).hasNote} size={14}/>}</button>
                    <button type="button" onClick={()=>setTools('share')} className={actionClass}><Share2 size={16} aria-hidden="true"/><span>{ayahToolsText(language).share}</span></button>
                    {(import.meta.env.DEV || (tajweedTrialEnabled && isJuzOne(surahNumber, ayahNumber))) && (
                        <button type="button" onClick={() => setShowTajweed(true)} className={actionClass}>
                            <AudioLines size={16} aria-hidden="true" />
                            <span>{language === 'ar' ? 'أحكام التجويد' : 'Tajweed rules'}</span>
                        </button>
                    )}
                    <button
                        type="button"
                        data-ayah-bookmark
                        onClick={handleBookmark}
                        data-selected={isBookmarked || undefined}
                        className={`${actionClass} dialog-selection`}
                    >
                        <Bookmark size={16} fill={isBookmarked ? "currentColor" : "none"} aria-hidden="true" />
                        <span>{isBookmarked ? t.removeBookmark : t.addBookmark}</span>
                    </button>
                </div>
                </>}

                {showTafsir && <>
                        <header className="flex shrink-0 justify-between items-center gap-2 mb-2">
                            <h3 id="ayah-options-title" className="dialog-heading modal-branded-title min-w-0 flex-1 text-sm font-bold"><ModalTitleIcon icon={ScrollText} />{tafsirPanelTitle} <span className="dialog-muted">{(() => {
                                if (language === 'ar') return ayahNumber.toLocaleString('ar-EG');
                                if (language === 'ur') return ayahNumber.toLocaleString('ur-PK');
                                if (language === 'fa') return ayahNumber.toLocaleString('fa-IR');
                                return ayahNumber.toString();
                            })()}</span></h3>
                            <AyahDialogButton language={language} label={t.close} onClick={() => setShowTafsir(false)}/>
                        </header>
                        <div
                            className={clsx(
                                "min-h-0 flex-1 overflow-y-auto text-[var(--text-primary)] leading-relaxed text-sm pb-2 px-1",
                                language === 'ar' ? "text-right" : translationDir === 'rtl' ? "text-right" : "text-left"
                            )}
                            dir={language === 'ar' ? 'rtl' : translationDir}
                            style={{ fontFamily: language === 'ar' ? "'Amiri', serif" : "'Almarai', sans-serif" }}
                        >
                            {language !== 'ar' && translatedText === '__NO_TRANSLATION__' ? (
                                <div className="flex flex-col items-center justify-center text-center gap-3 py-4">
                                    <span className="text-2xl">📥</span>
                                    <p className="dialog-muted text-xs">
                                        {(t as any).translationNotAvailable || 'يرجى تحميل ترجمة هذه اللغة من شاشة الإعدادات لعرضها هنا'}
                                    </p>
                                    {onOpenTranslationManager && (
                                        <button
                                            onClick={onOpenTranslationManager}
                                            className="dialog-action flex items-center gap-1.5 text-[10px] font-bold transition-colors px-3 py-1.5 rounded-full"
                                        >
                                            <SettingsIcon size={12} />
                                            {(t as any).manageTranslations || 'إدارة التفاسير واللغات'}
                                        </button>
                                    )}
                                </div>
                            ) : language === 'ar' ? (
                                <>
                                    {hasArabicTafsir
                                        ? localExplanation
                                            ? <AyahGuideTafsir ayah={{ surahNumber, ayahNumber }} tafsir={localExplanation}
                                                t={t} showSource unavailableNoticeLanguage="ar" />
                                            : <p role="status">{t.loading}</p>
                                        : <>{arabicTafsir}<TafsirSourceCredit name={arabicAyahSourceName} language="ar" /></>}
                                </>
                            ) : translatedText === '__NOT_FOUND__' ? (
                                <div className="flex flex-col items-center justify-center text-center gap-3 py-4">
                                    <span className="text-2xl">⚠️</span>
                                    <p className="dialog-muted text-xs">
                                        {(t as any).translationAyahNotFound || 'لم يتم العثور على نص هذه الآية في البيانات المحملة'}
                                    </p>
                                </div>
                            ) : (
                                <>
                                    {translatedText}
                                    <TafsirSourceCredit name={storedVerse?.sourceName} language={language as Language} />
                                </>
                            )}
                        </div>

                </>}
            </div>
        </div>
    );
}
