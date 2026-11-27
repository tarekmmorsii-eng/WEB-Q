import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Download, Headphones, LoaderCircle, Mic, Share2, Upload } from 'lucide-react';
import { SURAHS } from '../constants/surahData';
import { notesDirection } from '../i18n/ayahToolsText';
import { personalRecitationText } from '../i18n/personalRecitationText';
import { type Language, translations } from '../i18n/translations';
import {
    createRecitationPackage,
    getRecitationPackageVerses,
    listStoredVersesForRecitationPackage,
    readRecitationPackage,
    RECITATION_READER_NAME_MAX_LENGTH,
    saveRecitationPackage,
    type RecitationImport,
} from '../services/personalRecitationPackage';
import { prepareRecitationAudio, RecitationAudioError } from '../services/personalRecitationAudio';
import { formatRecitationIntervals, groupRecitationCoverage } from '../services/personalRecitationCoverage';
import { recitationExportFileStem } from '../services/personalRecitationNames';
import { canShareRecitation, discardRecitationShareFile, saveRecitationFile, shareRecitationFile, type RecitationShareFile } from '../services/personalRecitationSharing';
import { listOwnRecitations, type RecitationVerse } from '../services/personalRecitations';
import AyahDialogButton from './AyahDialogButton';
import ImportedRecitationLibrary from './ImportedRecitationLibrary';
import ModalTitleIcon from './ModalTitleIcon';

const LEGACY_NAME_KEY = 'mushaf-recitation-export-name';
const PREFERRED_NAME_KEY = 'mushaf-recitation-preferred-export-name';
const fieldStyle = 'dialog-field min-h-11 w-full rounded-lg border px-3 py-2';
const buttonStyle = 'dialog-action inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold disabled:opacity-50';
const primaryStyle = `${buttonStyle} dialog-action--primary`;

function readExportName(key: string): string | undefined {
    try {
        return localStorage.getItem(key) ?? undefined;
    } catch {
        return undefined;
    }
}

type ImportComparison = {
    preview: RecitationImport;
    details: { storedSurahs: Set<number>; newVerseCounts: Map<number, number> } | null;
};

