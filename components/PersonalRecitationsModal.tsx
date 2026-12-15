import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { Download, LoaderCircle, Mic, Share2, Upload } from 'lucide-react';
import { SURAHS } from '../constants/surahData';
import { notesDirection } from '../i18n/ayahToolsText';
import { personalRecitationText } from '../i18n/personalRecitationText';
import { type Language, translations } from '../i18n/translations';
import {
    createRecitationPackage,
    getRecitationPackageVerses,
    inspectRecitationPackageTarget,
    readRecitationPackage,
    RECITATION_PACKAGE_EXTENSION,
    RECITATION_PACKAGE_MIME,
    RECITATION_READER_NAME_MAX_LENGTH,
    saveRecitationPackage,
    validReaderName,
    type RecitationImport,
} from '../services/personalRecitationPackage';
import { prepareRecitationAudio, RecitationAudioError } from '../services/personalRecitationAudio';
import { formatRecitationIntervals, groupRecitationCoverage, type RecitationSurahCoverage } from '../services/personalRecitationCoverage';
import { recitationExportFileStem } from '../services/personalRecitationNames';
import { canShareRecitation, discardRecitationShareFile, saveRecitationFile, shareRecitationFile, type RecitationShareFile } from '../services/personalRecitationSharing';
import {
    deleteAllOwnRecitations,
    deleteOwnRecitation,
    deleteOwnRecitationSurah,
    listOwnRecitationStorage,
    RecitationImportTargetChangedError,
    type LocalReciter,
    type RecitationVerse,
} from '../services/personalRecitations';
import AyahDialogButton from './AyahDialogButton';
import ImportedRecitationLibrary from './ImportedRecitationLibrary';
import ModalTitleIcon from './ModalTitleIcon';
import OwnRecitationLibrary, { type OwnRecitationDeleteTarget } from './OwnRecitationLibrary';

const LEGACY_NAME_KEY = 'mushaf-recitation-export-name';
const PREFERRED_NAME_KEY = 'mushaf-recitation-preferred-export-name';
const isWeb = !Capacitor.isNativePlatform();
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
    details: {
        reader: LocalReciter | null;
        sameNameElsewhere: boolean;
        storedSurahs: Set<number>;
        newVerseCounts: Map<number, number>;
    } | null;
};

type ExternalImportFeedback =
    | { id: string; outcome: 'invalid' | 'saveError' }
    | { id: string; outcome: 'imported'; reader: LocalReciter; coverage: RecitationSurahCoverage[] };

