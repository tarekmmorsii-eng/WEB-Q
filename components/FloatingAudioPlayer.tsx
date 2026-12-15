import React, { useState, useEffect } from 'react';
import { 
    Play, Pause, X, Loader2,
    Settings as SettingsIcon, 
    Square, SkipBack, SkipForward, 
    Repeat, Gauge 
} from 'lucide-react';
import { useReciters, type Reciter } from '../hooks/useReciters';
import { personalRecitationText } from '../i18n/personalRecitationText';
import { isLocalReciter, listLocalReciters, OWN_RECITER_ID, subscribeLocalRecitations, type LocalReciter } from '../services/personalRecitations';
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
    onOpenReciterSurahs: (reader: LocalReciter) => void;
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
    embedded?: boolean;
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
    embedded = false,
}: FloatingAudioPlayerProps) {
    const { reciters, loading } = useReciters();
    const [savedReaders, setSavedReaders] = useState<LocalReciter[]>([]);
    const recordingText = personalRecitationText(currentLanguage);

    useEffect(() => {
        if (!isOpen) return;
        let revision = 0;
        const refresh = () => {
            const request = ++revision;
            void listLocalReciters().then(readers => {
                if (request === revision) setSavedReaders(readers);
            }).catch(error => {
                if (request === revision) console.warn('Could not load saved reciters', error);
            });
        };
        const unsubscribe = subscribeLocalRecitations(refresh);
        refresh();
        return () => {
            revision++;
            unsubscribe();
        };
    }, [isOpen]);
    const t = translations[currentLanguage] || translations.ar;
    const isRTL = t.dir === 'rtl';

    // State for sticky behavior
    const [isSticky, setIsSticky] = useState(false);
    const [bottomClearance, setBottomClearance] = useState(110);
    useEffect(() => {
        if(!isOpen || embedded)return;
        const navigation=document.getElementById('navigation-bar');
        const measure=()=>setBottomClearance(window.innerWidth>=1024 ? 56 : (navigation?.offsetHeight || 74)+20);
        measure();
        const observer=new ResizeObserver(measure);
        if(navigation)observer.observe(navigation);
        window.addEventListener('resize',measure);
        return()=>{observer.disconnect();window.removeEventListener('resize',measure)};
    },[isOpen, embedded]);

    useEffect(() => {
        if (embedded) return;
        const handleScroll = () => {
            if (window.scrollY > 150) {
                setIsSticky(true);
            } else {
                setIsSticky(false);
            }
        };

        window.addEventListener('scroll', handleScroll, { passive: true });
        return () => window.removeEventListener('scroll', handleScroll);
    }, [embedded]);

    if (!isOpen) return null;

    // The user wants to see controls only when active
    const showControls = isPlaying;
    const ownReader = { id: OWN_RECITER_ID, name: recordingText.ownReader };
    const localReaders = [ownReader, ...savedReaders];
    const allReaders: Reciter[] = [...localReaders, ...reciters];
    const readerName = (reader: Reciter) => isLocalReciter(reader.id) ? reader.name : t.reciters?.[reader.id] || reader.name;
    const localReader = localReaders.find(reader => reader.id === selectedReciterId);
    const recordedSurahs = localReader && (
        <button type="button" aria-haspopup="dialog" data-reader-surahs-shortcut
            className="min-h-10 max-w-[56%] rounded-lg border border-[var(--border-primary)] bg-[var(--bg-secondary)] px-2 text-xs font-semibold leading-tight hover:bg-[var(--bg-primary)]"
            onClick={() => onOpenReciterSurahs(localReader)}>
            {localReader.id === OWN_RECITER_ID ? recordingText.ownRecordedSurahs : recordingText.readerSurahs}
        </button>
    );

    return (
        <div 
            id="tour-audio-player"
            data-selected-reciter={selectedReciterId}
            data-shelf-embedded-player={embedded || undefined}
            style={!embedded && !isSticky ? {bottom:`calc(${bottomClearance}px + var(--android-navigation-bar-height, 0px))`} : undefined}
            className={clsx(
                "flex items-center pointer-events-auto overflow-hidden",
                embedded ? "shelf-audio-player min-w-0 w-full shrink-0 rounded-xl px-2 py-1.5 md:px-3 md:py-2 bg-[var(--bg-card)] border border-[var(--border-primary)]"
                    : [
                        "fixed z-[1000] transition-all duration-700 ease-in-out shadow-2xl",
                        isSticky
                            ? "top-0 left-0 right-0 w-full rounded-none px-4 py-3 bg-[var(--bg-card)]/95 backdrop-blur-md border-b border-[var(--border-primary)]"
                            : "bottom-[85px] md:bottom-10 left-1/2 -translate-x-1/2 w-auto max-w-[calc(100vw-24px)] md:max-w-[95vw] rounded-2xl px-2 py-1.5 md:px-3 md:py-2 bg-[var(--bg-card)] border border-[var(--border-primary)]",
                        (!isUiVisible && isPlaying && !isPaused)
                            ? (isSticky ? "-translate-y-full opacity-0" : "translate-y-[200%] opacity-0")
                            : "translate-y-0 opacity-100",
                        showControls ? "min-w-[320px]" : "min-w-[280px]",
                    ],
                isRTL ? "flex-row-reverse" : "flex-row",
            )}
        >
            <div className={clsx("flex items-center gap-3 w-full justify-between", isRTL ? "flex-row-reverse" : "flex-row")}>
                
                {showControls ? (
                    /* --- FULL CONTROL BAR VIEW --- */
                    <div className="flex flex-col gap-1 w-full min-w-0">
                        {/* Context info (Reciter • Surah Name - Ayah Number) */}
                        {(currentContext || localReader) && (
                            <div className="flex min-w-0 items-center justify-center gap-2" dir={t.dir}>
                                <div data-recitation-context className="min-w-0 truncate px-1 text-center text-xs text-[var(--text-secondary)]">
                                    {localReader && <><bdi>{localReader.name}</bdi>{currentContext && ' · '}</>}
                                    {currentContext}
                                </div>
                                {recordedSurahs}
                            </div>
                        )}
                    <div className={clsx("shelf-playback-controls flex items-center gap-1.5 md:gap-4 w-full justify-center py-0.5 md:py-1", isRTL ? "flex-row-reverse" : "flex-row")}>

                        {/* Stop Button */}
                        <button onClick={onStop} className="p-1.5 md:p-2 text-[var(--text-primary)] opacity-60 hover:opacity-100 transition-colors" title={t.stop}>
                            <Square size={16} fill="currentColor" />
                        </button>

                        {/* Previous Button */}
                        <button onClick={onPrevious} className="p-1.5 md:p-2 text-[var(--text-primary)] opacity-60 hover:opacity-100 transition-colors" title={t.previous}>
                            <SkipBack size={18} fill="currentColor" />
                        </button>

                        {/* Play/Pause Button */}
                        <button
                            onClick={onTogglePlay}
                            aria-label={t.playAyah}
                            aria-pressed={!isPaused}
                            className="shelf-playback-toggle w-8 h-8 md:w-10 md:h-10 bg-amber-500 hover:bg-amber-600 text-white rounded-full flex items-center justify-center transition-transform active:scale-90 shadow-lg"
                        >
                            {isPlaying && !isPaused ? <Pause fill="currentColor" size={16} /> : <Play fill="currentColor" size={16} className="ml-0.5 md:ml-1" />}
                        </button>

                        {/* Next Button */}
                        <button onClick={onNext} className="p-1.5 md:p-2 text-[var(--text-primary)] opacity-60 hover:opacity-100 transition-colors" title={t.next}>
                            <SkipForward size={18} fill="currentColor" />
                        </button>

                        {/* Repeat Status Button */}
                        <button 
                            onClick={onToggleRepeat}
                            dir={t.dir}
                            className="shelf-playback-value flex items-center gap-0.5 md:gap-1 px-1.5 py-0.5 md:px-2 md:py-1 rounded-lg bg-[var(--bg-secondary)] border border-[var(--border-primary)] text-[9px] md:text-[10px] font-bold text-[var(--text-primary)] opacity-40 hover:bg-[var(--bg-primary)] hover:opacity-100 transition-all active:scale-95"
                            title={t.repeatMode}
                        >
                            <Repeat size={10} />
                            <span>{ayahRepetitions === -1 ? '∞' : ayahRepetitions}</span>
                        </button>

                        {/* Speed Status Button */}
                        <button 
                            onClick={onToggleSpeed}
                            dir={t.dir}
                            className="shelf-playback-value flex items-center gap-0.5 md:gap-1 px-1.5 py-0.5 md:px-2 md:py-1 rounded-lg bg-[var(--bg-secondary)] border border-[var(--border-primary)] text-[9px] md:text-[10px] font-bold text-cyan-400 hover:bg-cyan-400/10 transition-all active:scale-95"
                            title={t.playbackSpeed}
                        >
                            <Gauge size={10} />
                            <span>{playbackRate}x</span>
                        </button>

                        {/* Settings Button */}
                        <button onClick={onOpenSettings} aria-label={t.recitationSettings} className="p-1.5 md:p-2 text-[var(--text-primary)] opacity-40 hover:opacity-100 transition-colors">
                            <SettingsIcon size={16} />
                        </button>

                        {/* Close Button */}
                        <button onClick={onClose} aria-label={t.close} title={t.close} className="shelf-playback-close p-1.5 md:p-2 min-w-9 min-h-9 text-red-600 hover:text-red-700 transition-colors border-l border-[var(--border-primary)] ml-1 md:ml-2">
                            <X size={20} strokeWidth={2.5} />
                        </button>
                    </div>
                </div>
                ) : (
                    /* --- SELECTION MODE VIEW (Current Look) --- */
                    <>
                        <button
                            onClick={onTogglePlay}
                            aria-label={t.playAyah}
                            className="flex-shrink-0 w-9 h-9 md:w-11 md:h-11 bg-amber-500 hover:bg-amber-600 text-white rounded-full flex items-center justify-center transition-transform hover:scale-105 active:scale-95 shadow-md"
                        >
                            <Play fill="currentColor" size={18} className={isRTL ? "mr-0.5" : "ml-0.5 md:ml-1"} />
                        </button>

                        <div dir={recordedSurahs ? t.dir : undefined} className={clsx('shelf-reciter-select flex flex-1 items-center gap-1 px-1',
                            recordedSurahs ? 'min-w-0' : 'min-w-[140px] md:min-w-[180px]')}>
                            {loading ? (
                                <div className="flex items-center gap-2 text-xs md:text-sm text-gray-500">
                                    <Loader2 className="animate-spin" size={14} />
                                    <span>{t.loading}</span>
                                </div>
                            ) : (
                                <select
                                    value={selectedReciterId}
                                    aria-label={t.selectReciter}
                                    title={localReader?.name}
                                    onChange={(e) => onSelectReciter(e.target.value)}
                                    className={clsx(
                                        "w-full bg-[var(--bg-secondary)] border border-[var(--border-primary)] outline-none focus:ring-1 focus:ring-amber-500 rounded-xl py-1.5 md:py-2 px-2 md:px-3 text-xs md:text-sm font-semibold text-[var(--text-primary)] appearance-none cursor-pointer",
                                        recordedSurahs && "min-w-0 flex-1 truncate",
                                        isRTL ? "text-right" : "text-left"
                                    )}
                                    style={{
                                        backgroundImage: `url("data:image/svg+xml,%3csvg xmlns='http://www.w3.org/2000/svg' fill='none' viewBox='0 0 20 20'%3e%3cpath stroke='%23f59e0b' stroke-linecap='round' stroke-linejoin='round' stroke-width='1.5' d='M6 8l4 4 4-4'/%3e%3c/svg%3e")`,
                                        backgroundPosition: isRTL ? 'left 0.5rem center' : 'right 0.5rem center',
                                        backgroundRepeat: 'no-repeat',
                                        backgroundSize: '1.2em 1.2em',
                                        paddingRight: !isRTL ? '1.9rem' : '0.5rem',
                                        paddingLeft: isRTL ? '1.9rem' : '0.5rem'
                                    }}
                                >
                                    {allReaders.map(r => (
                                        <option key={r.id} value={r.id} className="bg-slate-800 text-white text-xs md:text-sm" disabled={r.disabled}>
                                            {readerName(r)}
                                        </option>
                                    ))}
                                </select>
                            )}
                            {recordedSurahs}
                        </div>

                        <button onClick={onOpenSettings} aria-label={t.recitationSettings} className="p-1.5 md:p-2 text-amber-500 hover:bg-white/5 rounded-full transition-colors">
                            <SettingsIcon size={18} />
                        </button>

                        <button onClick={onClose} aria-label={t.close} title={t.close} className="p-1.5 md:p-2 min-w-9 min-h-9 text-red-600 hover:text-red-700 transition-colors">
                            <X size={22} strokeWidth={2.5} />
                        </button>
                    </>
                )}
            </div>
        </div>
    );
}