export default function PersonalRecitationsModal({ language, initialVerse, focusExport = false, externalImport, onOpenRecording, onOpenImportedSurah, onClose }: {
    language: Language;
    initialVerse?: RecitationVerse;
    focusExport?: boolean;
    externalImport?: { id: string; preview?: RecitationImport; loading?: boolean };
    onOpenRecording?: (verse: RecitationVerse) => void;
    onOpenImportedSurah?: (readerId: string, surah: number, firstRecordedAyah: number) => void;
    onClose: () => void;
}) {
    const t = personalRecitationText(language);
    const externalId = externalImport?.id;
    const [own, setOwn] = useState<RecitationVerse[] | null>(null);
    const [surah, setSurah] = useState(initialVerse?.surah ?? 1);
    const [scope, setScope] = useState<'surah' | 'range' | 'surahs'>(focusExport && initialVerse ? 'range' : 'surah');
    const [selectedSurahs, setSelectedSurahs] = useState<ReadonlySet<number>>(() => new Set());
    const [format, setFormat] = useState<'mushaf' | 'audio'>('mushaf');
    const initialAyah = focusExport ? initialVerse?.ayah : undefined;
    const [start, setStart] = useState(String(initialAyah ?? 1));
    const [end, setEnd] = useState(String(initialAyah ?? SURAHS[(initialVerse?.surah ?? 1) - 1].ayahCount));
    const [author, setAuthor] = useState(() => externalId
        ? ''
        : readExportName(PREFERRED_NAME_KEY) ?? readExportName(LEGACY_NAME_KEY) ?? '');
    const [prepared, setPrepared] = useState<RecitationShareFile | null>(null);
    const [pendingImport, setPendingImport] = useState<RecitationImport | null>(null);
    const [externalFallback, setExternalFallback] = useState<{ id: string; preview: RecitationImport }>();
    const [externalFeedback, setExternalFeedback] = useState<{ id: string; outcome: 'imported' | 'invalid' | 'saveError' }>();
    const [importComparison, setImportComparison] = useState<ImportComparison>();
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const [status, setStatus] = useState('');
    const input = useRef<HTMLInputElement>(null);
    const exportSection = useRef<HTMLElement>(null);
    const importSection = useRef<HTMLElement>(null);
    const scrollBody = useRef<HTMLDivElement>(null);
    const mounted = useRef(false);
    const externalLoading = externalImport?.loading === true;
    const externalOutcome = externalFeedback?.id === externalId ? externalFeedback?.outcome : undefined;
    const externalImported = externalOutcome === 'imported';
    const fallbackPreview = externalFallback?.id === externalId ? externalFallback?.preview : undefined;
    const externalPreview = externalLoading ? undefined : externalImport?.preview ?? fallbackPreview;
    const importPreview = externalId ? externalPreview : pendingImport;
    const incomingVerses = useMemo(() => importPreview ? getRecitationPackageVerses(importPreview) : [], [importPreview]);
    const incomingCoverage = useMemo(() => groupRecitationCoverage(incomingVerses), [incomingVerses]);
    const comparison = importComparison?.preview === importPreview ? importComparison?.details : undefined;

    useEffect(() => {
        if (!importPreview || externalImported) {
            setImportComparison(undefined);
            return;
        }
        let cancelled = false;
        void listStoredVersesForRecitationPackage(importPreview).then(savedVerses => {
            if (cancelled) return;
            const storedSurahs = new Set(savedVerses.map(verse => verse.surah));
            const storedKeys = new Set(savedVerses.map(verse => `${verse.surah}:${verse.ayah}`));
            const newVerseCounts = new Map<number, number>();
            for (const { surah, ayah } of incomingVerses) {
                if (!storedKeys.has(`${surah}:${ayah}`)) {
                    newVerseCounts.set(surah, (newVerseCounts.get(surah) ?? 0) + 1);
                }
            }
            setImportComparison({ preview: importPreview, details: { storedSurahs, newVerseCounts } });
        }).catch(() => {
            if (!cancelled) setImportComparison({ preview: importPreview, details: null });
        });
        return () => { cancelled = true; };
    }, [externalImported, importPreview, incomingVerses]);

    useEffect(() => {
        mounted.current = true;
        return () => { mounted.current = false; };
    }, []);

    useEffect(() => () => { void discardRecitationShareFile(prepared); }, [prepared]);

    useEffect(() => {
        if (externalId) return;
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
    }, [externalId, initialVerse, t.storageError]);

    useEffect(() => {
        if (!externalId && focusExport && own?.length) exportSection.current?.scrollIntoView({ block: 'start' });
    }, [externalId, focusExport, own]);

    useEffect(() => {
        if (externalId) {
            scrollBody.current?.scrollTo({ top: 0 });
            importSection.current?.focus({ preventScroll: true });
        }
    }, [externalId, externalImported, externalLoading]);

    const hasRecordings = Boolean(own?.length);
    const ownedSurahCounts = new Map<number, number>();
    for (const verse of own ?? []) {
        ownedSurahCounts.set(verse.surah, (ownedSurahCounts.get(verse.surah) ?? 0) + 1);
    }
    const surahs = [...ownedSurahCounts.keys()];
    const recordings = own?.filter(verse => verse.surah === surah) ?? [];
    const ayahCount = SURAHS[surah - 1].ayahCount;
    const startNumber = scope === 'surah' ? 1 : Number(start);
    const endNumber = scope === 'surah' ? ayahCount : Number(end);
    const rangeValid = Number.isInteger(startNumber) && Number.isInteger(endNumber)
        && startNumber >= 1 && startNumber <= endNumber && endNumber <= ayahCount;
    const multipleSurahs = scope === 'surahs';
    const selectedRecordings = multipleSurahs
        ? (own ?? []).filter(verse => selectedSurahs.has(verse.surah))
        : recordings.filter(verse => verse.ayah >= startNumber && verse.ayah <= endNumber);
    const available = selectedRecordings.length;
    const audioIncomplete = format === 'audio' && rangeValid && available < endNumber - startNumber + 1;
    const canPrepare = !busy && Boolean(author.trim()) && (multipleSurahs || rangeValid) && available > 0 && !audioIncomplete;
    const countText = (count: number) => count.toLocaleString(language);
    let selectionSummary = t.noRecordings;
    if (multipleSurahs && !selectedSurahs.size) {
        selectionSummary = t.chooseSurahs;
    } else if (!multipleSurahs && !rangeValid) {
        selectionSummary = t.badRange;
    } else if (available) {
        selectionSummary = `${t.available} ${countText(available)}`;
    }

    const changeExport = () => {
        setPrepared(null);
        setError('');
        setStatus('');
    };

    const prepare = async () => {
        if (!canPrepare) return;
        setBusy(true);
        changeExport();
        try {
            const range = {
                startSurah: surah, startAyah: startNumber, endSurah: surah, endAyah: endNumber,
            };
            const file = format === 'audio'
                ? await prepareRecitationAudio(range, recitationExportFileStem(author, language, selectedRecordings))
                : await createRecitationPackage(
                    author, multipleSurahs ? { surahs: [...selectedSurahs] } : range, language, readExportName(LEGACY_NAME_KEY),
                );
            if (!mounted.current) {
                await discardRecitationShareFile(file);
                return;
            }
            try { localStorage.setItem(PREFERRED_NAME_KEY, author.trim()); } catch { /* The file remains usable. */ }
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
        if (!file || busy || externalLoading || externalImport?.preview || externalImported) return;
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
        <section ref={importSection} aria-labelledby={externalId ? 'personal-recitation-title' : 'recitation-import-title'} tabIndex={externalId ? -1 : undefined}
            data-testid={externalId ? 'recitation-external-import' : undefined}
            className={externalId ? 'space-y-3 outline-none' : 'space-y-3 border-t border-[var(--dialog-line)] pt-4'}>
            {!externalId && <h3 id="recitation-import-title" className="font-bold">{t.import}</h3>}
            {externalLoading ? (
                <div className="space-y-3">
                    <p role="status" className="dialog-status flex items-center gap-2 text-sm">
                        <LoaderCircle aria-hidden="true" className="shrink-0 motion-safe:animate-spin" size={17} />
                        {t.loadingIncomingFile}
                    </p>
                    <button type="button" className={buttonStyle} onClick={onClose}>{t.cancel}</button>
                </div>
            ) : externalImported ? (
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
                            {incomingCoverage.length > 0 && (
                                <ul aria-label={t.incomingCoverage}
                                    className="max-h-52 divide-y divide-[var(--dialog-line)] overflow-y-auto text-sm">
                                    {incomingCoverage.map(({ surah, intervals }) => {
                                        const newCount = comparison?.newVerseCounts.get(surah) ?? 0;
                                        const comparisonLabel = comparison && (
                                            !comparison.storedSurahs.has(surah) ? t.newIncomingSurah
                                                : newCount > 0 ? t.newIncomingVerses(countText(newCount)) : t.knownIncomingVerses
                                        );
                                        return (
                                            <li key={surah} className="space-y-1 py-2">
                                                <p className="font-semibold">{translations[language]?.surahNames?.[surah - 1] ?? SURAHS[surah - 1].name}</p>
                                                <p>{t.incomingVerses(formatRecitationIntervals(intervals, language))}</p>
                                                {comparisonLabel && <p className="dialog-muted">{comparisonLabel}</p>}
                                            </li>
                                        );
                                    })}
                                </ul>
                            )}
                            {comparison === null && <p className="dialog-muted text-sm" role="status">{t.incomingComparisonError}</p>}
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
                    <h2 id="personal-recitation-title" className="modal-branded-title dialog-heading text-lg font-bold">
                        <ModalTitleIcon icon={externalId ? Download : Mic} />{externalId ? t.incoming : t.library}
                    </h2>
                    <AyahDialogButton language={language} label={t.close} disabled={busy} onClick={onClose} />
                </header>
                <div ref={scrollBody} className="min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain p-4">
                    <input ref={input} type="file" hidden data-testid="recitation-import-file" onChange={event => {
                        const file = event.currentTarget.files?.[0];
                        event.currentTarget.value = '';
                        void openImport(file);
                    }} />
                    {externalId ? importPanel : <>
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
                                    aria-describedby={format === 'mushaf' ? 'recitation-export-name-help' : undefined}
                                    onChange={event => { setAuthor(event.target.value); changeExport(); }} />
                            </label>
                            {format === 'mushaf' && <p id="recitation-export-name-help" className="dialog-muted text-sm">{t.authorNameHelp}</p>}
                            <fieldset className="space-y-1 text-sm" aria-describedby="recitation-format-help" disabled={busy}>
                                <legend className="mb-1">{t.exportFormat}</legend>
                                <label className="flex min-h-10 items-center gap-2">
                                    <input type="radio" data-testid="recitation-export-audio" name="recitation-export-format" checked={format === 'audio'}
                                        onChange={() => {
                                            setFormat('audio');
                                            if (multipleSurahs) setScope('surah');
                                            changeExport();
                                        }} />{t.audioFile}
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
                                {format === 'mushaf' && surahs.length > 1 && <label className="flex min-h-11 items-center gap-2">
                                    <input type="radio" name="recitation-export-scope" checked={multipleSurahs}
                                        onChange={() => { setScope('surahs'); changeExport(); }} />{t.multipleSurahs}
                                </label>}
                            </fieldset>
                            {multipleSurahs && <fieldset className="min-w-0 text-sm" disabled={busy}>
                                <legend className="mb-1">{t.surahsToInclude}</legend>
                                <div className="max-h-52 overflow-y-auto rounded-lg border border-[var(--dialog-line)] px-3">
                                    {surahs.map(number => (
                                        <label key={number} className="flex min-h-11 flex-wrap items-center gap-x-2 py-1">
                                            <input type="checkbox" checked={selectedSurahs.has(number)} onChange={event => {
                                                const checked = event.target.checked;
                                                setSelectedSurahs(previous => {
                                                    const next = new Set(previous);
                                                    if (checked) next.add(number);
                                                    else next.delete(number);
                                                    return next;
                                                });
                                                changeExport();
                                            }} />
                                            <span>{translations[language]?.surahNames?.[number - 1] ?? SURAHS[number - 1].name}</span>
                                            <span className="dialog-muted text-xs">{t.recordedCount(countText(ownedSurahCounts.get(number) ?? 0), countText(SURAHS[number - 1].ayahCount))}</span>
                                        </label>
                                    ))}
                                </div>
                            </fieldset>}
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
                                {selectionSummary}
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
                                <button type="submit" className={primaryStyle} disabled={!canPrepare}>{t.prepare}</button>
                            )}
                        </form>
                    </section>}
                    {importPanel}
                    {!focusExport && (
                        <ImportedRecitationLibrary language={language} disabled={busy} onOpenSurah={onOpenImportedSurah} />
                    )}
                    {busy && <p role="status" className="dialog-status text-sm">{t.processing}</p>}
                    {error && <p role="alert" className="dialog-status dialog-status--error dialog-surface-subtle rounded-lg p-2 text-sm">{error}</p>}
                    {status && <p role="status" className="dialog-status dialog-status--success dialog-surface-subtle rounded-lg p-2 text-sm">{status}</p>}
                    </>}
                </div>
            </section>
        </div>
    );
}