export default function PersonalRecitationsModal({
    language, initialVerse, focusExport = false, externalImport, onOpenRecording, onOpenImportedSurah, onOpenIncomingSurah, manualBackRef, onClose,
}: {
    language: Language;
    initialVerse?: RecitationVerse;
    focusExport?: boolean;
    externalImport?: { id: string; preview?: RecitationImport; loading?: boolean };
    onOpenRecording?: (verse: RecitationVerse) => void;
    onOpenImportedSurah?: (readerId: string, surah: number, firstRecordedAyah: number) => void;
    onOpenIncomingSurah?: (readerId: string, surah: number, firstRecordedAyah: number) => void;
    manualBackRef?: React.RefObject<(() => boolean) | null>;
    onClose: () => void;
}) {
    const t = personalRecitationText(language);
    const direction = notesDirection(language);
    const externalId = externalImport?.id;
    const libraryTabs = [
        { id: 'own', label: t.myRecordings },
        { id: 'imported', label: t.importedRecitersTab },
        { id: 'send', label: t.export },
    ] as const;
    const [libraryTab, setLibraryTab] = useState<typeof libraryTabs[number]['id']>(focusExport ? 'send' : 'own');
    const [manualImport, setManualImport] = useState(false);
    const [ownStorage, setOwnStorage] = useState<Awaited<ReturnType<typeof listOwnRecitationStorage>> | null>(null);
    const [ownLoadError, setOwnLoadError] = useState(false);
    const [reviewSurah, setReviewSurah] = useState(initialVerse?.surah);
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
    const [externalFeedback, setExternalFeedback] = useState<ExternalImportFeedback>();
    const [importComparison, setImportComparison] = useState<ImportComparison>();
    const [comparisonRevision, setComparisonRevision] = useState(0);
    const [rename, setRename] = useState<{ preview: RecitationImport; name: string }>();
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const [status, setStatus] = useState('');
    const input = useRef<HTMLInputElement>(null);
    const importSection = useRef<HTMLElement>(null);
    const importButton = useRef<HTMLButtonElement>(null);
    const restoreImportFocus = useRef(false);
    const scrollBody = useRef<HTMLDivElement>(null);
    const mounted = useRef(false);
    const importInFlight = useRef(false);
    const externalLoading = externalImport?.loading === true;
    const modalTitle = externalId ? t.incoming : manualImport ? t.importFile : t.recordingsLibrary;
    const currentExternalFeedback = externalFeedback?.id === externalId ? externalFeedback : undefined;
    const externalOutcome = currentExternalFeedback?.outcome;
    const received = currentExternalFeedback?.outcome === 'imported' ? currentExternalFeedback : undefined;
    const externalImported = Boolean(received);
    const fallbackPreview = externalFallback?.id === externalId ? externalFallback?.preview : undefined;
    const externalPreview = externalLoading ? undefined : externalImport?.preview ?? fallbackPreview;
    const importPreview = externalId ? externalPreview : pendingImport;
    const incomingVerses = useMemo(() => importPreview ? getRecitationPackageVerses(importPreview) : [], [importPreview]);
    const incomingCoverage = useMemo(() => groupRecitationCoverage(incomingVerses), [incomingVerses]);
    const openAfterImport = Boolean(externalId && onOpenIncomingSurah && incomingCoverage.length === 1);
    const comparison = importComparison?.preview === importPreview ? importComparison?.details : undefined;
    const renameDraft = rename?.preview === importPreview ? rename : undefined;
    const newName = validReaderName(renameDraft?.name);
    const canUseNewName = Boolean(newName && newName.normalize('NFC') !== importPreview?.authorName.normalize('NFC'));
    const hasNameConflict = Boolean(comparison?.reader || comparison?.sameNameElsewhere);
    const addRecordingsLabel = openAfterImport ? t.addAndOpenSurah : t.confirmImport;
    const importActionLabel = renameDraft ? t.importSaveAsNew : hasNameConflict ? t.importKeepName : addRecordingsLabel;
    const refreshComparison = () => {
        setImportComparison(undefined);
        setComparisonRevision(revision => revision + 1);
    };
    const closeManualImport = useCallback(() => {
        restoreImportFocus.current = true;
        setPendingImport(null);
        setRename(undefined);
        setError('');
        setStatus('');
        setManualImport(false);
    }, []);

    useEffect(() => {
        if (!manualBackRef || externalId || !manualImport) return;
        const goBack = () => {
            if (!busy && !importInFlight.current) closeManualImport();
            return true;
        };
        manualBackRef.current = goBack;
        return () => {
            if (manualBackRef.current === goBack) manualBackRef.current = null;
        };
    }, [busy, closeManualImport, externalId, manualBackRef, manualImport]);

    useEffect(() => {
        if (!importPreview || externalImported) {
            setImportComparison(undefined);
            return;
        }
        let cancelled = false;
        void inspectRecitationPackageTarget(importPreview).then(({ reader, sameNameElsewhere, verses: savedVerses }) => {
            if (cancelled) return;
            const storedSurahs = new Set(savedVerses.map(verse => verse.surah));
            const storedKeys = new Set(savedVerses.map(verse => `${verse.surah}:${verse.ayah}`));
            const newVerseCounts = new Map<number, number>();
            for (const { surah, ayah } of incomingVerses) {
                if (!storedKeys.has(`${surah}:${ayah}`)) {
                    newVerseCounts.set(surah, (newVerseCounts.get(surah) ?? 0) + 1);
                }
            }
            setImportComparison({ preview: importPreview, details: { reader, sameNameElsewhere, storedSurahs, newVerseCounts } });
        }).catch(() => {
            if (!cancelled) setImportComparison({ preview: importPreview, details: null });
        });
        return () => { cancelled = true; };
    }, [comparisonRevision, externalImported, importPreview, incomingVerses]);

    useEffect(() => {
        mounted.current = true;
        return () => { mounted.current = false; };
    }, []);

    useEffect(() => () => { void discardRecitationShareFile(prepared); }, [prepared]);

    useEffect(() => {
        if (externalId) return;
        let mounted = true;
        listOwnRecitationStorage().then(storage => {
            if (!mounted) return;
            setOwnStorage(storage);
            setOwnLoadError(false);
            const { verses } = storage;
            const first = verses[0];
            if (first && !(focusExport && initialVerse) && !verses.some(verse => verse.surah === initialVerse?.surah)) {
                setSurah(first.surah);
                setScope('surah');
                setStart('1');
                setEnd(String(SURAHS[first.surah - 1].ayahCount));
            }
        }).catch(() => {
            if (!mounted) return;
            setOwnStorage(null);
            setOwnLoadError(true);
        });
        return () => { mounted = false; };
    }, [externalId, focusExport, initialVerse]);

    useEffect(() => {
        if (externalId || manualImport) {
            scrollBody.current?.scrollTo({ top: 0 });
            importSection.current?.focus({ preventScroll: true });
        } else if (restoreImportFocus.current) {
            restoreImportFocus.current = false;
            importButton.current?.focus();
        }
    }, [externalId, externalImported, externalLoading, manualImport]);

    const own = ownStorage?.verses ?? (ownLoadError ? [] : null);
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

    const exportRecording = ({ surah, ayah }: RecitationVerse) => {
        changeExport();
        setSurah(surah);
        setFormat('mushaf');
        setScope('range');
        setStart(String(ayah));
        setEnd(String(ayah));
        setLibraryTab('send');
        scrollBody.current?.scrollTo({ top: 0 });
        scrollBody.current?.querySelector<HTMLButtonElement>('#recitation-tab-send')?.focus();
    };

    const removeOwnRecording = async (target: OwnRecitationDeleteTarget) => {
        setBusy(true);
        try {
            switch (target.kind) {
                case 'ayah':
                    await deleteOwnRecitation(target.verse.surah, target.verse.ayah);
                    break;
                case 'surah':
                    await deleteOwnRecitationSurah(target.surah);
                    break;
                case 'all':
                    await deleteAllOwnRecitations();
                    break;
            }
            if (!mounted.current) return;
            changeExport();
            try {
                const storage = await listOwnRecitationStorage();
                if (!mounted.current) return;
                setOwnStorage(storage);
                setOwnLoadError(false);
                const remaining = storage.bytesBySurah;
                const first = storage.verses[0];
                setSelectedSurahs(previous => new Set([...previous].filter(chapter => remaining.has(chapter))));
                if (scope === 'surahs' && remaining.size < 2) setScope('surah');
                if (first && !remaining.has(surah)) {
                    setSurah(first.surah);
                    setStart('1');
                    setEnd(String(SURAHS[first.surah - 1].ayahCount));
                    if (scope !== 'surahs') setScope('surah');
                }
            } catch {
                if (mounted.current) {
                    setOwnStorage(null);
                    setOwnLoadError(true);
                }
            }
        } finally {
            if (mounted.current) setBusy(false);
        }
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

    const send = async (action: (file: RecitationShareFile) => Promise<void | boolean>) => {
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
    const shareAvailable = prepared !== null && canShareRecitation(prepared);

    const openImport = async (file: File | undefined) => {
        if (!file || busy || importInFlight.current || externalLoading || externalImport?.preview || externalImported) return;
        importInFlight.current = true;
        setRename(undefined);
        setError('');
        if (externalId) {
            setExternalFallback(undefined);
            setExternalFeedback(undefined);
        } else {
            setPendingImport(null);
            setStatus('');
        }
        setBusy(true);
        try {
            const preview = await readRecitationPackage(file);
            if (!mounted.current) return;
            if (externalId) setExternalFallback({ id: externalId, preview });
            else setPendingImport(preview);
        } catch {
            if (!mounted.current) return;
            if (externalId) setExternalFeedback({ id: externalId, outcome: 'invalid' });
            else setError(t.invalidFile);
        } finally {
            importInFlight.current = false;
            if (mounted.current) setBusy(false);
        }
    };

    const confirmImport = async () => {
        if (!importPreview || !comparison || busy || importInFlight.current || externalImported || (renameDraft && !canUseNewName)) return;
        importInFlight.current = true;
        if (externalId) setExternalFeedback(undefined);
        setError('');
        setBusy(true);
        let reader: LocalReciter;
        try {
            reader = await saveRecitationPackage(importPreview, renameDraft
                ? { expectedReaderId: null, newName }
                : { expectedReaderId: comparison.reader?.id ?? null, expectedSameNameElsewhere: comparison.sameNameElsewhere });
        } catch (cause) {
            if (mounted.current) {
                if (cause instanceof RecitationImportTargetChangedError) {
                    if (renameDraft) setError(t.importNameUnavailable);
                    else {
                        setError(t.importTargetChanged);
                        refreshComparison();
                    }
                } else if (externalId) setExternalFeedback({ id: externalId, outcome: 'saveError' });
                else setError(t.importError);
            }
            return;
        } finally {
            importInFlight.current = false;
            if (mounted.current) setBusy(false);
        }
        if (!mounted.current) return;
        setRename(undefined);
        if (externalId) {
            setExternalFallback(previous => previous?.id === externalId ? undefined : previous);
            setExternalFeedback({ id: externalId, outcome: 'imported', reader, coverage: incomingCoverage });
            if (openAfterImport) {
                const chapter = incomingCoverage[0];
                onOpenIncomingSurah?.(reader.id, chapter.surah, chapter.intervals[0].first);
            }
        } else {
            setPendingImport(null);
            setStatus(t.imported);
        }
    };

    const importPanel = (
        <section ref={importSection} aria-labelledby="personal-recitation-title" tabIndex={-1}
            data-testid={externalId ? 'recitation-external-import' : undefined}
            className="space-y-3 outline-none">
            {externalLoading ? (
                <div className="space-y-3">
                    <p role="status" className="dialog-status flex items-center gap-2 text-sm">
                        <LoaderCircle aria-hidden="true" className="shrink-0 motion-safe:animate-spin" size={17} />
                        {t.loadingIncomingFile}
                    </p>
                    <button type="button" className={buttonStyle} onClick={onClose}>{t.cancel}</button>
                </div>
            ) : received ? (
                <>
                    <p role="status" className="dialog-status dialog-status--success dialog-surface-subtle rounded-lg p-2 text-sm">{t.imported}</p>
                    <p className="break-words font-semibold" dir="auto">{received.reader.name}</p>
                    {onOpenIncomingSurah && received.coverage.length > 1 && (
                        <>
                            <h3 id="recitation-received-surahs-title" className="font-semibold">{t.chooseReceivedSurah}</h3>
                            <ul aria-labelledby="recitation-received-surahs-title" className="max-h-56 space-y-2 overflow-y-auto">
                                {received.coverage.map(({ surah, intervals }) => {
                                    const name = translations[language]?.surahNames?.[surah - 1] ?? SURAHS[surah - 1].name;
                                    const coverageId = `recitation-received-surah-${surah}`;
                                    return (
                                        <li key={surah}>
                                            <button type="button" aria-label={name} aria-describedby={coverageId}
                                                className="dialog-action flex min-h-11 w-full flex-col items-start rounded-lg border px-3 py-2 text-start"
                                                onClick={() => onOpenIncomingSurah(received.reader.id, surah, intervals[0].first)}>
                                                <span className="font-semibold">{name}</span>
                                                <span id={coverageId} className="dialog-muted text-sm">{t.incomingVerses(formatRecitationIntervals(intervals, language))}</span>
                                            </button>
                                        </li>
                                    );
                                })}
                            </ul>
                        </>
                    )}
                </>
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
                            {comparison === undefined && <p role="status" className="dialog-muted text-sm">{t.loadingRecordings}</p>}
                            {comparison === null && (
                                <div className="space-y-1">
                                    <p className="dialog-muted text-sm" role="status">{t.incomingComparisonError}</p>
                                    <button type="button" className={buttonStyle} onClick={refreshComparison}>{translations[language].retry}</button>
                                </div>
                            )}
                            {hasNameConflict && !renameDraft && (
                                <p className="dialog-status dialog-surface-subtle rounded-lg border border-[var(--dialog-line)] p-2 text-sm" role="status">
                                    {comparison?.reader ? t.importReplaceWarning : t.importSameNameWarning}
                                </p>
                            )}
                            {renameDraft && (
                                <label className="block space-y-1 text-sm">
                                    <span>{t.importNewReaderName}</span>
                                    <input className={fieldStyle} dir="auto" autoFocus disabled={busy}
                                        maxLength={RECITATION_READER_NAME_MAX_LENGTH} value={renameDraft.name}
                                        onChange={event => {
                                            setRename({ preview: importPreview, name: event.target.value });
                                            setError('');
                                        }} />
                                </label>
                            )}
                            {error && <p role="alert" className="dialog-status dialog-status--error text-sm">{error}</p>}
                            <div className="flex flex-wrap gap-2">
                                <button type="button" className={primaryStyle}
                                    disabled={busy || !comparison || Boolean(renameDraft && !canUseNewName)} onClick={confirmImport}>
                                    {importActionLabel}
                                </button>
                                {hasNameConflict && !renameDraft && (
                                    <button type="button" className={buttonStyle} disabled={busy} onClick={() => {
                                        setRename({ preview: importPreview, name: importPreview.authorName });
                                        setError('');
                                    }}>{t.importSaveAsNew}</button>
                                )}
                                <button type="button" className={buttonStyle} disabled={busy} onClick={() => {
                                    setError('');
                                    if (renameDraft) setRename(undefined);
                                    else if (externalId) onClose();
                                    else setPendingImport(null);
                                }}>
                                    {t.cancel}
                                </button>
                            </div>
                        </div>
                    ) : (
                        <div className="flex flex-wrap gap-2">
                            <button type="button" className={buttonStyle} disabled={busy} onClick={() => input.current?.click()}
                                aria-describedby={manualImport ? 'recitation-import-help' : undefined}>
                                <Upload size={17} aria-hidden="true" />{t.chooseFile}
                            </button>
                            {externalId && <button type="button" className={buttonStyle} disabled={busy} onClick={onClose}>{t.cancel}</button>}
                        </div>
                    )}
                    {externalId && busy && <p role="status" className="dialog-status text-sm">{t.processing}</p>}
                </>
            )}
        </section>
    );

    return (
        <div dir={direction} className="app-modal dialog-harmonized fixed inset-0 z-[1600] flex"
            onKeyDown={event => {
                if (event.key !== 'Escape') return;
                event.stopPropagation();
                if (busy || importInFlight.current) return;
                if (manualImport) closeManualImport();
                else onClose();
            }}>
            <section role="dialog" aria-modal="true" aria-labelledby="personal-recitation-title" data-personal-recitations
                className="modal-size-large modal-fit-content flex flex-col border border-[var(--dialog-line)]">
                <header className="modal-standard-header shrink-0 justify-between border-b border-[var(--dialog-line)]">
                    <h2 id="personal-recitation-title" className="modal-branded-title dialog-heading text-lg font-bold">
                        <ModalTitleIcon icon={externalId || manualImport ? Download : Mic} />{modalTitle}
                    </h2>
                    <AyahDialogButton language={language} label={t.close} disabled={busy} onClick={onClose} />
                </header>
                <div ref={scrollBody} className="min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain p-4">
                    {(externalId || manualImport) && (
                        <input ref={input} type="file" hidden data-testid="recitation-import-file"
                            accept={isWeb ? `${RECITATION_PACKAGE_EXTENSION},${RECITATION_PACKAGE_MIME}` : undefined} onChange={event => {
                            const file = event.currentTarget.files?.[0];
                            event.currentTarget.value = '';
                            void openImport(file);
                        }} />
                    )}
                    {externalId ? importPanel : manualImport ? <>
                        <button type="button" className={buttonStyle} disabled={busy} onClick={closeManualImport}>{t.backToRecordingsLibrary}</button>
                        {!importPreview && <div id="recitation-import-help" className="dialog-muted space-y-2 text-sm leading-relaxed">
                            {isWeb ? <p>{t.packageHelp}</p> : <>
                                <p>{t.importFileHelp}</p>
                                <p>{t.importWhatsAppHelp}</p>
                            </>}
                            <p>{t.importFileExtension} <bdi dir="ltr" className="font-medium">{RECITATION_PACKAGE_EXTENSION}</bdi></p>
                        </div>}
                        {importPanel}
                    </> : <>
                    <div role="tablist" aria-label={t.recordingsLibrary} className="grid grid-cols-3 border-b border-[var(--dialog-line)]"
                        onKeyDown={event => {
                            const key = event.key;
                            if (busy || !['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(key)) return;
                            const current = libraryTabs.findIndex(tab => tab.id === libraryTab);
                            const offset = (key === 'ArrowRight') === (direction === 'ltr') ? 1 : -1;
                            const last = libraryTabs.length - 1;
                            const nextIndex = key === 'Home' ? 0 : key === 'End' ? last
                                : (current + offset + libraryTabs.length) % libraryTabs.length;
                            const next = libraryTabs[nextIndex].id;
                            event.preventDefault();
                            setLibraryTab(next);
                            event.currentTarget.querySelector<HTMLButtonElement>(`#recitation-tab-${next}`)?.focus();
                        }}>
                        {libraryTabs.map(({ id, label }) => (
                            <button key={id} id={`recitation-tab-${id}`} type="button" role="tab"
                                aria-selected={libraryTab === id} aria-controls={`recitation-panel-${id}`}
                                tabIndex={libraryTab === id ? 0 : -1} disabled={busy}
                                className="flex min-h-11 min-w-0 items-center justify-center border-b-2 border-transparent px-2 py-2 text-center text-sm font-medium leading-tight text-[var(--dialog-muted)] focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--dialog-accent)] disabled:opacity-50 aria-selected:border-[var(--dialog-accent)] aria-selected:bg-[var(--dialog-selected)] aria-selected:text-[var(--dialog-ink)]"
                                onClick={() => setLibraryTab(id)}>
                                <span className="min-w-0 [overflow-wrap:anywhere]">{label}</span>
                            </button>
                        ))}
                    </div>
                    <section id="recitation-panel-own" role="tabpanel" aria-labelledby="recitation-tab-own" aria-describedby="recitation-own-help"
                        hidden={libraryTab !== 'own'} className="space-y-5">
                        {libraryTab === 'own' && (
                            <OwnRecitationLibrary language={language} storage={ownStorage} loadError={ownLoadError} busy={busy}
                                reviewSurah={reviewSurah} onSelectSurah={setReviewSurah}
                                onOpenRecording={onOpenRecording} onShareRecording={isWeb ? exportRecording : undefined}
                                onDelete={removeOwnRecording} />
                        )}
                    </section>
                    <section id="recitation-panel-imported" role="tabpanel" aria-labelledby="recitation-tab-imported" aria-describedby="recitation-imported-help"
                        hidden={libraryTab !== 'imported'} className="space-y-3">
                        {libraryTab === 'imported' && <>
                            <ImportedRecitationLibrary language={language} disabled={busy} importButtonRef={importButton}
                                onOpenSurah={onOpenImportedSurah} onImport={() => {
                                    setError('');
                                    setStatus('');
                                    setManualImport(true);
                                }} />
                            <p id="recitation-imported-help" className="dialog-muted text-sm leading-relaxed">{t.importedRecitersHelp}</p>
                        </>}
                    </section>
                    <section id="recitation-panel-send" role="tabpanel" aria-labelledby="recitation-tab-send" aria-describedby="recitation-send-help"
                        hidden={libraryTab !== 'send'} className="space-y-3">
                    {libraryTab === 'send' && <>
                        <p id="recitation-send-help" className="dialog-muted text-sm leading-relaxed">{t.sendRecordingsHelp}</p>
                        {own === null && <p className="dialog-muted text-sm" role="status">{t.loadingRecordings}</p>}
                        {ownLoadError && <p role="alert" className="dialog-status dialog-status--error text-sm">{t.storageError}</p>}
                        {!ownLoadError && own?.length === 0 && <p className="dialog-muted text-sm">{t.noOwnRecordedSurahs}</p>}
                        {hasRecordings && (
                        <form className="space-y-3" onSubmit={event => { event.preventDefault(); void prepare(); }}>
                            <label className="block space-y-1 text-sm">
                                <span>{t.author}</span>
                                <input dir="auto" className={fieldStyle} required disabled={busy} value={author} maxLength={RECITATION_READER_NAME_MAX_LENGTH}
                                    aria-describedby={format === 'mushaf' ? 'recitation-export-name-help' : undefined}
                                    onChange={event => { setAuthor(event.target.value); changeExport(); }} />
                            </label>
                            {format === 'mushaf' && <p id="recitation-export-name-help" className="dialog-muted text-sm leading-relaxed">{t.authorNameHelp}</p>}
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
                            {!multipleSurahs && (
                                <label className="block space-y-1 text-sm">
                                    <span>{t.surah}</span>
                                    <select className={fieldStyle} disabled={busy} value={surah} onChange={event => {
                                        const next = Number(event.target.value);
                                        setSurah(next);
                                        setStart('1');
                                        setEnd(String(SURAHS[next - 1].ayahCount));
                                        changeExport();
                                    }}>
                                        {(ownedSurahCounts.has(surah) ? surahs : [surah, ...surahs]).map(number => (
                                            <option key={number} value={number}>{translations[language]?.surahNames?.[number - 1] ?? SURAHS[number - 1].name}</option>
                                        ))}
                                    </select>
                                </label>
                            )}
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
                                        {shareAvailable && (
                                            <button type="button" className={primaryStyle} disabled={busy} onClick={() => void send(shareRecitationFile)}>
                                                <Share2 size={17} aria-hidden="true" />{t.share}
                                            </button>
                                        )}
                                        <button type="button" className={isWeb && !shareAvailable ? primaryStyle : buttonStyle}
                                            disabled={busy} onClick={() => void send(saveRecitationFile)}>
                                            <Download size={17} aria-hidden="true" />{t.download}
                                        </button>
                                    </div>
                                </div>
                            ) : (
                                <button type="submit" className={primaryStyle} disabled={!canPrepare}>{t.prepare}</button>
                            )}
                        </form>
                        )}
                    </>}
                    </section>
                    </>}
                    {!externalId && (manualImport || libraryTab === 'send') && <>
                        {busy && <p role="status" className="dialog-status text-sm">{t.processing}</p>}
                        {error && !importPreview && <p role="alert" className="dialog-status dialog-status--error dialog-surface-subtle rounded-lg p-2 text-sm">{error}</p>}
                        {status && <p role="status" className="dialog-status dialog-status--success dialog-surface-subtle rounded-lg p-2 text-sm">{status}</p>}
                    </>}
                </div>
            </section>
        </div>
    );
}
