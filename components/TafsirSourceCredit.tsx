import { tafsirSourceLabel } from '../i18n/guideTafsirText';
import type { Language } from '../i18n/translations';

export default function TafsirSourceCredit({ name, language }: { name?: string; language: Language }) {
    if (!name) return null;

    return (
        <p data-tafsir-source className="mt-1.5 break-words text-start text-xs leading-normal dialog-muted">
            {tafsirSourceLabel[language]} · <bdi>{name}</bdi>
        </p>
    );
}
