import { useState } from 'react';
import { ChevronDown, ScrollText } from 'lucide-react';
import { LANGUAGE_NAMES, type Language, type Translations } from '../i18n/translations';
import { mushafTafsirControls, tafsirSourceLabel } from '../i18n/guideTafsirText';
import labels from '../i18n/webReadingEditionText.json';
import { getWebTafsirSource } from '../services/webMushafTafsir';
import './webReadingEditions.css';

const swatches = [
    ['silent', '#a5a5a5', '#999999'], ['naturalMadd', '#ce9e00', '#ffc1e0'],
    ['stopMadd', '#ff7b00', '#ff8e3b'], ['hamzahMadd', '#f40000', '#ff5e8e'],
    ['necessaryMadd', '#b50000', '#e30000'], ['ghunnahIkhfa', '#09b000', '#26b55d'],
    ['qalqalah', '#2fadff', '#00deff'], ['tafkhim', '#3f48e6', '#3c84d5'],
] as const;

export function WebTajweedColors({ language, dark }: { language: Language; dark: boolean }) {
    const legend = labels[language].colors;
    const [open, setOpen] = useState(true);
    return (
        <details data-web-tajweed-colors className="web-tajweed-colors" open={open}
            onToggle={event => setOpen(event.currentTarget.open)}>
            <summary><span>{legend.title}</span><ChevronDown size={17} aria-hidden="true" /></summary>
            <ul>{swatches.map(([key, day, night]) => (
                <li key={key}><span aria-hidden="true" style={{ backgroundColor: dark ? night : day }} />{legend.labels[key]}</li>
            ))}</ul>
        </details>
    );
}

export function WebTafsirEditionControls({ language, selected, available, t, onSelect }: {
    language: Language;
    selected: Language;
    available: readonly Language[];
    t: Translations;
    onSelect: (language: Language) => void;
}) {
    const source = getWebTafsirSource(selected);
    return (
        <div data-web-tafsir-controls className="settings-options-group" dir={t.dir}>
            <label className="settings-option">
                <ScrollText className="settings-action-icon" aria-hidden="true" />
                <span className="settings-option-copy">{mushafTafsirControls[language][0]}</span>
                <select className="settings-language-select" value={selected} onChange={event => onSelect(event.target.value as Language)}>
                    {available.map(code => <option key={code} value={code}>{LANGUAGE_NAMES[code]}</option>)}
                </select>
            </label>
            {source && <p data-web-tafsir-source className="px-2 pb-2 text-xs leading-relaxed break-words text-[var(--text-secondary)]">
                {tafsirSourceLabel[language]} · <a className="underline" href={source.sourceUrl} target="_blank" rel="noopener noreferrer"><bdi>{source.title}</bdi></a>
                {' · '}<bdi>{source.publisher}</bdi>{' · '}
                <a className="underline" href={source.licenseUrl} target="_blank" rel="noopener noreferrer"><bdi>{source.licenseLabel}</bdi></a>
            </p>}
        </div>
    );
}
