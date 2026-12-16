import { useDialogBack } from '../hooks/useDialogBack';
import AyahPronunciation from './AyahTransliteration';
import { Mic, Share2, Square } from 'lucide-react';
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type MutableRefObject } from 'react';
import AyahDialogButton from './AyahDialogButton';
import DeleteIcon from './DeleteIcon';
import ModalTitleIcon from './ModalTitleIcon';
import { notesDirection } from '../i18n/ayahToolsText';
import { formatRecitationMessage, personalRecitationText } from '../i18n/personalRecitationText';
import { ayahVoiceRecorderText } from '../i18n/ayahVoiceRecorderText';
import settingsText from '../i18n/webSettingsText.json';
import { translations } from '../i18n/translations';
import type { Language } from '../i18n/translations';
import { AYAH_RECORDING_LIMIT_MS, AyahVoiceRecordingError, startAyahVoiceRecording } from '../services/ayahVoiceRecorder';
import { deleteOwnRecitation, getRecitationAudio, OWN_RECITER_ID, saveOwnRecitation, type RecitationVerse } from '../services/personalRecitations';
import { formatRecitationIntervals, groupRecitationCoverage } from '../services/personalRecitationCoverage';
import { getLocalAyahText } from '../utils/ayahTextHelper';

interface Props {
    surah: number;
    ayah: number;
    language: Language;
    onClose: () => void;
    switchGuard?: MutableRefObject<((open: () => void) => void) | null>;
    onBeforeCapture?: () => void;
    onSaved?: () => void;
    onShare?: () => void;
    showAyahText?: boolean;
    onShowAyahTextChange?: (show: boolean) => void;
    onSaveAndNext?: () => void;
    autoStart?: boolean;
}

type Phase = 'idle' | 'starting' | 'recording' | 'stopping' | 'saving' | 'deleting';

interface Capture {
    controller: AbortController;
    recording?: Awaited<ReturnType<typeof startAyahVoiceRecording>>;
    timer?: ReturnType<typeof setTimeout>;
}

const button = 'dialog-action inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-3 py-2 font-bold disabled:opacity-50';
const meterBarWeights = [0.35, 0.6, 0.45, 0.75, 1, 0.65, 0.85, 0.55, 0.35];
const meterNoiseFloor = 0.02;

function MicInputMeter({ recording, labels }: {
    recording: NonNullable<Capture['recording']>;
    labels: ReturnType<typeof ayahVoiceRecorderText>;
}) {
    const [level, setLevel] = useState(0);
    const [inputReceived, setInputReceived] = useState(false);

    useEffect(() => {
        let active = true;
        let hasInput = false;
        let previousSampleHadInput = false;
        let timer: ReturnType<typeof setTimeout>;

        const sample = async () => {
            let input = 0;
            try {
                input = await recording.getInputLevel();
            } catch {
                // A meter failure must not interrupt the recording.
            }
            if (!active) return;
            const percent = Number.isFinite(input) && input >= meterNoiseFloor ? Math.round(Math.min(1, input) * 100) : 0;
            setLevel(percent);
            if (percent > 0 && previousSampleHadInput && !hasInput) {
                hasInput = true;
                setInputReceived(true);
            }
            previousSampleHadInput = percent > 0;
            timer = setTimeout(() => { void sample(); }, 100);
        };

        timer = setTimeout(() => { void sample(); }, 0);
        return () => {
            active = false;
            clearTimeout(timer);
        };
    }, [recording]);

    const amplitude = 22 * Math.sqrt(level / 100);
    return (
        <div className="flex flex-wrap items-center justify-between gap-x-3 rounded-lg px-2 py-1 dialog-status dialog-status--error">
            <p role="status" className="text-xs font-bold">
                {labels.recording} {inputReceived ? labels.inputReceived : labels.waitingForInput}
            </p>
            <div role="meter" aria-label={labels.micLevel} aria-valuemin={0} aria-valuemax={100} aria-valuenow={level}
                data-testid="ayah-recording-meter" className="flex h-6 shrink-0 items-center gap-1">
                {meterBarWeights.map((weight, index) => (
                    <span key={index} aria-hidden="true" className="w-1 rounded-full bg-current motion-safe:transition-[height] motion-safe:duration-100"
                        style={{ height: 2 + amplitude * weight }} />
                ))}
            </div>
        </div>
    );
}

