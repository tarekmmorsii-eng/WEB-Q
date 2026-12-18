import { useDialogBack } from '../hooks/useDialogBack';
import ModalTitleIcon from './ModalTitleIcon';
import React, { useEffect, useState } from 'react';
import { Loader2, CheckCircle, Globe, X } from 'lucide-react';
import { translations, Language } from '../i18n/translations';
import { TRANSLATION_EDITIONS } from '../utils/translationMapper';
import { prepareLanguage, isLanguageReady, WordMeaningsDownloadError } from '../services/initialLanguageDownload';
import { canDownloadWebWordMeanings } from '../services/webWordMeanings';

export default function InitialLanguageDownload({ language, ready, onDismiss, requireConfirmation = false, onDownloadStart, forceTranslationRefresh = false }: {
    language: string | null; ready: boolean; onDismiss: () => void;
    requireConfirmation?: boolean; onDownloadStart?: () => void;
    forceTranslationRefresh?: boolean;
}) {
    const [status, setStatus] = useState<'loading' | 'done' | 'partial' | 'error' | 'checking' | 'offer' | 'cached'>(requireConfirmation ? 'checking' : 'loading');
    const [approved, setApproved] = useState(false);
    const [percent, setPercent] = useState(0);
    const [attempt, setAttempt] = useState(0);
    const t = translations[language as Language] || translations.en;
    const edition = language ? TRANSLATION_EDITIONS[language] : undefined;
    const hasDownloadableMeanings = edition?.hasWbw === true;
    const hasBundledMeanings = language === 'ar';
    useEffect(() => {
        if (!language || !ready || hasBundledMeanings || !edition?.editionId) return;
        let active = true;
        if (requireConfirmation && !approved) {
            setStatus('checking');
            isLanguageReady(language).then(cached => { if (active) setStatus(cached ? 'cached' : 'offer'); })
                .catch(() => { if (active) setStatus('offer'); });
            return () => { active = false; };
        }
        const start = async () => {
            if (!approved && !forceTranslationRefresh && await isLanguageReady(language)) {
                if (active) setStatus('cached');
                return;
            }
            if (!active) return;
            setStatus('loading');
            setPercent(0);
            await prepareLanguage(language, p => { if (active) setPercent(p); }, forceTranslationRefresh);
            if (active) setStatus('done');
        };
        void start().catch(error => { if (active) setStatus(error instanceof WordMeaningsDownloadError ? 'partial' : 'error'); });
        return () => { active = false; };
    }, [language, attempt, requireConfirmation, approved, forceTranslationRefresh, hasBundledMeanings, edition?.editionId, ready]);
    useEffect(() => {
        if (language && ready && status === 'cached') onDismiss();
    }, [language, ready, status, onDismiss]);
    const unavailable = !edition?.editionId;
    const visible = !!language && ready && !hasBundledMeanings && (unavailable || (status !== 'checking' && status !== 'cached'));
    useDialogBack('startup', visible, onDismiss);
    if (!language || !visible) return null;
    const offering = status === 'offer' && !unavailable;
    return <div className={`app-modal ${requireConfirmation ? 'dialog-harmonized' : ''} fixed inset-0 z-[100001] bg-black/60 flex items-center justify-center p-4`} dir={t.dir} lang={language}>

        <section role="dialog" aria-modal="true" aria-labelledby="language-download-title"
            onKeyDown={event => { if (event.key === "Escape") { event.stopPropagation(); onDismiss(); } }} data-language-download className="modal-size-small rounded-2xl bg-white text-slate-800 p-6 text-center shadow-xl">
            {status === 'loading' ? <Loader2 aria-hidden="true" className="animate-spin mx-auto text-amber-600 mb-4" size={36} /> : status === 'done' ? <CheckCircle aria-hidden="true" className="mx-auto text-green-700 mb-4" size={36} /> : null}
            <header className="flex items-start justify-between gap-2">
            <h2 id="language-download-title" className="modal-branded-title flex-1 font-bold text-start text-lg" aria-live="polite">
                <ModalTitleIcon icon={Globe} />
                <span className="min-w-0 break-words">{unavailable ? t.initialLanguageDownload.unavailable : offering ? (hasDownloadableMeanings ? t.initialLanguageDownload.askBoth : t.initialLanguageDownload.askTafsir) : status === 'done' ? t.initialLanguageDownload.done : t.initialLanguageDownload.title}</span>
            </h2>
            <button type="button" className="modal-standard-close" aria-label={t.close} onClick={onDismiss}><X aria-hidden="true" /></button>
            </header>
            {offering && <button type="button" className="dialog-action dialog-action--primary w-full p-3 mt-4 rounded-xl" onClick={() => { onDownloadStart?.(); setApproved(true); }}>{t.downloadAction}</button>}
            {status === 'loading' && !unavailable && <p role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent} aria-label={t.initialLanguageDownload.title} className="my-3">{percent}%</p>}
            {!hasDownloadableMeanings && !hasBundledMeanings && !unavailable && !canDownloadWebWordMeanings(language) && <p className="mt-4 text-sm leading-relaxed">{t.initialLanguageDownload.noWbw}</p>}
            {status === 'partial' && <p role="status" className="mt-4 text-sm leading-relaxed">{t.quranWordMeanings} · {t.error}</p>}
            {(status === 'error' || status === 'partial') && !unavailable && <button type="button" className="dialog-action dialog-action--primary w-full p-3 mt-4 rounded-xl" onClick={() => setAttempt(n => n + 1)}>{t.privacyContribution.retry}</button>}
            <button type="button" className="dialog-action w-full p-3 mt-4 rounded-xl" onClick={onDismiss}>{t.privacyContribution.continue}</button>
        </section>
    </div>;
}
