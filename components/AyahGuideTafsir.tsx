import { guideTafsirAyahUnavailable } from '../i18n/guideTafsirText';
import type { Language, Translations } from '../i18n/translations';
import { getGuideTafsirPassageIndex, type GuideTafsirResult } from '../services/guideTafsir';
import type { AyahReference } from '../types';
import TafsirSourceCredit from './TafsirSourceCredit';

export default function AyahGuideTafsir({ ayah, tafsir, t, showMissing = false, showSource = false, unavailableNoticeLanguage, label = t.tafsirAyah }: {
    ayah: AyahReference;
    tafsir: GuideTafsirResult;
    t: Translations;
    showMissing?: boolean;
    showSource?: boolean;
    unavailableNoticeLanguage?: Language;
    label?: string;
}) {
    if (!tafsir) return null;

    const key = `${ayah.surahNumber}:${ayah.ayahNumber}`;
    const edition = tafsir === 'unavailable' ? null : tafsir;
    const passage = edition ? getGuideTafsirPassageIndex(edition, key) : undefined;
    const commentary = passage === undefined ? undefined : edition?.passages[passage];

    if (!commentary?.text && unavailableNoticeLanguage) {
        return (
            <p data-guide-tafsir-missing={key} lang={unavailableNoticeLanguage} dir={t.dir}
                className="dialog-muted mt-2 px-3 text-start text-sm leading-relaxed">
                {guideTafsirAyahUnavailable[unavailableNoticeLanguage]}
            </p>
        );
    }
    if (!edition || (!commentary?.text && !showMissing)) return null;

    return (
        <div data-guide-tafsir={key} lang={edition.language} dir={edition.direction}
            className="dialog-surface-subtle mt-2 rounded-lg px-3 py-2.5 text-start text-sm leading-relaxed break-words">
            <p className="mb-1 text-xs font-semibold dialog-muted">
                {label}
            </p>
            <p className="whitespace-pre-wrap">{commentary?.text || t.translationAyahNotFound}</p>
            {commentary?.footnotes && (
                <p className="mt-2 border-t border-[var(--border-primary)] pt-2 whitespace-pre-wrap">{commentary.footnotes}</p>
            )}
            {showSource && commentary?.text && <TafsirSourceCredit name={edition.sourceName} language={edition.language} />}
        </div>
    );
}
