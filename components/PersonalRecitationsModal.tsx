import React, { useEffect, useRef, useState } from 'react';
import { Download, Headphones, Mic, Share2, Upload } from 'lucide-react';
import { SURAHS } from '../constants/surahData';
import { notesDirection } from '../i18n/ayahToolsText';
import { personalRecitationText } from '../i18n/personalRecitationText';
import { type Language, translations } from '../i18n/translations';
import {
    createRecitationPackage,
    readRecitationPackage,
    RECITATION_READER_NAME_MAX_LENGTH,
    saveRecitationPackage,
    type RecitationImport,
} from '../services/personalRecitationPackage';
import { prepareRecitationAudio, RecitationAudioError } from '../services/personalRecitationAudio';
import { recitationExportFileStem } from '../services/personalRecitationNames';
import { canShareRecitation, discardRecitationShareFile, saveRecitationFile, shareRecitationFile, type RecitationShareFile } from '../services/personalRecitationSharing';
import { listOwnRecitations, type RecitationVerse } from '../services/personalRecitations';
import AyahDialogButton from './AyahDialogButton';
import ModalTitleIcon from './ModalTitleIcon';

const NAME_KEY = 'mushaf-recitation-export-name';
const fieldStyle = 'dialog-field min-h-11 w-full rounded-lg border px-3 py-2';
const buttonStyle = 'dialog-action inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold disabled:opacity-50';
const primaryStyle = `${buttonStyle} dialog-action--primary`;

