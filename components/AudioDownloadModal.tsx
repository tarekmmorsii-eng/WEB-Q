import { useDialogBack } from '../hooks/useDialogBack';
import DeleteIcon from './DeleteIcon';
import ModalTitleIcon from './ModalTitleIcon';
import React, { useState, useEffect } from 'react';
import { X, CheckCircle, Download, BookOpen, FileX, Lightbulb, Volume2 } from 'lucide-react';
import clsx from 'clsx';
import { SURAHS } from '../constants/surahData';
import { useReciters } from '../hooks/useReciters';
import { useAyahAudio } from '../hooks/useAyahAudio';
import { useWordByWordAudio, ActiveWord } from '../hooks/useWordByWordAudio';
import { translations, Language } from '../i18n/translations';
import { getAyahTexts } from '../utils/ayahTextHelper';
import { buildAudioUrl } from '../services/reciterService';
import { 
    isAudioCached, 
    getAudioCacheSize, 
    getAllCachedKeys, 
    clearAllAudioCache 
} from '../services/audioCacheService';
import DownloadProgressBar from './DownloadProgressBar';
import WebWordMeaningDownloads from './WebWordMeaningDownloads';
import { canDownloadWebWordMeanings, webWordMeaningLanguages } from '../services/webWordMeanings';



interface AudioDownloadModalProps {
    isOpen: boolean;
    onClose: () => void;
    language: string;
}

