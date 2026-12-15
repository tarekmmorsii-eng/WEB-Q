import { useEffect, useId, useRef, useState } from 'react';
import { Headphones, Share2, X } from 'lucide-react';
import { SURAHS } from '../constants/surahData';
import { ayahVoiceRecorderText } from '../i18n/ayahVoiceRecorderText';
import { formatRecitationMessage, personalRecitationText } from '../i18n/personalRecitationText';
import { translations, type Language } from '../i18n/translations';
import type { listOwnRecitationStorage, RecitationVerse } from '../services/personalRecitations';
import { formatStorageSize, RECITATION_DELETE_NOTICE_MS } from '../utils/recitationStorage';

export type OwnRecitationDeleteTarget = { kind: 'ayah'; verse: RecitationVerse }
    | { kind: 'surah'; surah: number }
    | { kind: 'all' };

interface OwnRecitationLibraryProps {
    language: Language;
    storage: Awaited<ReturnType<typeof listOwnRecitationStorage>> | null;
    loadError: boolean;
    busy: boolean;
    reviewSurah?: number;
    onSelectSurah: (surah: number) => void;
    onOpenRecording?: (verse: RecitationVerse) => void;
    onShareRecording?: (verse: RecitationVerse) => void;
    onDelete: (target: OwnRecitationDeleteTarget) => Promise<void>;
}

interface Deletion {
    target: OwnRecitationDeleteTarget;
    triggerId: string;
    phase: 'confirm' | 'deleting' | 'error';
}

const buttonStyle = 'dialog-action inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border px-3 py-2 text-sm font-semibold disabled:opacity-50';
const dangerStyle = `${buttonStyle} dialog-action--danger`;
const recordingStyle = 'min-h-11 min-w-0 flex-1 rounded-s-lg px-3 py-2 text-start text-sm font-semibold';

