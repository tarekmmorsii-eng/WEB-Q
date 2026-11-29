import { useEffect, useId, useState } from 'react';
import { SURAHS } from '../constants/surahData';
import { personalRecitationText } from '../i18n/personalRecitationText';
import { translations, type Language } from '../i18n/translations';
import { formatRecitationIntervals, groupRecitationCoverage, type RecitationSurahCoverage } from '../services/personalRecitationCoverage';
import { listLocalReciters, listReciterRecitations, subscribeLocalRecitations, type LocalReciter } from '../services/personalRecitations';

interface LibrarySnapshot {
    readers: LocalReciter[];
    readerId?: string;
    coverage: RecitationSurahCoverage[];
}

export default function ImportedRecitationLibrary({ language, disabled, onOpenSurah }: {
    language: Language;
    disabled?: boolean;
    onOpenSurah?: (readerId: string, surah: number, firstRecordedAyah: number) => void;
}) {
    const t = personalRecitationText(language);
    const coverageId = useId();
    const [preferredReader, setPreferredReader] = useState<string>();
    const [snapshot, setSnapshot] = useState<LibrarySnapshot>();
    const [failed, setFailed] = useState(false);

    useEffect(() => {
        let active = true;
        let revision = 0;
        const refresh = async () => {
            const request = ++revision;
            try {
                const readers = await listLocalReciters();
                if (!active || request !== revision) return;
                const reader = readers.find(({ id }) => id === preferredReader) ?? readers[0];
                const verses = reader ? await listReciterRecitations(reader.id) : [];
                if (!active || request !== revision) return;
                setSnapshot({ readers, readerId: reader?.id, coverage: groupRecitationCoverage(verses) });
                setFailed(false);
            } catch {
                if (active && request === revision) setFailed(true);
            }
        };
        const unsubscribe = subscribeLocalRecitations(() => { void refresh(); });
        void refresh();
        return () => {
            active = false;
            unsubscribe();
        };
    }, [preferredReader]);

    const selectedReader = snapshot?.readers.find(({ id }) => id === preferredReader)?.id ?? snapshot?.readerId;
    return (
        <section aria-labelledby="imported-recitations-title" className="space-y-3 border-t border-[var(--dialog-line)] pt-4">
            <h3 id="imported-recitations-title" className="font-bold">{t.importedRecordings}</h3>
            {failed ? <p role="alert" className="dialog-status dialog-status--error text-sm">{t.storageError}</p>
                : !snapshot ? <p role="status" className="dialog-muted text-sm">{t.loadingRecordings}</p>
                : snapshot.readers.length === 0 ? <p className="dialog-muted text-sm">{t.noImportedRecordings}</p>
                : <>
                    <label className="block space-y-1 text-sm">
                        <span>{t.importedReader}</span>
                        <select className="dialog-field min-h-11 w-full rounded-lg border px-3 py-2" dir="auto"
                            value={selectedReader ?? ''} onChange={event => setPreferredReader(event.target.value)}>
                            {snapshot.readers.map(reader => <option key={reader.id} value={reader.id}>{reader.name}</option>)}
                        </select>
                    </label>
                    {snapshot.readerId !== selectedReader ? <p role="status" className="dialog-muted text-sm">{t.loadingRecordings}</p>
                        : !snapshot.coverage.length ? <p className="dialog-muted text-sm">{t.noImportedRecordings}</p>
                        : <ul className="max-h-56 space-y-1 overflow-y-auto">
                            {snapshot.coverage.map(({ surah, verseCount, intervals }) => {
                                const chapter = SURAHS[surah - 1];
                                const name = translations[language]?.surahNames?.[surah - 1] ?? chapter.name;
                                const descriptionId = `${coverageId}-${surah}`;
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
                                    <li key={surah} className="dialog-surface-subtle rounded-lg text-sm">
                                        {onOpenSurah && selectedReader ? (
                                            <button type="button" aria-label={name} aria-describedby={descriptionId} disabled={disabled}
                                                className="dialog-action min-h-11 w-full rounded-lg border px-3 py-2 text-start disabled:opacity-50"
                                                onClick={() => onOpenSurah(selectedReader, surah, intervals[0].first)}>
                                                {detail}
                                            </button>
                                        ) : <div className="px-3 py-2">{detail}</div>}
                                    </li>
                                );
                            })}
                        </ul>}
                </>}
        </section>
    );
}
