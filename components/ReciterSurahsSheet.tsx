import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import { BookOpen, ChevronRight } from 'lucide-react';
import { SURAHS } from '../constants/surahData';
import { personalRecitationText } from '../i18n/personalRecitationText';
import { translations, type Language } from '../i18n/translations';
import {
    formatRecitationIntervals,
    groupRecitationCoverage,
    type RecitationSurahCoverage,
} from '../services/personalRecitationCoverage';
import { listReciterRecitations, OWN_RECITER_ID, subscribeLocalRecitations, type LocalReciter } from '../services/personalRecitations';
import AyahDialogButton from './AyahDialogButton';
import ModalTitleIcon from './ModalTitleIcon';

interface ReciterSurahsSheetProps {
    language: Language;
    reader: LocalReciter;
    onOpenSurah: (readerId: string, surah: number, firstRecordedAyah: number) => void;
    onClose: () => void;
}

type ReaderCoverage = {
    readerId: string;
    coverage: RecitationSurahCoverage[] | null;
};

export default function ReciterSurahsSheet({ language, reader, onOpenSurah, onClose }: ReciterSurahsSheetProps) {
    const t = personalRecitationText(language);
    const ownReader = reader.id === OWN_RECITER_ID;
    const translation = translations[language] || translations.ar;
    const titleId = useId();
    const panel = useRef<HTMLElement>(null);
    const [result, setResult] = useState<ReaderCoverage>();

    useEffect(() => {
        let revision = 0;
        const refresh = () => {
            const request = ++revision;
            void listReciterRecitations(reader.id).then(verses => {
                if (request === revision) setResult({ readerId: reader.id, coverage: groupRecitationCoverage(verses) });
            }).catch(() => {
                if (request === revision) setResult({ readerId: reader.id, coverage: null });
            });
        };
        const unsubscribe = subscribeLocalRecitations(refresh);
        refresh();
        return () => {
            revision++;
            unsubscribe();
        };
    }, [reader.id]);

    useEffect(() => {
        const previous = document.activeElement;
        panel.current?.querySelector('button')?.focus({ preventScroll: true });
        return () => {
            if (previous instanceof HTMLElement && previous.isConnected) previous.focus({ preventScroll: true });
        };
    }, []);

    function handleKeys(event: KeyboardEvent<HTMLElement>) {
        if (event.key === 'Escape') {
            event.preventDefault();
            event.stopPropagation();
            onClose();
            return;
        }
        if (event.key !== 'Tab') return;
        const controls = panel.current?.querySelectorAll<HTMLButtonElement>('button:not(:disabled)');
        if (!controls?.length) return;
        const first = controls[0];
        const last = controls[controls.length - 1];
        const active = document.activeElement;
        if (event.shiftKey && active === first) {
            event.preventDefault();
            last.focus();
        } else if (!event.shiftKey && active === last) {
            event.preventDefault();
            first.focus();
        }
    }

    const current = result?.readerId === reader.id ? result : undefined;
    return (
        <div dir={translation.dir} className="app-modal dialog-harmonized fixed inset-0 z-[1600] flex"
            onClick={event => { if (event.target === event.currentTarget) onClose(); }}>
            <section ref={panel} role="dialog" aria-modal="true" aria-labelledby={titleId}
                data-reciter-surahs={ownReader ? 'own' : 'imported'} data-imported-reader-surahs={ownReader ? undefined : true}
                className="modal-size-small flex flex-col self-end !overflow-hidden border border-[var(--dialog-line)]" onKeyDown={handleKeys}>
                <header className="modal-standard-header shrink-0 justify-between border-b border-[var(--dialog-line)]">
                    <h2 id={titleId} className="modal-branded-title dialog-heading text-base font-bold">
                        <ModalTitleIcon icon={BookOpen} />
                        {ownReader ? t.ownRecordedSurahs : t.readerSurahs}
                    </h2>
                    <AyahDialogButton language={language} label={t.close} onClick={onClose} />
                </header>
                <div className="min-h-0 overflow-y-auto overscroll-contain p-3" aria-busy={!current}>
                    <p className="mb-3 break-words text-sm font-semibold" dir="auto">{reader.name}</p>
                    {!current ? <p role="status" className="dialog-muted text-sm">{t.loadingRecordings}</p>
                        : !current.coverage ? <p role="alert" className="dialog-status dialog-status--error text-sm">{t.storageError}</p>
                        : !current.coverage.length ? <p className="dialog-muted text-sm">{ownReader ? t.noOwnRecordedSurahs : t.noReaderSurahs}</p>
                        : <ul className="space-y-2">
                            {current.coverage.map(({ surah, intervals }) => {
                                const chapter = SURAHS[surah - 1];
                                const name = translation.surahNames?.[surah - 1] ?? chapter.name;
                                const descriptionId = `${titleId}-coverage-${surah}`;
                                return (
                                    <li key={surah}>
                                        <button type="button" aria-label={name} aria-describedby={descriptionId}
                                            className="dialog-action flex min-h-11 w-full items-center justify-between gap-3 rounded-lg border border-[var(--dialog-line)] px-3 py-2 text-start"
                                            onClick={() => onOpenSurah(reader.id, surah, intervals[0].first)}>
                                            <span className="min-w-0">
                                                <span className="block text-sm font-semibold">{name}</span>
                                                <span id={descriptionId} className="dialog-muted block text-xs leading-relaxed">
                                                    {t.incomingVerses(formatRecitationIntervals(intervals, language))}
                                                </span>
                                            </span>
                                            <ChevronRight size={16} aria-hidden="true" className="shrink-0 rtl:rotate-180" />
                                        </button>
                                    </li>
                                );
                            })}
                        </ul>}
                </div>
            </section>
        </div>
    );
}