export default function OwnRecitationLibrary({
    language, storage, loadError, busy, reviewSurah, onSelectSurah, onOpenRecording, onShareRecording, onDelete,
}: OwnRecitationLibraryProps) {
    const t = personalRecitationText(language);
    const recorder = ayahVoiceRecorderText(language);
    const confirmId = useId();
    const mounted = useRef(false);
    const writing = useRef(false);
    const cancelButton = useRef<HTMLButtonElement>(null);
    const storageSummary = useRef<HTMLDListElement>(null);
    const restoreFocus = useRef<string | undefined>(undefined);
    const [deletion, setDeletion] = useState<Deletion>();
    const [deleted, setDeleted] = useState<OwnRecitationDeleteTarget['kind']>();

    const chapters = storage ? [...storage.bytesBySurah.keys()].sort((first, second) => first - second) : [];
    const selectedSurah = reviewSurah !== undefined && storage?.bytesBySurah.has(reviewSurah) ? reviewSurah : chapters[0];
    const recordings = storage?.verses.filter(verse => verse.surah === selectedSurah) ?? [];
    const selectedBytes = selectedSurah === undefined ? 0 : storage?.bytesBySurah.get(selectedSurah) ?? 0;
    const deleting = deletion?.phase === 'deleting';
    const managementDisabled = busy || Boolean(deletion);
    const surahName = (number: number) => translations[language]?.surahNames?.[number - 1] ?? SURAHS[number - 1].name;
    const countText = (count: number) => count.toLocaleString(language);
    const successMessage = deleted && {
        ayah: recorder.deleted,
        surah: t.importedSurahDeleted,
        all: t.allOwnRecordingsDeleted,
    }[deleted];

    let confirmation: { question: string; action: string } | undefined;
    if (deletion) {
        const { target } = deletion;
        switch (target.kind) {
            case 'ayah': {
                const values = { ayah: countText(target.verse.ayah), surah: surahName(target.verse.surah) };
                confirmation = {
                    question: formatRecitationMessage(t.confirmDeleteOwnAyahRecording, values),
                    action: formatRecitationMessage(t.deleteOwnAyahRecording, values),
                };
                break;
            }
            case 'surah': {
                const values = { surah: surahName(target.surah) };
                confirmation = {
                    question: formatRecitationMessage(t.confirmDeleteOwnSurahRecordings, values),
                    action: formatRecitationMessage(t.deleteImportedSurah, values),
                };
                break;
            }
            case 'all':
                confirmation = { question: t.confirmDeleteAllOwnRecordings, action: t.deleteAllOwnRecordings };
                break;
        }
    }

    useEffect(() => {
        mounted.current = true;
        return () => { mounted.current = false; };
    }, []);

    useEffect(() => {
        if (!deleted) return;
        const timer = window.setTimeout(() => setDeleted(undefined), RECITATION_DELETE_NOTICE_MS);
        return () => window.clearTimeout(timer);
    }, [deleted]);

    useEffect(() => {
        if (deletion?.phase === 'confirm') {
            cancelButton.current?.focus();
            return;
        }
        if (busy || deletion || !restoreFocus.current || !storage) return;
        const target = document.getElementById(restoreFocus.current) ?? storageSummary.current;
        restoreFocus.current = undefined;
        target?.focus();
    }, [busy, deletion, storage]);

    function startDeletion(target: OwnRecitationDeleteTarget, triggerId: string) {
        if (managementDisabled || writing.current) return;
        setDeleted(undefined);
        setDeletion({ target, triggerId, phase: 'confirm' });
    }

    function cancelDeletion() {
        if (!deletion || deleting || writing.current) return;
        restoreFocus.current = deletion.triggerId;
        setDeletion(undefined);
    }

    async function confirmDeletion() {
        if (!deletion || busy || deleting || writing.current) return;
        writing.current = true;
        setDeletion({ ...deletion, phase: 'deleting' });
        try {
            await onDelete(deletion.target);
            if (!mounted.current) return;
            restoreFocus.current = `${confirmId}-summary`;
            setDeleted(deletion.target.kind);
            setDeletion(undefined);
        } catch {
            if (mounted.current) setDeletion({ ...deletion, phase: 'error' });
        } finally {
            writing.current = false;
        }
    }

    return (
        <div className="space-y-3">
            <p id="recitation-own-help" className="dialog-muted text-sm leading-relaxed">{t.myRecordingsHelp}</p>
            {loadError ? <p role="alert" className="dialog-status dialog-status--error text-sm">{t.storageError}</p>
                : !storage ? <p role="status" className="dialog-muted text-sm">{t.loadingRecordings}</p>
                : <>
                    <dl id={`${confirmId}-summary`} ref={storageSummary} tabIndex={-1}
                        className="dialog-surface-subtle space-y-2 rounded-lg px-3 py-2 text-sm" aria-live="polite">
                        <div className="flex flex-wrap justify-between gap-x-3">
                            <dt>{t.ownRecordingsSize}</dt>
                            <dd className="font-semibold" data-own-recordings-bytes={storage.totalBytes}>
                                <bdi>{formatStorageSize(storage.totalBytes, language)}</bdi>
                            </dd>
                        </div>
                        {selectedSurah !== undefined && (
                            <div className="flex flex-wrap justify-between gap-x-3">
                                <dt>{t.ownSurahRecordingsSize}</dt>
                                <dd className="font-semibold" data-own-surah-bytes={selectedBytes}>
                                    <bdi>{formatStorageSize(selectedBytes, language)}</bdi>
                                </dd>
                            </div>
                        )}
                    </dl>
                    {selectedSurah === undefined ? <p className="dialog-muted text-sm">{t.noOwnRecordedSurahs}</p> : <>
                        <label className="block space-y-1 text-sm">
                            <span>{t.surah}</span>
                            <select className="dialog-field min-h-11 w-full rounded-lg border px-3 py-2"
                                disabled={managementDisabled} value={selectedSurah} onChange={event => onSelectSurah(Number(event.target.value))}>
                                {chapters.map(number => <option key={number} value={number}>{surahName(number)}</option>)}
                            </select>
                        </label>
                        <p className="dialog-muted text-sm" aria-live="polite">
                            {t.recordedCount(countText(recordings.length), countText(SURAHS[selectedSurah - 1].ayahCount))}
                        </p>
                        <ul className="max-h-44 space-y-1 overflow-y-auto">
                            {recordings.map(verse => {
                                const ayah = countText(verse.ayah);
                                const verseKey = `${verse.surah}:${verse.ayah}`;
                                const deleteLabel = formatRecitationMessage(t.deleteOwnAyahRecording, { ayah });
                                const verseLabel = formatRecitationMessage(t.fileNames.ayah, { ayah });
                                return (
                                    <li key={verseKey} className="dialog-surface-subtle flex items-stretch rounded-lg border border-[var(--dialog-line)]">
                                        {onOpenRecording ? (
                                            <button type="button" data-recitation-verse={verseKey} disabled={managementDisabled}
                                                className={`dialog-action flex items-center gap-2 disabled:opacity-50 ${recordingStyle}`}
                                                onClick={() => onOpenRecording(verse)}>
                                                <Headphones size={17} aria-hidden="true" />
                                                {t.openRecording(ayah)}
                                            </button>
                                        ) : (
                                            <span data-recitation-verse={verseKey} className={`flex items-center ${recordingStyle}`}>
                                                {verseLabel}
                                            </span>
                                        )}
                                        {onShareRecording && (
                                            <button type="button" aria-label={`${recorder.share} · ${verseLabel}`} title={recorder.share}
                                                disabled={managementDisabled}
                                                className="dialog-action flex min-h-11 min-w-11 shrink-0 items-center justify-center border-s border-[var(--dialog-line)] disabled:opacity-50"
                                                onClick={() => onShareRecording(verse)}>
                                                <Share2 size={17} aria-hidden="true" />
                                            </button>
                                        )}
                                        <button id={`${confirmId}-delete-${verseKey}`} type="button" aria-label={deleteLabel} title={deleteLabel}
                                            disabled={managementDisabled}
                                            className="dialog-action dialog-action--danger flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-e-lg border-s border-[var(--dialog-line)] disabled:opacity-50"
                                            onClick={event => startDeletion({ kind: 'ayah', verse }, event.currentTarget.id)}>
                                            <X size={18} aria-hidden="true" />
                                        </button>
                                    </li>
                                );
                            })}
                        </ul>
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
                        <button type="button" className={dangerStyle} disabled={busy || deleting} onClick={() => void confirmDeletion()}>
                            {confirmation.action}
                        </button>
                        <button ref={cancelButton} type="button" className={buttonStyle} disabled={deleting} onClick={cancelDeletion}>{t.cancel}</button>
                    </div>
                </div>
            ) : !loadError && selectedSurah !== undefined && (
                <div className="flex flex-wrap gap-2">
                    <button id={`${confirmId}-delete-surah`} type="button" className={dangerStyle} disabled={busy}
                        onClick={event => startDeletion({ kind: 'surah', surah: selectedSurah }, event.currentTarget.id)}>
                        {formatRecitationMessage(t.deleteImportedSurah, { surah: surahName(selectedSurah) })}
                    </button>
                    <button id={`${confirmId}-delete-all`} type="button" className={dangerStyle} disabled={busy}
                        onClick={event => startDeletion({ kind: 'all' }, event.currentTarget.id)}>
                        {t.deleteAllOwnRecordings}
                    </button>
                </div>
            )}
            {successMessage && <p role="status" className="dialog-status dialog-status--success text-sm">{successMessage}</p>}
        </div>
    );
}
