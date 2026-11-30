import React, { useState, useEffect } from 'react';
import { 
    Play, Pause, X, Loader2,
    Settings as SettingsIcon, 
    Square, SkipBack, SkipForward, 
    Repeat, Gauge
} from 'lucide-react';
import { useReciters } from '../hooks/useReciters';
import type { Reciter } from '../hooks/useReciters';
import { Language, translations } from '../i18n/translations';
import { personalRecitationText } from '../i18n/personalRecitationText';
import { isLocalReciter, listLocalReciters, OWN_RECITER_ID, subscribeLocalRecitations } from '../services/personalRecitations';
import type { LocalReciter } from '../services/personalRecitations';
import clsx from 'clsx';
import './floatingAudioPlayer.css';

interface FloatingAudioPlayerProps {
    isOpen: boolean;
    onClose: () => void;
    currentLanguage: Language;
    selectedReciterId: string;
    onSelectReciter: (id: string) => void;
    isPlaying: boolean;
    isPaused: boolean;
    onTogglePlay: () => void;
    onOpenSettings: () => void;
    onOpenReciterSurahs?: (reader: LocalReciter) => void;
    onStop: () => void;
    onNext: () => void;
    onPrevious: () => void;
    playbackRate: number;
    groupRepetitions: number;
    ayahRepetitions: number;
    onToggleRepeat: () => void;
    onToggleSpeed: () => void;
    currentContext?: string; // e.g. "سورة البقرة - آية 1"
    isUiVisible: boolean;
    consolidatedControls?: boolean;
    onInteraction?: () => void;
}