export default function PersonalRecitationsModal({ language, initialVerse, focusExport = false, externalImport, onOpenRecording, onClose }: {
    language: Language;
    initialVerse?: RecitationVerse;
    focusExport?: boolean;
    externalImport?: { id: string; preview?: RecitationImport };
    onOpenRecording?: (verse: RecitationVerse) => void;
    onClose: () => void;
}) {
    const t = personalRecitationText(language);
    const [own, setOwn] = useState<RecitationVerse[] | null>(null);
    const [surah, setSurah] = useState(initialVerse?.surah ?? 1);
    const [scope, setScope] = useState<'surah' | 'range'>(focusExport && initialVerse ? 'range' : 'surah');
    const [format, setFormat] = useState<'mushaf' | 'audio'>('mushaf');
    const initialAyah = focusExport ? initialVerse?.ayah : undefined;
    const [start, setStart] = useState(String(initialAyah ?? 1));
    const [end, setEnd] = useState(String(initialAyah ?? SURAHS[(initialVerse?.surah ?? 1) - 1].ayahCount));
    const [author, setAuthor] = useState(() => {
        try { return localStorage.getItem(NAME_KEY) ?? ''; } catch { return ''; }
    });
    const [prepared, setPrepared] = useState<RecitationShareFile | null>(null);
    const [pendingImport, setPendingImport] = useState<RecitationImport | null>(null);
    const [externalFallback, setExternalFallback] = useState<{ id: string; preview: RecitationImport }>();
    const [externalFeedback, setExternalFeedback] = useState<{ id: string; outcome: 'imported' | 'invalid' | 'saveError' }>();
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const [status, setStatus] = useState('');
    const input = useRef<HTMLInputElement>(null);
    const exportSection = useRef<HTMLElement>(null);
    const importSection = useRef<HTMLElement>(null);
    const scrollBody = useRef<HTMLDivElement>(null);
    const mounted = useRef(false);
    const externalId = externalImport?.id;
    const externalOutcome = externalFeedback?.id === externalId ? externalFeedback?.outcome : undefined;
    const externalImported = externalOutcome === 'imported';
    const fallbackPreview = externalFallback?.id === externalId ? externalFallback?.preview : undefined;
    const importPreview = externalId ? externalImport?.preview ?? fallbackPreview : pendingImport;

    useEffect(() => {
        mounted.current = true;
        return () => { mounted.current = false; };
    }, []);

    useEffect(() => () => { void discardRecitationShareFile(prepared); }, [prepared]);

    useEffect(() => {
        let mounted = true;
        listOwnRecitations().then(verses => {
            if (!mounted) return;
            setOwn(verses);
            const first = verses[0];
            if (first && !verses.some(verse => verse.surah === initialVerse?.surah)) {
                setSurah(first.surah);
                setScope('surah');
                setStart('1');
                setEnd(String(SURAHS[first.surah - 1].ayahCount));
            }
        }).catch(() => {
            if (!mounted) return;
            setOwn([]);
            setError(t.storageError);
        });
        return () => { mounted = false; };
    }, [initialVerse, t.storageError]);

    useEffect(() => {
        if (!externalId && focusExport && own?.length) exportSection.current?.scrollIntoView({ block: 'start' });
    }, [externalId, focusExport, own]);

    useEffect(() => {
        if (externalId) {
            scrollBody.current?.scrollTo({ top: 0 });
            importSection.current?.focus({ preventScroll: true });
        }
    }, [externalId, externalImported]);

    const hasRecordings = Boolean(own?.length);
    const surahs = own ? [...new Set(own.map(verse => verse.surah))] : [];
    const recordings = own?.filter(verse => verse.surah === surah) ?? [];
    const ayahCount = SURAHS[surah - 1].ayahCount;
    const startNumber = scope === 'surah' ? 1 : Number(start);
    const endNumber = scope === 'surah' ? ayahCount : Number(end);
    const rangeValid = Number.isInteger(startNumber) && Number.isInteger(endNumber)
        && startNumber >= 1 && startNumber <= endNumber && endNumber <= ayahCount;
    const selectedRecordings = recordings.filter(verse => verse.ayah >= startNumber && verse.ayah <= endNumber);
    const available = selectedRecordings.length;
    const audioIncomplete = format === 'audio' && rangeValid && available < endNumber - startNumber + 1;
    const countText = (count: number) => count.toLocaleString(language);

    const changeExport = () => {
        setPrepared(null);
        setError('');
        setStatus('');
    };

    const prepare = async () => {
        if (busy || !author.trim() || !rangeValid || !available || audioIncomplete) return;
        setBusy(true);
        changeExport();
        try {
            const range = {
                startSurah: surah, startAyah: startNumber, endSurah: surah, endAyah: endNumber,
            };
            const file = format === 'audio'
                ? await prepareRecitationAudio(range, recitationExportFileStem(author, language, selectedRecordings))
                : await createRecitationPackage(author, range, language);
            if (!mounted.current) {
                await discardRecitationShareFile(file);
                return;
            }
            try { localStorage.setItem(NAME_KEY, author.trim()); } catch { /* The file remains usable. */ }
            setPrepared(file);
        } catch (cause) {
            if (cause instanceof RecitationAudioError) {
                setError({ incomplete: t.audioIncomplete, too_large: t.audioTooLarge, unsupported: t.audioExportError }[cause.code]);
            } else {
                setError(format === 'audio' ? t.audioExportError : t.exportError);
            }
        } finally {
            setBusy(false);
        }
    };

    const send = async (action: (file: RecitationShareFile) => Promise<void>) => {
        if (!prepared) return;
        setBusy(true);
        setError('');
        try {
            await action(prepared);
        } catch (cause) {
            const message = cause instanceof Error ? cause.message : '';
            if (!(cause instanceof DOMException && cause.name === 'AbortError') && !/cancel/i.test(message)) {
                setError(t.shareError);
            }
        } finally {
            setBusy(false);
        }
    };

    const openImport = async (file: File | undefined) => {
        if (!file || busy || externalImport?.preview || externalImported) return;
        if (externalId) {
            setExternalFallback(undefined);
            setExternalFeedback(undefined);
        } else {
            setPendingImport(null);
            setError('');
            setStatus('');
        }
        setBusy(true);
        try {
            const preview = await readRecitationPackage(file);
            if (externalId) setExternalFallback({ id: externalId, preview });
            else setPendingImport(preview);
        } catch {
            if (externalId) setExternalFeedback({ id: externalId, outcome: 'invalid' });
            else setError(t.invalidFile);
        } finally {
            setBusy(false);
        }
    };

    const confirmImport = async () => {
        if (!importPreview || busy || externalImported) return;
        if (externalId) setExternalFeedback(undefined);
        else setError('');
        setBusy(true);
        try {
            await saveRecitationPackage(importPreview);
            if (externalId) {
                setExternalFallback(previous => previous?.id === externalId ? undefined : previous);
                setExternalFeedback({ id: externalId, outcome: 'imported' });
            } else {
                setPendingImport(null);
                setStatus(t.imported);
            }
        } catch {
            if (externalId) setExternalFeedback({ id: externalId, outcome: 'saveError' });
            else setError(t.importError);
        } finally {
            setBusy(false);
        }
    };

    const importPanel = (
        <section ref={importSection} aria-labelledby="recitation-import-title" tabIndex={externalId ? -1 : undefined}
            data-testid={externalId ? 'recitation-external-import' : undefined}
            className={externalId ? 'space-y-3 outline-none' : 'space-y-3 border-t border-[var(--dialog-line)] pt-4'}>
            <h3 id="recitation-import-title" className="font-bold">{externalId ? t.incoming : t.import}</h3>
            {externalImported ? (
                <p role="status" className="dialog-status dialog-status--success dialog-surface-subtle rounded-lg p-2 text-sm">{t.imported}</p>
            ) : (
                <>
                    {externalId && !importPreview && externalOutcome !== 'invalid' && !busy && (
                        <p role="alert" className="dialog-status dialog-status--error text-sm">{t.incomingFileError}</p>
                    )}
                    {(externalOutcome === 'invalid' || externalOutcome === 'saveError') && (
                        <p role="alert" className="dialog-status dialog-status--error text-sm">
                            {externalOutcome === 'invalid' ? t.invalidFile : t.importError}
                        </p>
                    )}
                    {importPreview ? (
                        <div className="dialog-surface-subtle space-y-2 rounded-lg border border-[var(--dialog-line)] p-3">
                            <p className="break-words font-semibold" dir="auto">{importPreview.authorName}</p>
                            <p className="text-sm">{t.verseCount(countText(importPreview.verseCount))}</p>
                            <div className="flex flex-wrap gap-2">
                                <button type="button" className={primaryStyle} disabled={busy} onClick={confirmImport}>{t.confirmImport}</button>
                                <button type="button" className={buttonStyle} disabled={busy} onClick={externalId ? onClose : () => setPendingImport(null)}>{t.cancel}</button>
                            </div>
                        </div>
                    ) : (
                        <div className="flex flex-wrap gap-2">
                            <button type="button" className={buttonStyle} disabled={busy} onClick={() => input.current?.click()}><Upload size={17} />{t.chooseFile}</button>
                            {externalId && <button type="button" className={buttonStyle} disabled={busy} onClick={onClose}>{t.cancel}</button>}
                        </div>
                    )}
                    {externalId && busy && <p role="status" className="dialog-status text-sm">{t.processing}</p>}
                </>
            )}
        </section>
    );

    return (
        <div dir={notesDirection(language)} className="app-modal dialog-harmonized fixed inset-0 z-[1600] flex"
            onKeyDown={event => { if (event.key === 'Escape' && !busy) onClose(); }}>
            <section role="dialog" aria-modal="true" aria-labelledby="personal-recitation-title" data-personal-recitations
                className="modal-size-large flex flex-col border border-[var(--dialog-line)]">
                <header className="modal-standard-header shrink-0 justify-between border-b border-[var(--dialog-line)]">
                    <h2 id="personal-recitation-title" className="modal-branded-title dialog-heading text-lg font-bold"><ModalTitleIcon icon={Mic} />{t.library}</h2>
                    <AyahDialogButton language={language} label={t.close} disabled={busy} onClick={onClose} />
                </header>
                <div ref={scrollBody} className="min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain p-4">
                    <input ref={input} type="file" hidden data-testid="recitation-import-file" onChange={event => {
                        const file = event.currentTarget.files?.[0];
                        event.currentTarget.value = '';
                        void openImport(file);
                    }} />
                    {externalId && importPanel}
                    <section aria-labelledby="own-recitations-title" className="space-y-3">
                        <h3 id="own-recitations-title" className="font-bold">{t.myRecordings}</h3>
                        {own === null && <p className="dialog-muted text-sm" role="status">{t.loadingRecordings}</p>}
                        {own?.length === 0 && <p className="dialog-muted text-sm">{t.noOwnRecordings}</p>}
                        {hasRecordings && <>
                            <label className="block space-y-1 text-sm">
                                <span>{t.surah}</span>
                                <select className={fieldStyle} disabled={busy} value={surah} onChange={event => {
                                    const next = Number(event.target.value);
                                    setSurah(next);
                                    setStart('1');
                                    setEnd(String(SURAHS[next - 1].ayahCount));
                                    changeExport();
                                }}>
                                    {surahs.map(number => <option key={number} value={number}>{translations[language]?.surahNames?.[number - 1] ?? SURAHS[number - 1].name}</option>)}
                                </select>
                            </label>
                            <p className="dialog-muted text-sm" aria-live="polite">{t.recordedCount(countText(recordings.length), countText(ayahCount))}</p>
                            {onOpenRecording && <ul className="max-h-44 space-y-1 overflow-y-auto">
                                {recordings.map(verse => (
                                    <li key={verse.ayah}>
                                        <button type="button" data-recitation-verse={`${verse.surah}:${verse.ayah}`}
                                            className="dialog-action flex min-h-11 w-full items-center gap-2 rounded-lg border px-3 py-2 text-start text-sm font-semibold disabled:opacity-50"
                                            disabled={busy} onClick={() => onOpenRecording(verse)}>
                                            <Headphones size={17} aria-hidden="true" />{t.openRecording(countText(verse.ayah))}
                                        </button>
                                    </li>
                                ))}
                            </ul>}
                        </>}
                    </section>
                    {hasRecordings && <section ref={exportSection} aria-labelledby="recitation-export-title" className="space-y-3 border-t border-[var(--dialog-line)] pt-4">
                        <h3 id="recitation-export-title" className="font-bold">{t.export}</h3>
                        <form className="space-y-3" onSubmit={event => { event.preventDefault(); void prepare(); }}>
                            <label className="block space-y-1 text-sm">
                                <span>{t.author}</span>
                                <input dir="auto" className={fieldStyle} required disabled={busy} value={author} maxLength={RECITATION_READER_NAME_MAX_LENGTH}
                                    onChange={event => { setAuthor(event.target.value); changeExport(); }} />
                            </label>
                            <fieldset className="space-y-1 text-sm" aria-describedby="recitation-format-help" disabled={busy}>
                                <legend className="mb-1">{t.exportFormat}</legend>
                                <label className="flex min-h-10 items-center gap-2">
                                    <input type="radio" data-testid="recitation-export-audio" name="recitation-export-format" checked={format === 'audio'}
                                        onChange={() => { setFormat('audio'); changeExport(); }} />{t.audioFile}
                                </label>
                                <label className="flex min-h-10 items-center gap-2">
                                    <input type="radio" name="recitation-export-format" checked={format === 'mushaf'}
                                        onChange={() => { setFormat('mushaf'); changeExport(); }} />{t.mushafFile}
                                </label>
                                <p id="recitation-format-help" className="dialog-muted">{format === 'audio' ? t.audioHelp : t.packageHelp}</p>
                            </fieldset>
                            <fieldset className="flex flex-wrap gap-x-4 gap-y-1 text-sm" disabled={busy}>
                                <legend className="mb-1">{t.exportScope}</legend>
                                <label className="flex min-h-11 items-center gap-2">
                                    <input type="radio" data-testid="recitation-export-full-surah" name="recitation-export-scope" checked={scope === 'surah'}
                                        onChange={() => { setScope('surah'); changeExport(); }} />{t.fullSurah}
                                </label>
                                <label className="flex min-h-11 items-center gap-2">
                                    <input type="radio" name="recitation-export-scope" checked={scope === 'range'}
                                        onChange={() => { setScope('range'); changeExport(); }} />{t.verseRange}
                                </label>
                            </fieldset>
                            {scope === 'range' && <div className="grid grid-cols-2 gap-2">
                                <label className="space-y-1 text-sm"><span>{t.firstAyah}</span>
                                    <input type="number" required min={1} max={ayahCount} className={fieldStyle} disabled={busy} value={start}
                                        onChange={event => { setStart(event.target.value); changeExport(); }} />
                                </label>
                                <label className="space-y-1 text-sm"><span>{t.lastAyah}</span>
                                    <input type="number" required min={1} max={ayahCount} className={fieldStyle} disabled={busy} value={end}
                                        onChange={event => { setEnd(event.target.value); changeExport(); }} />
                                </label>
                            </div>}
                            <p className="dialog-muted text-sm" aria-live="polite">
                                {rangeValid ? available ? `${t.available} ${countText(available)}` : t.noRecordings : t.badRange}
                                {audioIncomplete && <span className="block">{t.audioIncomplete}</span>}
                                {format === 'mushaf' && scope === 'surah' && available > 0 && available < ayahCount && <span className="block">{t.partialSurah}</span>}
                            </p>
                            {prepared ? (
                                <div className="space-y-2" role="group" aria-label={t.ready}>
                                    <p dir="auto" className="break-words text-sm" data-testid="recitation-prepared-name">{prepared.name}</p>
                                    <div className="flex flex-wrap gap-2">
                                    {canShareRecitation(prepared) && <button type="button" className={primaryStyle} disabled={busy} onClick={() => send(shareRecitationFile)}><Share2 size={17} />{t.share}</button>}
                                        <button type="button" className={buttonStyle} disabled={busy} onClick={() => send(saveRecitationFile)}><Download size={17} />{t.download}</button>
                                    </div>
                                </div>
                            ) : (
                                <button type="submit" className={primaryStyle} disabled={busy || !author.trim() || !rangeValid || !available || audioIncomplete}>{t.prepare}</button>
                            )}
                        </form>
                    </section>}
                    {!externalId && importPanel}
                    {!externalId && busy && <p role="status" className="dialog-status text-sm">{t.processing}</p>}
                    {error && <p role="alert" className="dialog-status dialog-status--error dialog-surface-subtle rounded-lg p-2 text-sm">{error}</p>}
                    {status && <p role="status" className="dialog-status dialog-status--success dialog-surface-subtle rounded-lg p-2 text-sm">{status}</p>}
                </div>
            </section>
        </div>
    );
}
