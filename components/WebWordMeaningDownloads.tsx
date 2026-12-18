import { useEffect, useState } from 'react';
import { CheckCircle, Download, Loader2, Trash2 } from 'lucide-react';
import { useLanguageDataVersion } from '../hooks/useLanguageDataVersion';
import { LANGUAGE_NAMES, type Translations } from '../i18n/translations';
import {
    downloadWebWordMeanings, getDownloadedWebWordMeanings, removeDownloadedWebWordMeanings, webWordMeaningLanguages,
} from '../services/webWordMeanings';
import { TRANSLATION_EDITIONS } from '../utils/translationMapper';

type WordMeaningLanguage = typeof webWordMeaningLanguages[number];

function DownloadLanguage({ code, t, isArabic }: { code: WordMeaningLanguage; t: Translations; isArabic: boolean }) {
    const [downloaded, setDownloaded] = useState<boolean | null>(null);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const version = useLanguageDataVersion(code);
    const name = isArabic ? TRANSLATION_EDITIONS[code].nameAr : LANGUAGE_NAMES[code];

    useEffect(() => {
        let active = true;
        void getDownloadedWebWordMeanings(code).then(pack => {
            if (active) setDownloaded(Boolean(pack));
        }).catch(() => {
            if (active) setDownloaded(false);
        });
        return () => { active = false; };
    }, [code, version]);

    async function changeDownload() {
        setBusy(true);
        setError('');
        try {
            if (downloaded) await removeDownloadedWebWordMeanings(code);
            else await downloadWebWordMeanings(code);
            setDownloaded(!downloaded);
        } catch {
            setError(downloaded ? t.wordReview.operationError : t.downloadFailed);
        } finally {
            setBusy(false);
        }
    }

    return (
        <li data-word-meanings-download={code} className="dialog-surface-subtle rounded-xl border border-[var(--dialog-line)] p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-bold" dir="auto" lang={isArabic ? 'ar' : code}>{name}</span>
                <div className="flex flex-wrap items-center gap-2">
                    {downloaded && (
                        <span role="status" className="dialog-status dialog-status--success flex items-center gap-1 text-xs font-bold">
                            <CheckCircle size={16} aria-hidden="true" />
                            {t.downloaded}
                        </span>
                    )}
                    <button type="button" onClick={() => void changeDownload()} disabled={busy || downloaded === null}
                        aria-label={`${downloaded ? t.delete : t.downloadAction} ${name}`}
                        className={`dialog-action ${downloaded ? 'dialog-action--danger' : ''} flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-bold disabled:cursor-wait`}>
                        {busy ? <Loader2 size={16} className="animate-spin" aria-hidden="true" />
                            : downloaded ? <Trash2 size={16} aria-hidden="true" /> : <Download size={16} aria-hidden="true" />}
                        {downloaded ? t.delete : busy ? t.downloading : t.downloadAction}
                    </button>
                </div>
            </div>
            {error && <p role="alert" className="dialog-status dialog-status--warning mt-2 text-sm">{error}</p>}
        </li>
    );
}

export default function WebWordMeaningDownloads({ t, isArabic }: { t: Translations; isArabic: boolean }) {
    return (
        <ul aria-label={t.quranWordMeanings} className="m-0 list-none space-y-2 p-0">
            {webWordMeaningLanguages.map(code => <DownloadLanguage key={code} code={code} t={t} isArabic={isArabic} />)}
        </ul>
    );
}
