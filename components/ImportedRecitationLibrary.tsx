import { useEffect, useId, useRef, useState, type Ref } from 'react';
import { Download, Trash2, X } from 'lucide-react';
import { SURAHS } from '../constants/surahData';
import { formatRecitationMessage, personalRecitationText } from '../i18n/personalRecitationText';
import { translations, type Language } from '../i18n/translations';
import { formatRecitationIntervals, groupRecitationCoverage, type RecitationSurahCoverage } from '../services/personalRecitationCoverage';
import {
    deleteAllImportedReciters,
    deleteImportedReciter,
    deleteImportedReciterSurah,
    listImportedReciterStorage,
    listReciterRecitations,
    subscribeLocalRecitations,
    type LocalReciter,
} from '../services/personalRecitations';
import { formatStorageSize, RECITATION_DELETE_NOTICE_MS } from '../utils/recitationStorage';

type StorageSnapshot = Awaited<ReturnType<typeof listImportedReciterStorage>>;

interface CoverageSnapshot {
    storage: StorageSnapshot;
    readerId: string;
    groups: RecitationSurahCoverage[] | null;
}

type DeleteTarget = { kind: 'reader'; reader: LocalReciter }
    | { kind: 'surah'; reader: LocalReciter; surah: number; name: string }
    | { kind: 'all' };
type Deletion = { target: DeleteTarget; triggerId: string; phase: 'confirm' | 'deleting' | 'error' };

const buttonStyle = 'dialog-action inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border px-3 py-2 text-sm font-semibold disabled:opacity-50';
const dangerStyle = `${buttonStyle} dialog-action--danger`;

