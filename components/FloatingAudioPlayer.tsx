import React, { useState, useEffect } from 'react';
import { 
    Play, Pause, X, Loader2,
    Settings as SettingsIcon, 
    Square, SkipBack, SkipForward, 
    Repeat, Gauge 
} from 'lucide-react';
import { useReciters } from '../hooks/useReciters';
import { Language, translations } from '../i18n/translations';
import clsx from 'clsx';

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
    onStop,
    onNext,
    onPrevious,
    playbackRate,
    ayahRepetitions,
    onToggleRepeat,
    onToggleSpeed,
    currentContext,
    isUiVisible,
    consolidatedControls = false
}: FloatingAudioPlayerProps) {
    const { reciters, loading } = useReciters();
    const t = translations[currentLanguage] || translations.ar;
    const isRTL = t.dir === 'rtl';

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
    const playerHidden = !isUiVisible && isPlaying && !isPaused;
    const reciter = reciters.find(r => r.id === selectedReciterId);
    const reciterName = reciter ? t.reciters?.[reciter.id] || reciter.name : '';
    const playerContext = [reciterName, currentContext].filter(Boolean).join(' • ');
    const compactButton = 'flex h-11 min-w-0 items-center justify-center rounded-md hover:bg-[var(--bg-secondary)]';
    const compactClose = `${compactButton} text-red-600 hover:text-red-700`;
    const compactPlay = consolidatedControls && (
        <button type="button" onClick={onTogglePlay} aria-label={t.ayahRecitation} aria-pressed={isPlaying && !isPaused} className={compactButton}>
            <span data-audio-play-disc className="grid size-8 place-items-center rounded-full bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-200">
                {isPlaying && !isPaused ? <Pause size={15} fill="currentColor" /> : <Play size={15} fill="currentColor" />}
            </span>
        </button>
    );

    return (
        <div 
            id="tour-audio-player"
            dir={consolidatedControls ? t.dir : undefined}
            data-consolidated-controls={consolidatedControls || undefined}
            aria-hidden={(consolidatedControls && playerHidden) || undefined}
            inert={(consolidatedControls && playerHidden) || undefined}
            style={consolidatedControls
                ? { bottom: 'calc(8px + max(env(safe-area-inset-bottom, 0px), var(--android-navigation-bar-height, 0px)))' }
                : !isSticky ? { bottom: `calc(${bottomClearance}px + var(--android-navigation-bar-height, 0px))` } : undefined}
            className={clsx(
                "fixed z-[1000] flex items-center shadow-2xl overflow-hidden",
                consolidatedControls ? [
                    "left-1/2 -translate-x-1/2 w-[calc(100%_-_16px)] max-w-[26rem] rounded-xl border border-[var(--border-primary)] bg-[var(--bg-card)] px-1.5 py-1 text-[var(--text-primary)] transition-[transform,opacity] duration-150 motion-reduce:transition-none",
                    playerHidden ? "pointer-events-none translate-y-[200%] opacity-0" : "pointer-events-auto translate-y-0 opacity-100"
                ] : [
                    "pointer-events-auto transition-all duration-700 ease-in-out",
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
                ? (showControls ? 'w-full min-w-0' : 'grid w-full grid-cols-[44px_minmax(0,1fr)_44px_44px] items-center')
                : clsx("flex items-center gap-3 w-full justify-between", isRTL ? "flex-row-reverse" : "flex-row")}>
                
                {showControls ? (
                    /* --- FULL CONTROL BAR VIEW --- */
                    <div className="flex flex-col gap-1 w-full min-w-0">
                        {/* Context info (Reciter • Surah Name - Ayah Number) */}
                        {(currentContext || (consolidatedControls && reciterName)) && (
                            <div
                                className={consolidatedControls
                                    ? 'truncate px-1.5 text-center text-xs text-[var(--text-primary)]'
                                    : 'text-[10px] text-amber-500/80 font-bold px-2 text-center uppercase tracking-wider w-full overflow-hidden text-ellipsis whitespace-nowrap'}
                                title={playerContext}
                            >
                                {consolidatedControls && reciterName ? <><strong>{reciterName}</strong>{currentContext && ` • ${currentContext}`}</> : playerContext}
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
                            className="flex-shrink-0 w-9 h-9 md:w-11 md:h-11 bg-amber-500 hover:bg-amber-600 text-white rounded-full flex items-center justify-center transition-transform hover:scale-105 active:scale-95 shadow-md"
                        >
                            <Play fill="currentColor" size={18} md:size={22} className={isRTL ? "mr-0.5" : "ml-0.5 md:ml-1"} />
                        </button>}

                        <div className={consolidatedControls ? 'min-w-0 flex items-center px-1' : 'flex-1 min-w-[140px] md:min-w-[180px] flex items-center px-1'}>
                            {loading ? (
                                <div className="flex items-center gap-2 text-xs md:text-sm text-gray-500">
                                    <Loader2 className="animate-spin" size={14} md:size={16} />
                                    <span>{t.loading}</span>
                                </div>
                            ) : (
                                <select
                                    aria-label={t.selectReciter}
                                    value={selectedReciterId}
                                    onChange={(e) => onSelectReciter(e.target.value)}
                                    className={clsx(
                                        "w-full bg-[var(--bg-secondary)] border border-[var(--border-primary)] outline-none focus:ring-1 focus:ring-amber-500 rounded-xl py-1.5 px-2 text-xs font-semibold text-[var(--text-primary)] appearance-none cursor-pointer",
                                        consolidatedControls ? 'truncate' : 'md:py-2 md:px-3 md:text-sm',
                                        isRTL ? "text-right" : "text-left"
                                    )}
                                    style={{
                                        backgroundImage: `url("data:image/svg+xml,%3csvg xmlns='http://www.w3.org/2000/svg' fill='none' viewBox='0 0 20 20'%3e%3cpath stroke='%23f59e0b' stroke-linecap='round' stroke-linejoin='round' stroke-width='1.5' d='M6 8l4 4 4-4'/%3e%3c/svg%3e")`,
                                        backgroundPosition: isRTL ? 'left 0.5rem center' : 'right 0.5rem center',
                                        backgroundRepeat: 'no-repeat',
                                        backgroundSize: '1.2em 1.2em',
                                        paddingRight: !isRTL ? '1.5rem md:2rem' : '0.5rem',
                                        paddingLeft: isRTL ? '1.5rem md:2rem' : '0.5rem'
                                    }}
                                >
                                    {reciters.map(r => (
                                        <option key={r.id} value={r.id} className="bg-slate-800 text-white text-xs md:text-sm" disabled={r.disabled}>
                                            {t.reciters && t.reciters[r.id] ? t.reciters[r.id] : r.name}
                                        </option>
                                    ))}
                                </select>
                            )}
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