function isDocumentHidden() {
    return document.visibilityState === 'hidden';
}

function useAudioUrl(audio: Blob | null) {
    const [source, setSource] = useState<{ audio: Blob; url: string }>();
    useEffect(() => {
        if (!audio) {
            setSource(undefined);
            return;
        }
        const url = URL.createObjectURL(audio);
        setSource({ audio, url });
        return () => URL.revokeObjectURL(url);
    }, [audio]);
    return source?.audio === audio ? source.url : undefined;
}

export default function RecordAyahModal({
    surah, ayah, language, onClose, onSaved, onShare, showAyahText, onShowAyahTextChange, onSaveAndNext, autoStart,
    switchGuard, onBeforeCapture,
}: Props) {
    const t = ayahVoiceRecorderText(language);
    const common = personalRecitationText(language);
    const closeText = settingsText[language];
    const surahNames = (translations[language] || translations.en).surahNames;
    const surahName = surahNames?.[surah - 1];
    const titleId = useId();
    const context = useRef(0);
    const capture = useRef<Capture | null>(null);
    const writing = useRef(false);
    const pendingSwitch = useRef<(() => void) | null>(null);
    const lastAutoStartedVerse = useRef<string>(undefined);
    const scrollBody = useRef<HTMLDivElement>(null);
    const savedPlayer = useRef<HTMLAudioElement>(null);
    const draftPlayer = useRef<HTMLAudioElement>(null);
    const [phase, setPhase] = useState<Phase>('idle');
    const [loadedVerse, setLoadedVerse] = useState<string>();
    const [savedAudio, setSaved] = useState<Blob | null>(null);
    const [draftAudio, setDraft] = useState<Blob | null>(null);
    const [confirmDelete, setConfirmDelete] = useState(false);
    const [confirmSwitch, setConfirmSwitch] = useState(false);
    const [error, setError] = useState('');
    const [status, setStatus] = useState<'saved' | 'deleted' | ''>('');
    const [sessionSaved, setSessionSaved] = useState<RecitationVerse[]>([]);
    const [localShowAyahText, setLocalShowAyahText] = useState(true);
    const [verseText, setVerseText] = useState<{ verse: string; text: string | null }>();
    const verse = `${surah}:${ayah}`;
    const loaded = loadedVerse === verse;
    const saved = loaded ? savedAudio : null;
    const draft = loaded ? draftAudio : null;
    const savedUrl = useAudioUrl(saved);
    const draftUrl = useAudioUrl(draft);
    const displaysAyahText = showAyahText ?? localShowAyahText;
    const currentVerseText = verseText?.verse === verse ? verseText.text : undefined;
    const busy = phase !== 'idle';
    const isWriting = phase === 'saving' || phase === 'deleting';
    const isCapturing = phase === 'starting' || phase === 'recording' || phase === 'stopping';
    const recording = phase === 'recording' ? capture.current?.recording : undefined;
    const sessionCoverage = useMemo(() => groupRecitationCoverage(sessionSaved), [sessionSaved]);
    const savedRange = sessionCoverage.map(chapter => {
        const intervals = formatRecitationIntervals(chapter.intervals, language);
        return sessionCoverage.length > 1 ? `${surahNames?.[chapter.surah - 1] ?? chapter.surah} ${intervals}` : intervals;
    }).join(' · ');

    useLayoutEffect(() => {
        const body = scrollBody.current;
        if (body) body.scrollTop = 0;
    }, [verse]);

    useEffect(() => {
        if (!displaysAyahText) return;
        let active = true;
        const update = (text: string | null) => { if (active) setVerseText({ verse, text }); };
        void getLocalAyahText(surah, ayah).then(update).catch(() => update(null));
        return () => { active = false; };
    }, [displaysAyahText, surah, ayah, verse]);

    useEffect(() => {
        const version = ++context.current;
        setLoadedVerse(undefined);
        setSaved(null);
        setDraft(null);
        setConfirmDelete(false);
        setPhase('idle');
        setStatus('');
        setError('');

        void getRecitationAudio(OWN_RECITER_ID, surah, ayah).then(audio => {
            if (version !== context.current) return;
            setSaved(audio);
            setLoadedVerse(verse);
        }).catch(() => {
            if (version === context.current) setError(t.loadError);
        });

        const interrupt = () => {
            if (!capture.current) return;
            cancelCapture();
            setPhase('idle');
            setError(t.interrupted);
        };
        const onVisibilityChange = () => {
            if (isDocumentHidden() && capture.current?.recording) interrupt();
        };
        document.addEventListener('visibilitychange', onVisibilityChange);
        window.addEventListener('pagehide', interrupt);
        return () => {
            context.current++;
            document.removeEventListener('visibilitychange', onVisibilityChange);
            window.removeEventListener('pagehide', interrupt);
            cancelCapture();
        };
    }, [surah, ayah, t, verse]);

    useEffect(() => {
        if (!autoStart || lastAutoStartedVerse.current === verse || !loaded || busy || (displaysAyahText && currentVerseText === undefined)) return;
        lastAutoStartedVerse.current = verse;
        if (!isDocumentHidden()) void start();
    });

    useLayoutEffect(() => {
        if (!switchGuard) return;
        switchGuard.current = requestSwitch;
        return () => { switchGuard.current = null; };
    });

    function cancelCapture() {
        const take = capture.current;
        if (!take) return;
        capture.current = null;
        clearTimeout(take.timer);
        take.controller.abort();
    }

    function requestSwitch(open: () => void) {
        const hasTake = capture.current && (capture.current.recording || phase !== 'starting');
        if (!writing.current && !draft && !hasTake) {
            cancelCapture();
            open();
            return;
        }
        pendingSwitch.current = open;
        setConfirmSwitch(true);
        if (capture.current?.recording) void stop();
    }

    function cancelSwitch() {
        pendingSwitch.current = null;
        setConfirmSwitch(false);
    }

    function finishSwitch() {
        const open = pendingSwitch.current;
        if (!open) return false;
        cancelSwitch();
        cancelCapture();
        open();
        return true;
    }

    function close() {
        if (switchGuard) { requestSwitch(onClose); return; }
        if (writing.current) return;
        cancelCapture();
        onClose();
    }

    useDialogBack('recorder', true, () => {
        if (writing.current) return;
        if (confirmSwitch) cancelSwitch();
        else if (confirmDelete) {
            setConfirmDelete(false);
            setError('');
        } else close();
    });

    async function start() {
        if (capture.current || writing.current || busy || !loaded || isDocumentHidden()) return;
        onBeforeCapture?.();
        savedPlayer.current?.pause();
        draftPlayer.current?.pause();
        setError('');
        setStatus('');
        setConfirmDelete(false);
        setPhase('starting');
        const take: Capture = { controller: new AbortController() };
        capture.current = take;
        const interrupt = () => {
            if (capture.current !== take) return;
            cancelCapture();
            setError(t.interrupted);
            setPhase('idle');
        };
        try {
            const recording = await startAyahVoiceRecording(take.controller.signal, interrupt);
            if (capture.current !== take) {
                recording.cancel();
                return;
            }
            take.recording = recording;
            if (isDocumentHidden()) {
                interrupt();
                return;
            }
            setPhase('recording');
            take.timer = setTimeout(() => { void stop(); }, AYAH_RECORDING_LIMIT_MS);
        } catch (reason) {
            if (capture.current !== take) return;
            cancelCapture();
            setError(reason instanceof AyahVoiceRecordingError ? t[reason.code] : t.failed);
            setPhase('idle');
        }
    }

    async function stop(advance = false) {
        const take = capture.current;
        const recording = take?.recording;
        if (!take || !recording) return;
        take.recording = undefined;
        clearTimeout(take.timer);
        setPhase('stopping');
        let audio: Blob;
        try {
            audio = await recording.stop();
        } catch (reason) {
            if (capture.current === take) {
                capture.current = null;
                setError(reason instanceof AyahVoiceRecordingError ? t[reason.code] : t.failed);
                setPhase('idle');
            }
            return;
        }
        if (capture.current !== take) return;
        capture.current = null;
        if (advance && onSaveAndNext) await save(audio, true);
        else {
            setDraft(audio);
            setPhase('idle');
        }
    }

    async function save(audio: Blob | null, advance = false) {
        if (!audio || capture.current || writing.current) return;
        const version = context.current;
        writing.current = true;
        setPhase('saving');
        setError('');
        try {
            await saveOwnRecitation(surah, ayah, audio);
            if (version !== context.current) return;
            setSessionSaved(previous => previous.some(item => item.surah === surah && item.ayah === ayah)
                ? previous : [...previous, { surah, ayah }]);
            setSaved(audio);
            setDraft(null);
            if (!advance || !onSaveAndNext) setStatus('saved');
            onSaved?.();
            if (finishSwitch()) return;
            if (advance) onSaveAndNext?.();
        } catch {
            if (version === context.current) {
                setDraft(audio);
                setError(t.saveError);
            }
        } finally {
            writing.current = false;
            if (version === context.current) setPhase('idle');
        }
    }

    async function remove() {
        if (!saved || busy || capture.current || writing.current) return;
        const version = context.current;
        writing.current = true;
        setPhase('deleting');
        setError('');
        setStatus('');
        try {
            await deleteOwnRecitation(surah, ayah);
            if (version !== context.current) return;
            setSessionSaved(previous => previous.filter(item => item.surah !== surah || item.ayah !== ayah));
            setSaved(null);
            setConfirmDelete(false);
            setStatus('deleted');
            finishSwitch();
        } catch {
            if (version === context.current) setError(t.deleteError);
        } finally {
            writing.current = false;
            if (version === context.current) setPhase('idle');
        }
    }

    return (
        <div className="app-modal dialog-harmonized fixed inset-0 z-[1100] flex" dir={notesDirection(language)}>
            <section role="dialog" aria-modal={!switchGuard} aria-labelledby={titleId} className="modal-size-small ayah-recording-modal flex flex-col border border-[var(--dialog-line)]" data-testid="ayah-recording-dialog">
                <header className="modal-standard-header shrink-0 justify-between border-b border-[var(--dialog-line)]">
                    <h2 id={titleId} className="modal-branded-title dialog-heading text-sm font-bold"><ModalTitleIcon icon={Mic} />{t.title}</h2>
                    <AyahDialogButton language={language} label={common.close} disabled={isWriting} onClick={close} />
                </header>
                <div ref={scrollBody} className="ayah-recording-body min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain p-4" data-testid="ayah-recording-scroll-body">
                    <div className="flex flex-wrap items-center justify-between gap-x-3">
                        <p className="text-sm font-bold">{surahName} <bdi>{verse}</bdi></p>
                        <label className="inline-flex min-h-10 cursor-pointer items-center gap-2 text-sm">
                            <input
                                type="checkbox" className="h-4 w-4"
                                checked={displaysAyahText} data-testid="ayah-recording-show-text"
                                onChange={event => {
                                    setLocalShowAyahText(event.target.checked);
                                    onShowAyahTextChange?.(event.target.checked);
                                }}
                            />
                            {t.showAyahText}
                        </label>
                    </div>
                    <div className="dialog-surface-subtle space-y-1 rounded-lg px-3 py-2 text-sm"
                        aria-live="polite" aria-atomic="true"
                        data-testid="ayah-recording-session" data-saved-ayah-count={sessionSaved.length}>
                        <p className="font-semibold">
                            {formatRecitationMessage(t.sessionSavedCount, {
                                count: sessionSaved.length.toLocaleString(language === 'ar' ? 'ar-EG' : language),
                            })}
                        </p>
                        {savedRange && (
                            <p className="dialog-muted" data-testid="ayah-recording-session-verses">
                                {formatRecitationMessage(t.sessionSavedVerses, { verses: savedRange })}
                            </p>
                        )}
                    </div>
                    {displaysAyahText && (currentVerseText ? (<>
                        <p dir="rtl" lang="ar" data-testid="ayah-recording-verse-text"
                            className="dialog-surface-subtle font-quran break-words rounded-lg px-3 py-2 text-center text-2xl leading-loose">
                            {currentVerseText}
                        </p>
                        <AyahPronunciation language={language} surah={surah} ayah={ayah} />
                    </>) : (
                        <p role="status" className="dialog-status text-sm">
                            {currentVerseText === undefined ? t.loadingAyahText : t.ayahTextUnavailable}
                        </p>
                    ))}
                    {error && !confirmDelete && <p role="alert" className="dialog-status dialog-status--error text-sm">{error}</p>}
                    {phase === 'starting' && <p role="status" className="dialog-status text-sm">{t.starting}</p>}
                    {phase === 'stopping' && <p role="status" className="dialog-status text-sm">{t.finishing}</p>}
                    {!loaded && !error && <p role="status" className="dialog-status text-sm">{t.loading}</p>}
                    {status === 'saved' && <p role="status" className="dialog-status dialog-status--success text-sm font-bold">{t.saved}</p>}

                    {!busy && saved && savedUrl && <div className="space-y-2">
                        <p className="text-sm font-bold">{t.savedAudio}</p>
                        <audio controls preload="metadata" src={savedUrl} ref={savedPlayer} aria-label={t.savedAudio} onPlay={() => draftPlayer.current?.pause()} className="w-full" data-testid="ayah-recording-saved-audio" />
                    </div>}

                    {!busy && draft && draftUrl && <div className="space-y-2">
                        <p className="text-sm font-bold">{t.draftAudio}</p>
                        <audio controls preload="metadata" src={draftUrl} ref={draftPlayer} aria-label={t.draftAudio} onPlay={() => savedPlayer.current?.pause()} className="w-full" data-testid="ayah-recording-draft-audio" />
                    </div>}
                </div>
                <footer className="ayah-recording-footer grid shrink-0 gap-2 border-t border-[var(--dialog-line)] p-3 text-sm leading-snug" data-testid="ayah-recording-footer">
                    {confirmSwitch && <div className="dialog-surface-subtle grid gap-2 rounded-lg p-2" data-testid="ayah-recording-switch">
                        <p role="status" className="font-bold">{closeText.saveBeforeClosing}</p>
                        <div className="grid grid-cols-2 gap-2">
                            <button type="button" className={button} onClick={cancelSwitch}>{closeText.keepEditing}</button>
                            <button type="button" className={`${button} dialog-action--danger`} disabled={busy}
                                onClick={finishSwitch}>{closeText.discard}</button>
                        </div>
                    </div>}
                    {recording && <MicInputMeter recording={recording} labels={t} />}
                    {status === 'deleted' && <p role="status" className="dialog-status dialog-status--success font-bold">{t.deleted}</p>}
                    {confirmDelete && <div className="space-y-2">
                        <p>{t.confirmDelete}</p>
                        {error && <p role="alert" className="dialog-status dialog-status--error">{error}</p>}
                        <div className="grid grid-cols-2 gap-2">
                            <button type="button" className={`${button} dialog-action--danger`} disabled={busy} onClick={() => void remove()}>
                                {phase === 'deleting' ? t.deleting : t.confirmDeleteAction}
                            </button>
                            <button type="button" className={button} disabled={busy} onClick={() => { setConfirmDelete(false); setError(''); }}>{common.cancel}</button>
                        </div>
                    </div>}
                    {saved && !draft && !busy && !confirmDelete && <div className="grid auto-cols-fr grid-flow-col gap-2">
                        {onShare && <button type="button" className={button} onClick={onShare} data-testid="ayah-recording-share"><Share2 className="shrink-0" size={16} />{t.share}</button>}
                        <button type="button" className={`${button} dialog-action--danger`} onClick={() => { setError(''); setConfirmDelete(true); }}><DeleteIcon size={16} />{t.delete}</button>
                    </div>}
                    {!isCapturing && draft && <div className="grid grid-cols-2 gap-2">
                        <button type="button" className={`${button} dialog-action--primary`} disabled={busy} onClick={() => void save(draft)} data-testid="ayah-recording-save">{confirmSwitch ? closeText.saveAndClose : saved ? t.replace : t.save}</button>
                        {!confirmSwitch && <button type="button" className={button} disabled={busy} onClick={() => { setDraft(null); setError(''); }} data-testid="ayah-recording-discard">{t.discard}</button>}
                    </div>}
                    {!confirmSwitch && onSaveAndNext && (phase === 'recording' || (!isCapturing && draft)) && (
                        <button type="button" className={`${button} dialog-action--primary w-full`} disabled={isWriting}
                            onClick={() => void (phase === 'recording' ? stop(true) : save(draft, true))} data-testid="ayah-recording-save-and-next">
                            {saved ? t.replaceAndNext : t.saveAndNext}
                        </button>
                    )}
                    {phase === 'recording' ? (
                        <button type="button" className={`${button} dialog-action--danger w-full`} onClick={() => void stop()} data-testid="ayah-recording-stop"><Square size={16} />{t.stop}</button>
                    ) : (
                        <button type="button" className={`${button} w-full`} disabled={!loaded || busy || confirmDelete || confirmSwitch} onClick={() => void start()} data-testid="ayah-recording-start"><Mic size={16} />{saved || draft ? t.newTake : t.start}</button>
                    )}
                </footer>
            </section>
        </div>
    );
}