export default function ImportedRecitationLibrary({ language, disabled, importButtonRef, onImport, onOpenSurah }: {
    language: Language;
    disabled?: boolean;
    importButtonRef: Ref<HTMLButtonElement>;
    onImport: () => void;
    onOpenSurah?: (readerId: string, surah: number, firstRecordedAyah: number) => void;
}) {
    const t = personalRecitationText(language);
    const coverageId = useId();
    const confirmId = useId();
    const mounted = useRef(false);
    const writing = useRef(false);
    const cancelButton = useRef<HTMLButtonElement>(null);
    const storageSummary = useRef<HTMLDListElement>(null);
    const restoreFocus = useRef<string | undefined>(undefined);
    const [preferredReader, setPreferredReader] = useState<string>();
    const [storage, setStorage] = useState<StorageSnapshot>();
    const [coverage, setCoverage] = useState<CoverageSnapshot>();
    const [failed, setFailed] = useState(false);
    const [refreshRequest, setRefreshRequest] = useState(0);
    const [deletion, setDeletion] = useState<Deletion>();
    const [deleted, setDeleted] = useState<DeleteTarget['kind']>();

    const selectedReader = storage?.readers.find(({ id }) => id === preferredReader) ?? storage?.readers[0];
    const selectedReaderId = selectedReader?.id;
    const currentCoverage = coverage && coverage.storage === storage && coverage.readerId === selectedReaderId
        ? coverage.groups : undefined;
    const deleting = deletion?.phase === 'deleting';
    const managementDisabled = disabled || Boolean(deletion);
    const successMessage = deleted && {
        reader: t.importedReciterDeleted,
        surah: t.importedSurahDeleted,
        all: t.allImportedRecitersDeleted,
    }[deleted];

    let confirmation: { question: string; action: string } | undefined;
    if (deletion) {
        const { target } = deletion;
        switch (target.kind) {
            case 'surah':
                confirmation = {
                    question: formatRecitationMessage(t.confirmDeleteImportedSurah, {
                        surah: target.name, reader: `\u2068${target.reader.name}\u2069`,
                    }),
                    action: formatRecitationMessage(t.deleteImportedSurah, { surah: target.name }),
                };
                break;
            case 'reader':
                confirmation = {
                    question: formatRecitationMessage(t.confirmDeleteImportedReciter, { reader: `\u2068${target.reader.name}\u2069` }),
                    action: t.deleteImportedReciter,
                };
                break;
            case 'all':
                confirmation = { question: t.confirmDeleteAllImportedReciters, action: t.deleteAllImportedReciters };
                break;
        }
    }

    useEffect(() => {
        mounted.current = true;
        return () => { mounted.current = false; };
    }, []);

    useEffect(() => {
        if (!deleted) return;
        const timeout = window.setTimeout(() => setDeleted(undefined), RECITATION_DELETE_NOTICE_MS);
        return () => window.clearTimeout(timeout);
    }, [deleted]);

    useEffect(() => {
        let active = true;
        let revision = 0;
        const refresh = async () => {
            const request = ++revision;
            try {
                const snapshot = await listImportedReciterStorage();
                if (!active || request !== revision) return;
                setStorage(snapshot);
                setFailed(false);
            } catch {
                if (active && request === revision) setFailed(true);
            }
        };
        const unsubscribe = subscribeLocalRecitations(() => {
            if (!writing.current) void refresh();
        });
        void refresh();
        return () => {
            active = false;
            unsubscribe();
        };
    }, [refreshRequest]);

    useEffect(() => {
        if (!storage || !selectedReaderId) return;
        let active = true;
        void listReciterRecitations(selectedReaderId).then(verses => {
            if (active) setCoverage({ storage, readerId: selectedReaderId, groups: groupRecitationCoverage(verses) });
        }).catch(() => {
            if (active) setCoverage({ storage, readerId: selectedReaderId, groups: null });
        });
        return () => { active = false; };
    }, [selectedReaderId, storage]);

    useEffect(() => {
        if (deletion?.phase === 'confirm') {
            cancelButton.current?.focus();
            return;
        }
        if (deletion || !restoreFocus.current || !storage) return;
        const target = document.getElementById(restoreFocus.current) ?? storageSummary.current;
        restoreFocus.current = undefined;
        target?.focus();
    }, [deletion, storage]);

    const startDeletion = (target: DeleteTarget, triggerId: string) => {
        if (managementDisabled) return;
        setDeleted(undefined);
        setDeletion({ target, triggerId, phase: 'confirm' });
    };

    const cancelDeletion = () => {
        if (!deletion || deleting || writing.current) return;
        restoreFocus.current = deletion.triggerId;
        setDeletion(undefined);
    };

    const confirmDeletion = async () => {
        if (!deletion || disabled || deleting || writing.current) return;
        const { target } = deletion;
        writing.current = true;
        setDeletion({ ...deletion, phase: 'deleting' });
        try {
            switch (target.kind) {
                case 'surah':
                    await deleteImportedReciterSurah(target.reader.id, target.surah);
                    break;
                case 'reader':
                    await deleteImportedReciter(target.reader.id);
                    break;
                case 'all':
                    await deleteAllImportedReciters();
                    break;
            }
            if (!mounted.current) return;
            restoreFocus.current = `${confirmId}-summary`;
            setStorage(undefined);
            if (target.kind !== 'surah') {
                setPreferredReader(preferred => target.kind === 'all' || preferred === target.reader.id ? undefined : preferred);
            }
            setDeleted(target.kind);
            setDeletion(undefined);
        } catch {
            if (mounted.current) setDeletion({ ...deletion, phase: 'error' });
        } finally {
            writing.current = false;
            if (mounted.current) setRefreshRequest(request => request + 1);
        }
    };

    return (
        <div className="space-y-3">
            {storage && !failed && !selectedReader && <p className="dialog-muted text-sm">{t.noImportedRecordings}</p>}
            <button ref={importButtonRef} type="button" className={`${buttonStyle} dialog-action--primary`}
                disabled={managementDisabled} onClick={onImport}>
                <Download size={17} aria-hidden="true" />{t.importFile}
            </button>
            {failed ? <p role="alert" className="dialog-status dialog-status--error text-sm">{t.storageError}</p>
                : !storage ? <p role="status" className="dialog-muted text-sm">{t.loadingRecordings}</p>
                : <>
                    <dl id={`${confirmId}-summary`} ref={storageSummary} tabIndex={-1} className="dialog-surface-subtle space-y-2 rounded-lg px-3 py-2 text-sm" aria-live="polite">
                        <div className="flex flex-wrap justify-between gap-x-3">
                            <dt>{t.receivedRecordingsSize}</dt>
                            <dd className="font-semibold" data-imported-recordings-bytes={storage.totalBytes}>
                                <bdi>{formatStorageSize(storage.totalBytes, language)}</bdi>
                            </dd>
                        </div>
                        {selectedReader && (
                            <div className="flex flex-wrap justify-between gap-x-3">
                                <dt>{t.readerRecordingsSize}</dt>
                                <dd className="font-semibold" data-imported-reader-bytes={selectedReader.bytes}>
                                    <bdi>{formatStorageSize(selectedReader.bytes, language)}</bdi>
                                </dd>
                            </div>
                        )}
                    </dl>
                    {selectedReader && <>
                        <label className="block space-y-1 text-sm">
                            <span>{t.importedReader}</span>
                            <select className="dialog-field min-h-11 w-full rounded-lg border px-3 py-2" dir="auto"
                                disabled={managementDisabled} value={selectedReader.id} onChange={event => setPreferredReader(event.target.value)}>
                                {storage.readers.map(reader => <option key={reader.id} value={reader.id}>{reader.name}</option>)}
                            </select>
                        </label>
                        {currentCoverage === undefined ? <p role="status" className="dialog-muted text-sm">{t.loadingRecordings}</p>
                            : currentCoverage === null ? <p role="alert" className="dialog-status dialog-status--error text-sm">{t.storageError}</p>
                            : !currentCoverage.length ? <p className="dialog-muted text-sm">{t.noReaderSurahs}</p>
                            : <ul className="max-h-56 space-y-1 overflow-y-auto">
                                {currentCoverage.map(({ surah, verseCount, intervals }) => {
                                    const chapter = SURAHS[surah - 1];
                                    const name = translations[language]?.surahNames?.[surah - 1] ?? chapter.name;
                                    const descriptionId = `${coverageId}-${surah}`;
                                    const deleteLabel = formatRecitationMessage(t.deleteImportedSurah, { surah: name });
                                    const detail = <>
                                        <span className="block font-semibold">{name}</span>
                                        <span id={descriptionId} className="block">
                                            {verseCount === chapter.ayahCount ? <span className="dialog-muted">{t.fullCoverage}</span> : <>
                                                <span className="dialog-muted block">{t.recordedCount(verseCount.toLocaleString(language), chapter.ayahCount.toLocaleString(language))}</span>
                                                <span className="block">{formatRecitationIntervals(intervals, language)}</span>
                                        </>}
                                    </span>
                                </>;
                                return (
                                    <li key={surah} className="dialog-surface-subtle flex items-stretch rounded-lg border border-[var(--dialog-line)] text-sm">
                                        {onOpenSurah ? (
                                            <button type="button" aria-label={name} aria-describedby={descriptionId} disabled={managementDisabled}
                                                className="dialog-action min-h-11 min-w-0 flex-1 rounded-s-lg px-3 py-2 text-start disabled:opacity-50"
                                                onClick={() => onOpenSurah(selectedReader.id, surah, intervals[0].first)}>
                                                {detail}
                                            </button>
                                        ) : <div className="min-w-0 flex-1 px-3 py-2">{detail}</div>}
                                        <button id={`${confirmId}-delete-surah-${surah}`} type="button" aria-label={deleteLabel} title={deleteLabel}
                                            disabled={managementDisabled}
                                            className="dialog-action dialog-action--danger flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-e-lg border-s border-[var(--dialog-line)] disabled:opacity-50"
                                            onClick={event => startDeletion({ kind: 'surah', reader: selectedReader, surah, name }, event.currentTarget.id)}>
                                            <X size={18} aria-hidden="true" />
                                        </button>
                                    </li>
                                );
                            })}
                        </ul>}
                    </>}
                </>}
            {deletion && confirmation ? (
                <div role="group" aria-labelledby={confirmId} className="dialog-surface-subtle space-y-2 rounded-lg border p-3"
                    onKeyDown={event => {
                        if (event.key !== 'Escape') return;
                        event.preventDefault();
                        event.stopPropagation();
                        cancelDeletion();
                    }}>
                    <p id={confirmId} className="break-words text-sm font-semibold">{confirmation.question}</p>
                    {deletion.phase === 'error' && <p role="alert" className="dialog-status dialog-status--error text-sm">{t.deleteImportedReciterError}</p>}
                    {deleting && <p role="status" className="dialog-status text-sm">{t.deletingImportedReciter}</p>}
                    <div className="flex flex-wrap gap-2">
                        <button type="button" className={dangerStyle} disabled={disabled || deleting} onClick={() => void confirmDeletion()}>
                            {confirmation.action}
                        </button>
                        <button ref={cancelButton} type="button" className={buttonStyle} disabled={deleting} onClick={cancelDeletion}>{t.cancel}</button>
                    </div>
                </div>
            ) : !failed && selectedReader && (
                <div className="flex flex-wrap gap-2">
                    <button id={`${confirmId}-delete-reader`} type="button" className={dangerStyle} disabled={disabled}
                        onClick={event => startDeletion({ kind: 'reader', reader: selectedReader }, event.currentTarget.id)}>
                        <Trash2 size={16} aria-hidden="true" />{t.deleteImportedReciter}
                    </button>
                    <button id={`${confirmId}-delete-all`} type="button" className={dangerStyle} disabled={disabled}
                        onClick={event => startDeletion({ kind: 'all' }, event.currentTarget.id)}>
                        {t.deleteAllImportedReciters}
                    </button>
                </div>
            )}
            {successMessage && <p role="status" className="dialog-status dialog-status--success text-sm">{successMessage}</p>}
        </div>
    );
}