export default function FloatingAudioPlayer({
    isOpen,
    onClose,
    currentLanguage,
    selectedReciterId,
    onSelectReciter,
    isPlaying,
    isPaused,
    onTogglePlay,
    onOpenSettings,
    onOpenReciterSurahs,
    onStop,
    onNext,
    onPrevious,
    playbackRate,
    ayahRepetitions,
    onToggleRepeat,
    onToggleSpeed,
    currentContext,
    isUiVisible,
    consolidatedControls = false,
    onInteraction
}: FloatingAudioPlayerProps) {
    const { reciters, loading } = useReciters();
    const [localReciters, setLocalReciters] = useState<LocalReciter[]>([]);
    const t = translations[currentLanguage] || translations.ar;
    const recordingText = personalRecitationText(currentLanguage);
    const isRTL = t.dir === 'rtl';

    useEffect(() => {
        if (!isOpen) return;
        let revision = 0;
        const refresh = () => {
            const request = ++revision;
            void listLocalReciters().then(readers => {
                if (request === revision) setLocalReciters(readers);
            }).catch(error => {
                if (request === revision) console.warn('Could not read saved reciters', error);
            });
        };
        const unsubscribe = subscribeLocalRecitations(refresh);
        refresh();
        return () => {
            revision++;
            unsubscribe();
        };
    }, [isOpen]);

    const ownReader = { id: OWN_RECITER_ID, name: recordingText.ownReader };
    const allReciters: Reciter[] = [
        ownReader,
        ...localReciters.filter(reader => reader.id !== OWN_RECITER_ID),
        ...reciters,
    ];
    const getReciterName = (reader: Reciter) => isLocalReciter(reader.id) ? reader.name : t.reciters?.[reader.id] || reader.name;

    // State for sticky behavior
    const [isSticky, setIsSticky] = useState(false);
    const [bottomClearance, setBottomClearance] = useState(110);
    useEffect(() => {
        if (!isOpen || consolidatedControls) return;
        const navigation=document.getElementById('navigation-bar');
        const measure=()=>setBottomClearance(window.innerWidth>=1024 ? 56 : (navigation?.offsetHeight || 74)+20);
        measure();
        const observer=new ResizeObserver(measure);
        if(navigation)observer.observe(navigation);
        window.addEventListener('resize',measure);
        return()=>{observer.disconnect();window.removeEventListener('resize',measure)};
    }, [isOpen, consolidatedControls]);

    useEffect(() => {
        if (consolidatedControls) return;
        const handleScroll = () => {
            if (window.scrollY > 150) {
                setIsSticky(true);
            } else {
                setIsSticky(false);
            }
        };

        window.addEventListener('scroll', handleScroll, { passive: true });
        return () => window.removeEventListener('scroll', handleScroll);
    }, [consolidatedControls]);

    if (!isOpen) return null;

    const showControls = isPlaying;
    const playerHidden = !isUiVisible && (consolidatedControls || (isPlaying && !isPaused));
    const reciter = allReciters.find(reader => reader.id === selectedReciterId);
    const reciterName = reciter ? getReciterName(reciter) : '';
    const playerContext = [reciterName, currentContext].filter(Boolean).join(' • ');
    const isOwnReader = selectedReciterId === OWN_RECITER_ID;
    const recordedReader = isOwnReader
        ? ownReader
        : localReciters.find(reader => reader.id === selectedReciterId);
    const readerSurahsButton = recordedReader && onOpenReciterSurahs && (
        <button
            type="button"
            aria-haspopup="dialog"
            data-reader-surahs-shortcut
            tabIndex={playerHidden ? -1 : undefined}
            className="recitation-surahs-shortcut"
            onClick={() => onOpenReciterSurahs(recordedReader)}
        >
            {isOwnReader ? recordingText.ownRecordedSurahs : recordingText.readerSurahs}
        </button>
    );
    const compactButton = 'flex h-11 min-w-0 items-center justify-center rounded-xl hover:bg-[var(--bg-secondary)]';
    const compactClose = `${compactButton} text-red-600 hover:text-red-700`;
    const compactPlay = consolidatedControls && (
        <button type="button" onClick={onTogglePlay} aria-label={t.ayahRecitation} aria-pressed={isPlaying && !isPaused} className={compactButton}>
            <span data-audio-play-disc className="recitation-play-disc">
                {isPlaying && !isPaused ? <Pause size={15} fill="currentColor" /> : <Play size={15} fill="currentColor" />}
            </span>
        </button>
    );

    return (
        <div 
            id="tour-audio-player"
            dir={consolidatedControls ? t.dir : undefined}
            data-consolidated-controls={consolidatedControls || undefined}
            data-audio-visible={consolidatedControls ? !playerHidden : undefined}
            aria-hidden={(consolidatedControls && playerHidden) || undefined}
            inert={(consolidatedControls && playerHidden) || undefined}
            onClick={consolidatedControls ? onInteraction : undefined}
            style={!consolidatedControls && !isSticky
                ? { bottom: `calc(${bottomClearance}px + var(--android-navigation-bar-height, 0px))` } : undefined}
            className={clsx(
                "fixed z-[1000] flex items-center overflow-hidden",
                consolidatedControls ? 'recitation-dock' : [
                    "pointer-events-auto shadow-2xl transition-all duration-700 ease-in-out",
                    isSticky
                        ? "top-0 left-0 right-0 w-full rounded-none px-4 py-3 bg-[var(--bg-card)]/95 backdrop-blur-md border-b border-[var(--border-primary)]"
                        : "bottom-[85px] md:bottom-10 left-1/2 -translate-x-1/2 w-auto max-w-[calc(100vw-24px)] md:max-w-[95vw] rounded-2xl px-2 py-1.5 md:px-3 md:py-2 bg-[var(--bg-card)] border border-[var(--border-primary)]",
                    playerHidden ? (isSticky ? "-translate-y-full opacity-0" : "translate-y-[200%] opacity-0") : "translate-y-0 opacity-100",
                    isRTL ? "flex-row-reverse" : "flex-row",
                    showControls ? "min-w-[320px]" : "min-w-[280px]"
                ]
            )}
        >
            <div className={consolidatedControls
                ? clsx('recitation-dock-content', !showControls && 'recitation-dock-setup')
                : clsx('flex items-center w-full justify-between gap-3', isRTL ? 'flex-row-reverse' : 'flex-row')}>
                
                {showControls ? (
                    /* --- FULL CONTROL BAR VIEW --- */
                    <div className="flex flex-col gap-1 w-full min-w-0">
                        {/* Context info (Reciter • Surah Name - Ayah Number) */}
                        {(currentContext || ((consolidatedControls || readerSurahsButton) && reciterName)) && (
                            <div className={readerSurahsButton ? 'flex items-center gap-2' : undefined}
                                dir={readerSurahsButton ? t.dir : undefined}>
                                <div
                                    className={clsx(readerSurahsButton && 'min-w-0 flex-1', consolidatedControls
                                        ? 'recitation-dock-context truncate text-center text-xs'
                                        : 'text-[10px] text-amber-500/80 font-bold px-2 text-center uppercase tracking-wider w-full overflow-hidden text-ellipsis whitespace-nowrap')}
                                    title={playerContext}
                                >
                                    {consolidatedControls && reciterName ? <><strong>{reciterName}</strong>{currentContext && ` · ${currentContext}`}</> : playerContext}
                                </div>
                                {readerSurahsButton}
                            </div>
                        )}
                        <div className={consolidatedControls
                            ? 'grid w-full grid-cols-8 items-center'
                            : clsx("flex items-center gap-1.5 md:gap-4 w-full justify-center py-0.5 md:py-1", isRTL ? "flex-row-reverse" : "flex-row")}>

                        {/* Stop Button */}
                        <button onClick={onStop} className={consolidatedControls ? compactButton : 'p-1.5 md:p-2 text-[var(--text-primary)] opacity-60 hover:opacity-100 transition-colors'} title={t.stop}>
                            <Square size={16} md:size={18} fill="currentColor" />
                        </button>

                        {/* Previous Button */}
                        <button onClick={onPrevious} className={consolidatedControls ? compactButton : 'p-1.5 md:p-2 text-[var(--text-primary)] opacity-60 hover:opacity-100 transition-colors'} title={t.previous}>
                            <SkipBack size={18} md:size={20} fill="currentColor" />
                        </button>

                        {/* Play/Pause Button */}
                        {consolidatedControls ? compactPlay : <button
                            onClick={onTogglePlay}
                            className="w-8 h-8 md:w-10 md:h-10 bg-amber-500 hover:bg-amber-600 text-white rounded-full flex items-center justify-center transition-transform active:scale-90 shadow-lg"
                        >
                            {isPlaying && !isPaused ? <Pause fill="currentColor" size={16} md:size={20} /> : <Play fill="currentColor" size={16} md:size={20} className="ml-0.5 md:ml-1" />}
                        </button>}

                        {/* Next Button */}
                        <button onClick={onNext} className={consolidatedControls ? compactButton : 'p-1.5 md:p-2 text-[var(--text-primary)] opacity-60 hover:opacity-100 transition-colors'} title={t.next}>
                            <SkipForward size={18} md:size={20} fill="currentColor" />
                        </button>

                        {/* Repeat Status Button */}
                        <button 
                            onClick={onToggleRepeat}
                            className={consolidatedControls ? `${compactButton} gap-0.5 text-[11px]` : 'flex items-center gap-0.5 md:gap-1 px-1.5 py-0.5 md:px-2 md:py-1 rounded-lg bg-[var(--bg-secondary)] border border-[var(--border-primary)] text-[9px] md:text-[10px] font-bold text-[var(--text-primary)] opacity-40 hover:bg-[var(--bg-primary)] hover:opacity-100 transition-all active:scale-95'}
                            aria-label={consolidatedControls ? `${t.repeatMode} ${ayahRepetitions === -1 ? '∞' : ayahRepetitions}` : undefined}
                            title={t.repeatMode}
                        >
                            <Repeat size={10} md:size={12} />
                            <span>{ayahRepetitions === -1 ? '∞' : ayahRepetitions}</span>
                        </button>

                        {/* Speed Status Button */}
                        <button 
                            onClick={onToggleSpeed}
                            className={consolidatedControls ? `${compactButton} text-[11px]` : 'flex items-center gap-0.5 md:gap-1 px-1.5 py-0.5 md:px-2 md:py-1 rounded-lg bg-[var(--bg-secondary)] border border-[var(--border-primary)] text-[9px] md:text-[10px] font-bold text-cyan-400 hover:bg-cyan-400/10 transition-all active:scale-95'}
                            aria-label={consolidatedControls ? `${t.playbackSpeed} ${playbackRate}x` : undefined}
                            title={t.playbackSpeed}
                        >
                            {!consolidatedControls && <Gauge size={10} md:size={12} />}
                            {consolidatedControls ? <bdi>{playbackRate}x</bdi> : <span>{playbackRate}x</span>}
                        </button>

                        {/* Settings Button */}
                        <button onClick={onOpenSettings} aria-label={t.recitationSettings} title={t.recitationSettings} className={consolidatedControls ? compactButton : 'p-1.5 md:p-2 text-[var(--text-primary)] opacity-40 hover:opacity-100 transition-colors'}>
                            <SettingsIcon size={16} md:size={18} />
                        </button>

                        {/* Close Button */}
                        <button onClick={onClose} aria-label={t.close} title={t.close} className={consolidatedControls ? compactClose : 'p-1.5 md:p-2 min-w-9 min-h-9 text-red-600 hover:text-red-700 transition-colors border-l border-[var(--border-primary)] ml-1 md:ml-2'}>
                            <X size={consolidatedControls ? 17 : 20} strokeWidth={2.5} />
                        </button>
                    </div>
                </div>
                ) : (
                    /* --- SELECTION MODE VIEW (Current Look) --- */
                    <>
                        {consolidatedControls ? compactPlay : <button
                            onClick={onTogglePlay}
                            aria-label={t.playAyah}
                            className="flex-shrink-0 w-9 h-9 md:w-11 md:h-11 bg-amber-500 hover:bg-amber-600 text-white rounded-full flex items-center justify-center transition-transform hover:scale-105 active:scale-95 shadow-md"
                        >
                            <Play fill="currentColor" size={18} md:size={22} className={isRTL ? "mr-0.5" : "ml-0.5 md:ml-1"} />
                        </button>}

                        <div dir={readerSurahsButton ? t.dir : undefined} className={clsx(
                            'flex items-center px-1',
                            readerSurahsButton && 'recitation-reciter-choice--with-surahs',
                            consolidatedControls ? 'min-w-0' : readerSurahsButton ? 'min-w-0 flex-1' : 'flex-1 min-w-[140px] md:min-w-[180px]',
                        )}>
                            {loading ? (
                                <div className="flex items-center gap-2 text-xs md:text-sm text-gray-500">
                                    <Loader2 className="animate-spin" size={14} md:size={16} />
                                    <span>{t.loading}</span>
                                </div>
                            ) : (
                                <select
                                    aria-label={t.selectReciter}
                                    title={readerSurahsButton ? reciterName : undefined}
                                    value={selectedReciterId}
                                    onChange={(e) => {
                                        onSelectReciter(e.target.value);
                                        if (consolidatedControls) onInteraction?.();
                                    }}
                                    className={clsx(
                                        "w-full bg-[var(--bg-secondary)] border border-[var(--border-primary)] outline-none focus:ring-1 focus:ring-amber-500 rounded-xl py-1.5 px-2 text-xs font-semibold text-[var(--text-primary)] appearance-none cursor-pointer",
                                        (consolidatedControls || readerSurahsButton) && 'recitation-reciter-select truncate',
                                        !consolidatedControls && 'md:py-2 md:px-3 md:text-sm',
                                        isRTL ? "text-right" : "text-left"
                                    )}
                                    style={{
                                        backgroundImage: `url("data:image/svg+xml,%3csvg xmlns='http://www.w3.org/2000/svg' fill='none' viewBox='0 0 20 20'%3e%3cpath stroke='%23f59e0b' stroke-linecap='round' stroke-linejoin='round' stroke-width='1.5' d='M6 8l4 4 4-4'/%3e%3c/svg%3e")`,
                                        backgroundPosition: isRTL ? 'left 0.5rem center' : 'right 0.5rem center',
                                        backgroundRepeat: 'no-repeat',
                                        backgroundSize: '1.2em 1.2em',
                                        paddingRight: consolidatedControls || readerSurahsButton ? undefined : (!isRTL ? '1.5rem md:2rem' : '0.5rem'),
                                        paddingLeft: consolidatedControls || readerSurahsButton ? undefined : (isRTL ? '1.5rem md:2rem' : '0.5rem')
                                    }}
                                >
                                    {allReciters.map(reader => (
                                        <option
                                            key={reader.id}
                                            value={reader.id}
                                            className="bg-slate-800 text-white text-xs md:text-sm"
                                            disabled={reader.disabled}
                                        >
                                            {getReciterName(reader)}
                                        </option>
                                    ))}
                                </select>
                            )}
                            {readerSurahsButton}
                        </div>

                        <button onClick={onOpenSettings} aria-label={t.recitationSettings} title={t.recitationSettings} className={consolidatedControls ? compactButton : 'p-1.5 md:p-2 text-amber-500 hover:bg-white/5 rounded-full transition-colors'}>
                            <SettingsIcon size={18} md:size={20} />
                        </button>

                        <button onClick={onClose} aria-label={t.close} title={t.close} className={consolidatedControls ? compactClose : 'p-1.5 md:p-2 min-w-9 min-h-9 text-red-600 hover:text-red-700 transition-colors'}>
                            <X size={consolidatedControls ? 17 : 22} strokeWidth={2.5} />
                        </button>
                    </>
                )}
            </div>
        </div>
    );
}
