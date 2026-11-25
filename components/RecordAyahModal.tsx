import { Mic, Share2, Square } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import AyahDialogButton from './AyahDialogButton';
import DeleteIcon from './DeleteIcon';
import ModalTitleIcon from './ModalTitleIcon';
import { ayahToolsText, notesDirection } from '../i18n/ayahToolsText';
import { ayahVoiceRecorderText } from '../i18n/ayahVoiceRecorderText';
import { translations } from '../i18n/translations';
import type { Language } from '../i18n/translations';
import { AYAH_RECORDING_LIMIT_MS, AyahVoiceRecordingError, startAyahVoiceRecording } from '../services/ayahVoiceRecorder';
import { deleteOwnRecitation, getRecitationAudio, OWN_RECITER_ID, saveOwnRecitation } from '../services/personalRecitations';
import { getLocalAyahText } from '../utils/ayahTextHelper';

interface Props {
    surah: number;
    ayah: number;
    language: Language;
    onClose: () => void;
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

function isDocumentHidden() {
    return document.visibilityState === 'hidden';
}

function useAudioUrl(audio: Blob | null) {
    const [url, setUrl] = useState<string>();
    useEffect(() => {
        const nextUrl = audio ? URL.createObjectURL(audio) : undefined;
        setUrl(nextUrl);
        return () => {
            if (nextUrl) URL.revokeObjectURL(nextUrl);
        };
    }, [audio]);
    return url;
}

export default function RecordAyahModal({
    surah, ayah, language, onClose, onSaved, onShare, showAyahText, onShowAyahTextChange, onSaveAndNext, autoStart,
}: Props) {
    const t = ayahVoiceRecorderText(language);
    const common = ayahToolsText(language);
    const surahName = (translations[language] || translations.en).surahNames?.[surah - 1];
    const titleId = useId();
    const context = useRef(0);
    const capture = useRef<Capture | null>(null);
    const writing = useRef(false);
    const autoStartAttempted = useRef(false);
    const savedPlayer = useRef<HTMLAudioElement>(null);
    const draftPlayer = useRef<HTMLAudioElement>(null);
    const [phase, setPhase] = useState<Phase>('idle');
    const [loaded, setLoaded] = useState(false);
    const [saved, setSaved] = useState<Blob | null>(null);
    const [draft, setDraft] = useState<Blob | null>(null);
    const [confirmDelete, setConfirmDelete] = useState(false);
    const [error, setError] = useState('');
    const [status, setStatus] = useState('');
    const [localShowAyahText, setLocalShowAyahText] = useState(true);
    const [verseText, setVerseText] = useState<{ verse: string; text: string | null }>();
    const savedUrl = useAudioUrl(saved);
    const draftUrl = useAudioUrl(draft);
    const verse = `${surah}:${ayah}`;
    const displaysAyahText = showAyahText ?? localShowAyahText;
    const currentVerseText = verseText?.verse === verse ? verseText.text : undefined;
    const busy = phase !== 'idle';
    const isWriting = phase === 'saving' || phase === 'deleting';
    const isCapturing = phase === 'starting' || phase === 'recording' || phase === 'stopping';

    useEffect(() => {
        if (!displaysAyahText) return;
        let active = true;
        const update = (text: string | null) => { if (active) setVerseText({ verse, text }); };
        void getLocalAyahText(surah, ayah).then(update).catch(() => update(null));
        return () => { active = false; };
    }, [displaysAyahText, surah, ayah, verse]);

    useEffect(() => {
        const version = ++context.current;
        setLoaded(false);
        setSaved(null);
        setDraft(null);
        setConfirmDelete(false);
        setPhase('idle');
        setStatus('');
        setError('');

        void getRecitationAudio(OWN_RECITER_ID, surah, ayah).then(audio => {
            if (version !== context.current) return;
            setSaved(audio);
            setLoaded(true);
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
    }, [surah, ayah, t]);

    useEffect(() => {
        if (!autoStart || autoStartAttempted.current || !loaded || busy || (displaysAyahText && currentVerseText === undefined)) return;
        autoStartAttempted.current = true;
        if (!isDocumentHidden()) void start();
    });

    function cancelCapture() {
        const take = capture.current;
        if (!take) return;
        capture.current = null;
        clearTimeout(take.timer);
        take.controller.abort();
    }

    function close() {
        if (writing.current) return;
        cancelCapture();
        onClose();
    }

    async function start() {
        if (capture.current || writing.current || busy || !loaded || isDocumentHidden()) return;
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
        setDraft(audio);
        if (advance && onSaveAndNext) await save(audio, true);
        else setPhase('idle');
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
            setSaved(audio);
            setDraft(null);
            setStatus(t.saved);
            onSaved?.();
            if (advance) onSaveAndNext?.();
        } catch {
            if (version === context.current) setError(t.saveError);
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
            setSaved(null);
            setConfirmDelete(false);
            setStatus(t.deleted);
        } catch {
            if (version === context.current) setError(t.deleteError);
        } finally {
            writing.current = false;
            if (version === context.current) setPhase('idle');
        }
    }

    return (
        <div className="app-modal dialog-harmonized fixed inset-0 z-[1100] flex" dir={notesDirection(language)}>
            <section role="dialog" aria-modal="true" aria-labelledby={titleId} className="modal-size-small flex flex-col border border-[var(--dialog-line)]" data-testid="ayah-recording-dialog">
                <header className="modal-standard-header shrink-0 justify-between border-b border-[var(--dialog-line)]">
                    <h2 id={titleId} className="modal-branded-title dialog-heading text-sm font-bold"><ModalTitleIcon icon={Mic} />{t.title}</h2>
                    <AyahDialogButton language={language} disabled={isWriting} onClick={close} />
                </header>
                <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain p-4">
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
                    {displaysAyahText && (currentVerseText ? (
                        <p dir="rtl" lang="ar" data-testid="ayah-recording-verse-text"
                            className="dialog-surface-subtle font-quran break-words rounded-lg px-3 py-2 text-center text-2xl leading-loose">
                            {currentVerseText}
                        </p>
                    ) : (
                        <p role="status" className="dialog-status text-sm">
                            {currentVerseText === undefined ? t.loadingAyahText : t.ayahTextUnavailable}
                        </p>
                    ))}
                    {error && <p role="alert" className="dialog-status dialog-status--error text-sm">{error}</p>}
                    {phase === 'starting' && <p role="status" className="dialog-status text-sm">{t.starting}</p>}
                    {phase === 'recording' && <p role="status" className="dialog-status dialog-status--error text-sm font-bold">{t.recording}</p>}
                    {phase === 'stopping' && <p role="status" className="dialog-status text-sm">{t.finishing}</p>}
                    {!loaded && !error && <p role="status" className="dialog-status text-sm">{t.loading}</p>}
                    {status && <p role="status" className="dialog-status dialog-status--success text-sm font-bold">{status}</p>}

                    {!isCapturing && savedUrl && <div className="space-y-2">
                        <p className="text-sm font-bold">{t.savedAudio}</p>
                        <audio controls preload="metadata" src={savedUrl} ref={savedPlayer} aria-label={t.savedAudio} onPlay={() => draftPlayer.current?.pause()} className="w-full" data-testid="ayah-recording-saved-audio" />
                        {!draft && !busy && !confirmDelete && <div className="flex flex-wrap gap-2">
                            {onShare && <button type="button" className={button} onClick={onShare} data-testid="ayah-recording-share"><Share2 size={16} />{t.share}</button>}
                            <button type="button" className={`${button} dialog-action--danger`} onClick={() => setConfirmDelete(true)}><DeleteIcon size={16} />{t.delete}</button>
                        </div>}
                    </div>}

                    {confirmDelete && <div className="dialog-surface-subtle space-y-2 rounded-lg border border-[var(--dialog-line)] p-3">
                        <p className="text-sm">{t.confirmDelete}</p>
                        <div className="flex flex-wrap gap-2">
                            <button type="button" className={`${button} dialog-action--danger`} disabled={busy} onClick={() => void remove()}>{t.delete}</button>
                            <button type="button" className={button} disabled={busy} onClick={() => setConfirmDelete(false)}>{common.cancel}</button>
                        </div>
                    </div>}

                    {!isCapturing && draftUrl && <div className="space-y-2">
                        <p className="text-sm font-bold">{t.draftAudio}</p>
                        <audio controls preload="metadata" src={draftUrl} ref={draftPlayer} aria-label={t.draftAudio} onPlay={() => savedPlayer.current?.pause()} className="w-full" data-testid="ayah-recording-draft-audio" />
                        <div className="flex flex-wrap gap-2">
                            <button type="button" className={`${button} dialog-action--primary`} disabled={busy} onClick={() => void save(draft)} data-testid="ayah-recording-save">{saved ? t.replace : t.save}</button>
                            <button type="button" className={button} disabled={busy} onClick={() => { setDraft(null); setError(''); }}>{t.discard}</button>
                        </div>
                    </div>}
                </div>
                <footer className="grid shrink-0 gap-2 border-t border-[var(--dialog-line)] p-3">
                    {onSaveAndNext && (phase === 'recording' || (!isCapturing && draft)) && (
                        <button type="button" className={`${button} dialog-action--primary w-full`} disabled={isWriting}
                            onClick={() => void (phase === 'recording' ? stop(true) : save(draft, true))} data-testid="ayah-recording-save-and-next">
                            {saved ? t.replaceAndNext : t.saveAndNext}
                        </button>
                    )}
                    {phase === 'recording' ? (
                        <button type="button" className={`${button} dialog-action--danger w-full`} onClick={() => void stop()} data-testid="ayah-recording-stop"><Square size={16} />{t.stop}</button>
                    ) : (
                        <button type="button" className={`${button} w-full`} disabled={!loaded || busy || confirmDelete} onClick={() => void start()} data-testid="ayah-recording-start"><Mic size={16} />{saved || draft ? t.newTake : t.start}</button>
                    )}
                </footer>
            </section>
        </div>
    );
}