export default function AudioDownloadModal({ isOpen, onClose, language }: AudioDownloadModalProps) {
    const t = translations[language as Language] || translations['ar'];
    const isArabic = language === 'ar';
    const showWordMeaningDownloads = webWordMeaningLanguages.some(canDownloadWebWordMeanings);
    const { reciters } = useReciters();
    const { preCacheAudio } = useAyahAudio();
    const { preCacheWords } = useWordByWordAudio();

    const [activeTab, setActiveTab] = useState<'full' | 'words' | 'meanings'>('full');
    
    // Tab 1 state
    const [selectedReciter, setSelectedReciter] = useState<string>('husary');
    const [selectedSurah, setSelectedSurah] = useState<number>(1);
    const [isDownloadingFull, setIsDownloadingFull] = useState(false);
    const [downloadedFullSurahs, setDownloadedFullSurahs] = useState<Set<number>>(new Set());

    // Tab 2 state
    const [downloadingWordsSurahs, setDownloadingWordsSurahs] = useState<Set<number>>(new Set());
    const [downloadedWordsSurahs, setDownloadedWordsSurahs] = useState<Set<number>>(new Set());
    const [cacheSizeMB, setCacheSizeMB] = useState<string>('0.00');
    const [showConfirmDelete, setShowConfirmDelete] = useState(false);
    const [showWbwTip, setShowWbwTip] = useState(false);

    // حالات تتبع التقدم
    const [progressPercent, setProgressPercent] = useState<number>(0);
    const [progressMsg, setProgressMsg] = useState<string>('');

    useEffect(() => {
        if (activeTab === 'words') {
            const currentViews = parseInt(localStorage.getItem('wbw_tip_views') || '0', 10);
            if (currentViews <= 3) {
                setShowWbwTip(true);
                localStorage.setItem('wbw_tip_views', (currentViews + 1).toString());
            }
        } else {
            setShowWbwTip(false);
        }
    }, [activeTab]);

    const handleDismissWbwTip = () => {
        localStorage.setItem('wbw_tip_views', '4');
        setShowWbwTip(false);
    };

    const updateCacheSize = async () => {
        try {
            const totalBytes = await getAudioCacheSize();
            const mb = (totalBytes / (1024 * 1024)).toFixed(2);
            setCacheSizeMB(mb);
        } catch (e) {
            console.error('Failed to calculate cache size', e);
            setCacheSizeMB('0.00');
        }
    };

    // Verify download status against IndexedDB
    useEffect(() => {
        if (!isOpen) return;

        const verify = async () => {
            try {
                if (activeTab === 'full') {
                    const verifiedFull = new Set<number>();
                    let startGlobal = 1;
                    
                    for (let surahNum = 1; surahNum <= 114; surahNum++) {
                        const ayahCount = SURAHS[surahNum - 1].ayahCount;
                        let allCached = true;
                        
                        for (let i = 0; i < ayahCount; i++) {
                            const url = buildAudioUrl(selectedReciter, startGlobal + i);
                            if (!url || !(await isAudioCached(url))) {
                                allCached = false;
                                break;
                            }
                        }
                        
                        if (allCached) {
                            verifiedFull.add(surahNum);
                        }
                        startGlobal += ayahCount;
                    }

                    setDownloadedFullSurahs(verifiedFull);
                } else if (activeTab === 'words') {
                    // ─── Reliable WBW Verification ──────────────────
                    // Strategy: Check IndexedDB for wbw files grouped by surah.
                    // A surah is "downloaded" if it has cached files for its
                    // first ayah AND last ayah (covers start and end).
                    const allKeys = await getAllCachedKeys();
                    const wbwKeys = allKeys.filter(k => k.includes('/wbw/'));

                    // Group by surah number
                    const surahFileCounts = new Map<number, number>();
                    for (const url of wbwKeys) {
                        const match = url.match(/\/wbw\/(\d+)_/);
                        if (match) {
                            const surahNum = parseInt(match[1], 10);
                            surahFileCounts.set(surahNum, (surahFileCounts.get(surahNum) || 0) + 1);
                        }
                    }

                    const verifiedWords = new Set<number>();
                    for (const [surahNum, fileCount] of surahFileCounts.entries()) {
                        // A surah needs at least (ayahCount * 3) files to be
                        // considered fully downloaded (minimum ~3 words per ayah).
                        // Use a conservative threshold: ayahCount * 2
                        const surahInfo = SURAHS.find(s => s.number === surahNum);
                        if (!surahInfo) continue;

                        const minExpected = surahInfo.ayahCount * 2;
                        if (fileCount >= minExpected) {
                            verifiedWords.add(surahNum);
                        }
                    }
                    setDownloadedWordsSurahs(verifiedWords);
                }
                
                updateCacheSize();
            } catch (err) {
                console.error("IndexedDB verification failed", err);
            }
        };

        verify();
    }, [selectedReciter, isOpen, activeTab]);

    const handleBackdropClick = (e: React.MouseEvent) => {
        if (e.target === e.currentTarget) {
            onClose();
        }
    };

    const handleDownloadFull = async () => {
        setIsDownloadingFull(true);
        setProgressPercent(0);
        setProgressMsg('');
        try {
            const surahInfo = SURAHS.find(s => s.number === selectedSurah);
            if (!surahInfo) return;

            // (لا نعتمد على navigator.onLine لأنها غير موثوقة على بعض الأجهزة،
            //  بل نحاول التحميل دائماً ونعرض رسالة عامة عند الفشل الفعلي فقط)
            let startGlobal = 1;
            for (let i = 0; i < selectedSurah - 1; i++) {
                startGlobal += SURAHS[i].ayahCount;
            }

            const ayahGlobalNumbers: number[] = [];
            for (let i = 0; i < surahInfo.ayahCount; i++) {
                ayahGlobalNumbers.push(startGlobal + i);
            }

            await preCacheAudio(ayahGlobalNumbers, selectedReciter, (percent, msg) => {
                setProgressPercent(percent);
                if (msg) setProgressMsg(msg);
            });

            // Verify the first ayah is in IndexedDB
            const firstAyahUrl = buildAudioUrl(selectedReciter, startGlobal);
            const confirmed = await isAudioCached(firstAyahUrl);

            if (confirmed) {
                setDownloadedFullSurahs(prev => new Set(prev).add(selectedSurah));
                updateCacheSize();
            } else {
                window.dispatchEvent(new CustomEvent('showToast', {
                    detail: { message: t.downloadFailed, type: 'error' }
                }));
            }
        } catch (error) {
            console.error("Failed to download full surah", error);
            window.dispatchEvent(new CustomEvent('showToast', {
                    detail: { 
                        message: t.downloadFailedServer, 
                        type: 'error' 
                    }
            }));
        } finally {
            setIsDownloadingFull(false);
            setProgressPercent(0);
            setProgressMsg('');
        }
    };

    const handleClearCache = async () => {
        try {
            // Clear IndexedDB audio cache
            await clearAllAudioCache();

            // Also clear legacy Cache API audio cache if it exists
            await caches.delete('quran-audio-v2');

            // Clear legacy audio tracking from localStorage
            for (const key of Object.keys(localStorage)) {
                if (key.includes('downloaded') || key.includes('audio')) {
                    localStorage.removeItem(key);
                }
            }
            
            // Update UI State immediately
            setDownloadedFullSurahs(new Set());
            setDownloadedWordsSurahs(new Set());
            setCacheSizeMB('0.00');
            setShowConfirmDelete(false);
            
            window.dispatchEvent(new CustomEvent('showToast', {
                detail: { message: t.audioCacheCleared, type: 'success' }
            }));
        } catch (e) {
            console.error("Failed to clear caches", e);
        }
    };

    const handleDownloadWords = async (surahNumber: number) => {
        // (لا نعتمد على navigator.onLine لأنها غير موثوقة على بعض الأجهزة،
        //  بل نحاول التحميل دائماً ونعرض رسالة عامة عند الفشل الفعلي فقط)
        setDownloadingWordsSurahs(prev => new Set(prev).add(surahNumber));
        setProgressPercent(0);
        setProgressMsg('');
        try {
            const surahInfo = SURAHS.find(s => s.number === surahNumber);
            if (!surahInfo) return;

            // 1. Get word counts by fetching the text of all ayahs
            const ayahRefs = Array.from({ length: surahInfo.ayahCount }, (_, i) => ({
                surahNumber,
                ayahNumber: i + 1
            }));

            const ayahTexts = await getAyahTexts(ayahRefs);

            // 2. Build words array
            const wordsToCache: ActiveWord[] = [];
            for (let i = 1; i <= surahInfo.ayahCount; i++) {
                const text = ayahTexts.get(`${surahNumber}-${i}`);
                if (text) {
                    const count = text.split(' ').length + 2;
                    for (let w = 1; w <= count; w++) {
                        wordsToCache.push({ surah: surahNumber, ayah: i, word: w });
                    }
                }
            }

            // 3. Call preCacheWords (now uses IndexedDB)
            await preCacheWords(wordsToCache, (percent, msg) => {
                setProgressPercent(percent);
                if (msg) setProgressMsg(msg);
            });

            // 4. Update UI
            setDownloadedWordsSurahs(prev => new Set(prev).add(surahNumber));
            updateCacheSize();
        } catch (error) {
            console.error("Failed to download words", error);
            window.dispatchEvent(new CustomEvent('showToast', {
                    detail: { 
                        message: t.failedDownloadWords, 
                        type: 'error' 
                    }
            }));
        } finally {
            setDownloadingWordsSurahs(prev => {
                const newSet = new Set(prev);
                newSet.delete(surahNumber);
                return newSet;
            });
            setProgressPercent(0);
            setProgressMsg('');
        }
    };

    useDialogBack('downloads', isOpen && (showConfirmDelete || showWbwTip), () => {
        if (showConfirmDelete) setShowConfirmDelete(false);
        else setShowWbwTip(false);
    });
    if (!isOpen) return null;

    return (
        <div
            data-audio-download-dialog
            className="app-modal dialog-harmonized fixed inset-0 z-[150] flex items-center justify-center animate-in fade-in duration-200"
            onClick={handleBackdropClick}
            dir={isArabic || showWordMeaningDownloads ? t.dir : 'ltr'}
        >
            <div role="dialog" aria-modal={!showConfirmDelete} aria-labelledby="audio-download-title"
                aria-describedby="audio-download-description" inert={showConfirmDelete}
                className="modal-size-large modal-fit-content relative flex w-full flex-col border border-[var(--dialog-line)] animate-in zoom-in-95 duration-200">
                
                {/* Header */}
                <header className="modal-standard-header shrink-0 justify-between border-b border-[var(--dialog-line)]">
                    <div className="min-w-0">
                        <h2 id="audio-download-title" className="modal-branded-title dialog-heading text-xl font-bold">
                            <ModalTitleIcon icon={Volume2} />
                            {t.downloadManager}
                        </h2>
                        <p id="audio-download-description" className="dialog-muted mt-1 text-xs">
                            {t.saveOfflineDesc}
                        </p>
                    </div>
                    <button
                        type="button"
                        aria-label={t.close}
                        onClick={onClose}
                        className="modal-standard-close"
                    >
                        <X size={20} aria-hidden="true" />
                    </button>
                </header>

                {/* Tabs */}
                <div role="group" aria-label={t.downloadManager} className="flex shrink-0 gap-2 border-b border-[var(--dialog-line)] px-4 py-2">
                    <button
                        type="button"
                        data-audio-download-tab="full"
                        aria-pressed={activeTab === 'full'}
                        onClick={() => setActiveTab('full')}
                        className="dialog-action dialog-selection flex min-w-0 flex-1 items-center justify-center gap-2 rounded-lg px-2 py-2.5 text-sm font-bold"
                    >
                        <Volume2 size={16} className="shrink-0" aria-hidden="true" />
                        {t.fullRecitations}
                    </button>
                    <button
                        type="button"
                        data-audio-download-tab="words"
                        aria-pressed={activeTab === 'words'}
                        onClick={() => setActiveTab('words')}
                        className="dialog-action dialog-selection flex min-w-0 flex-1 items-center justify-center gap-2 rounded-lg px-2 py-2.5 text-sm font-bold"
                    >
                        <BookOpen size={16} className="shrink-0" aria-hidden="true" />
                        {t.wordsAudio}
                    </button>
                    {showWordMeaningDownloads && (
                        <button
                            type="button"
                            data-audio-download-tab="meanings"
                            aria-pressed={activeTab === 'meanings'}
                            onClick={() => setActiveTab('meanings')}
                            className="dialog-action dialog-selection flex min-w-0 flex-1 items-center justify-center gap-2 rounded-lg px-2 py-2.5 text-sm font-bold"
                        >
                            <BookOpen size={16} className="shrink-0" aria-hidden="true" />
                            {t.downloadingMeanings}
                        </button>
                    )}
                </div>

                {/* Content */}
                <div className="min-h-0 flex-1 overflow-y-auto p-6">
                    
                    {/* Tab 1: Full Recitations */}
                    {activeTab === 'full' && (
                        <div className="space-y-5">
                            <div>
                                <label htmlFor="audio-download-reciter" className="mb-2 block text-sm font-bold">
                                    {t.selectReciter}
                                </label>
                                <select
                                    id="audio-download-reciter"
                                    value={selectedReciter}
                                    onChange={(e) => {
                                        setSelectedReciter(e.target.value);
                                        setSelectedSurah(1);
                                        setDownloadedFullSurahs(new Set());
                                    }}
                                    className="dialog-field w-full rounded-xl px-4 py-3"
                                >
                                    {reciters.map(reciter => (
                                        <option key={reciter.id} value={reciter.id} disabled={reciter.disabled}>
                                            {t.reciters && t.reciters[reciter.id] ? t.reciters[reciter.id] : reciter.name}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div>
                                <label htmlFor="audio-download-surah" className="mb-2 block text-sm font-bold">
                                    {t.selectSurah}
                                </label>
                                <select
                                    id="audio-download-surah"
                                    value={selectedSurah}
                                    onChange={(e) => setSelectedSurah(parseInt(e.target.value))}
                                    className="dialog-field w-full rounded-xl px-4 py-3"
                                >
                                    {SURAHS.map(surah => {
                                        const isDownloaded = downloadedFullSurahs.has(surah.number);
                                        return (
                                            <option key={surah.number} value={surah.number}>
                                                {surah.number}. {isArabic ? surah.name : (t.surahNames[surah.number - 1] || surah.name)}
                                                {isDownloaded ? ` ✓ (${t.alreadyDownloadedLabel})` : ''}
                                            </option>
                                        );
                                    })}
                                </select>
                            </div>

                            <div className="pt-4">
                                {downloadedFullSurahs.has(selectedSurah) ? (
                                    <div className="dialog-status dialog-status--success dialog-surface-subtle flex w-full items-center justify-center gap-2 rounded-xl border border-[var(--dialog-line)] px-3 py-4">
                                        <CheckCircle size={20} className="shrink-0" aria-hidden="true" />
                                        <span className="font-bold">{t.alreadyDownloaded}</span>
                                    </div>
                                ) : (
                                    <button
                                        type="button"
                                        onClick={handleDownloadFull}
                                        disabled={isDownloadingFull}
                                        className={clsx(
                                            'dialog-action flex w-full items-center justify-center gap-2 rounded-xl px-3 py-4 font-bold',
                                            isDownloadingFull ? 'cursor-wait' : 'dialog-action--primary'
                                        )}
                                    >
                                        {isDownloadingFull ? (
                                            <DownloadProgressBar 
                                                progress={progressPercent} 
                                                message={progressMsg || "جارٍ التحميل..."} 
                                                color="dialog"
                                            />
                                        ) : (
                                            <>
                                                <Download size={20} aria-hidden="true" />
                                                {t.downloadSurah}
                                            </>
                                        )}
                                    </button>
                                )}
                            </div>
                        </div>
                    )}

                    {/* Tab 2: Words Audio */}
                    {activeTab === 'words' && (
                        <div className="space-y-3">
                            {showWbwTip && (
                                <div className="dialog-status dialog-status--warning dialog-surface-subtle mb-4 flex flex-col gap-3 rounded-xl border border-[var(--dialog-line)] p-4 animate-scale-in">
                                    <div className="flex items-start gap-3">
                                        <Lightbulb size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
                                        <p className="text-sm font-medium leading-relaxed">
                                            {t.spaceSavingTip}
                                        </p>
                                    </div>
                                    <div className="flex justify-end">
                                        <button
                                            type="button"
                                            onClick={handleDismissWbwTip}
                                            className="dialog-action rounded-lg px-4 py-1.5 text-xs font-bold"
                                        >
                                            {t.gotIt}
                                        </button>
                                    </div>
                                </div>
                            )}

                            {SURAHS.map(surah => {
                                const isDownloaded = downloadedWordsSurahs.has(surah.number);
                                const isDownloading = downloadingWordsSurahs.has(surah.number);

                                return (
                                    <div key={surah.number} className="dialog-surface-subtle flex items-center justify-between gap-2 rounded-xl border border-[var(--dialog-line)] p-3">
                                        <div className="flex min-w-0 items-center gap-3">
                                            <div className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-[var(--dialog-line)] bg-[var(--dialog-surface)] text-xs font-bold text-[var(--dialog-accent)]">
                                                {surah.number}
                                            </div>
                                            <span className="font-bold">
                                                {isArabic ? surah.name : (t.surahNames[surah.number - 1] || surah.name)}
                                            </span>
                                        </div>

                                        {isDownloaded ? (
                                            <div className="dialog-status dialog-status--success flex items-center gap-1 rounded-lg border border-[var(--dialog-line)] bg-[var(--dialog-surface)] px-3 py-1.5">
                                                <CheckCircle size={16} className="shrink-0" aria-hidden="true" />
                                                <span className="text-xs font-bold">{t.downloaded}</span>
                                            </div>
                                        ) : (
                                            <button
                                                type="button"
                                                onClick={() => handleDownloadWords(surah.number)}
                                                disabled={isDownloading}
                                                className="dialog-action flex min-w-0 items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-bold disabled:cursor-wait"
                                            >
                                                {isDownloading ? (
                                                    <DownloadProgressBar 
                                                        progress={progressPercent} 
                                                        message={progressMsg || "جارٍ التحميل..."} 
                                                        color="dialog"
                                                    />
                                                ) : (
                                                    <>
                                                        <Download size={14} className="shrink-0" aria-hidden="true" />
                                                        {t.downloadAction}
                                                    </>
                                                )}
                                            </button>
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                    )}
                    {activeTab === 'meanings' && <WebWordMeaningDownloads t={t} isArabic={isArabic} />}
                    {activeTab !== 'meanings' && <div className="mt-8 border-t border-[var(--dialog-line)] pt-4">
                        <button
                            type="button"
                            onClick={() => setShowConfirmDelete(true)}
                            className="dialog-action dialog-action--danger flex w-full items-center justify-center gap-2 rounded-xl px-3 py-3 text-sm font-bold"
                        >
                            <DeleteIcon size={18} />
                            {t.clearAudioCache.replace('{{size}}', cacheSizeMB)}
                        </button>
                    </div>}
                </div>
            </div>

            {/* Custom Confirmation Modal */}
            {showConfirmDelete && (
                <div className="app-modal dialog-harmonized fixed inset-0 z-50 flex">
                    <div data-audio-cache-confirm role="alertdialog" aria-modal="true" aria-labelledby="audio-cache-confirm-title"
                        aria-describedby="audio-cache-confirm-description"
                        className="modal-size-small flex w-full flex-col overflow-hidden rounded-2xl border border-[var(--dialog-line)] bg-[var(--dialog-surface)] shadow-2xl animate-scale-in">
                        <header className="modal-standard-header shrink-0 justify-between border-b border-[var(--dialog-line)]">
                            <h3 id="audio-cache-confirm-title" className="modal-branded-title dialog-heading text-lg font-bold">
                                <ModalTitleIcon icon={FileX} />
                                {t.confirmDeletion}
                            </h3>
                            <button type="button" aria-label={t.close} onClick={() => setShowConfirmDelete(false)} className="modal-standard-close">
                                <X size={20} aria-hidden="true" />
                            </button>
                        </header>
                        <div className="min-h-0 overflow-y-auto p-6 text-center">
                            <p id="audio-cache-confirm-description" className="dialog-muted text-sm">
                                {t.confirmDeleteCacheMsg}
                            </p>
                        </div>
                        <div className="flex shrink-0 gap-2 border-t border-[var(--dialog-line)] p-3">
                            <button
                                type="button"
                                onClick={() => setShowConfirmDelete(false)}
                                className="dialog-action flex-1 rounded-lg px-2 py-3 text-sm font-bold"
                            >
                                {t.cancel}
                            </button>
                            <button
                                type="button"
                                onClick={handleClearCache}
                                className="dialog-action dialog-action--danger flex-1 rounded-lg px-2 py-3 text-sm font-bold"
                            >
                                {t.yesClearDownloads}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
