import { useEffect, useRef } from 'react';
import { BookOpen, BookOpenText, Check, ChevronDown, Mic, ScrollText, Settings, X } from 'lucide-react';
import { LANGUAGE_NAMES, type Language, type Translations } from '../i18n/translations';
import { mushafTafsirControls, tafsirSourceLabel } from '../i18n/guideTafsirText';
import labels from '../i18n/webReadingEditionText.json';
import { getWebTafsirSource } from '../services/webMushafTafsir';
import { handleWebQuizKeys } from './webQuizKeyboard';
import './webReadingEditions.css';

export function WebReadingMore({ language, t, title, tajweed, tafsir, onTajweed, onTafsir, onLessons, onSettings, recordings, onClose }: {
    language: Language;
    t: Translations;
    title: string;
    tajweed: boolean;
    tafsir: boolean;
    onTajweed: () => void;
    onTafsir: () => void;
    onLessons: () => void;
    onSettings: () => void;
    recordings?: { label: string; open: () => void };
    onClose: () => void;
}) {
    const heading = useRef<HTMLHeadingElement>(null);
    useEffect(() => { heading.current?.focus({ preventScroll: true }); }, []);

    return (
        <div className="app-modal dialog-harmonized web-more-backdrop fixed inset-0 z-[1200] flex"
            onClick={event => { if (event.target === event.currentTarget) onClose(); }} dir={t.dir} lang={language}>
            <section className="web-editions-menu w-full max-w-md" aria-labelledby="web-reading-more-title"
                data-web-reading-more role="dialog" aria-modal="true" onKeyDown={event => handleWebQuizKeys(event, onClose)}>
                <header className="web-more-header">
                    <button type="button" className="modal-standard-close" onClick={onClose} aria-label={t.close}><X size={20} aria-hidden="true" /></button>
                    <h2 ref={heading} tabIndex={-1} id="web-reading-more-title" className="min-w-0 flex-1 text-center font-bold">{title}</h2>
                    <button type="button" className="modal-standard-close" onClick={onSettings} aria-label={t.settings}><Settings size={20} aria-hidden="true" /></button>
                </header>
                <div className="web-more-actions">
                    <button type="button" className="web-edition-action" data-web-reading-edition="tajweed"
                        aria-pressed={tajweed} onClick={onTajweed}>
                        <BookOpen size={22} aria-hidden="true" />
                        <span>{labels[language].tajweed}</span>
                        {tajweed && <Check size={18} aria-hidden="true" />}
                    </button>
                    <button type="button" className="web-edition-action" data-web-reading-edition="tafsir"
                        aria-pressed={tafsir} onClick={onTafsir}>
                        <ScrollText size={22} aria-hidden="true" />
                        <span>{mushafTafsirControls[language][0]}</span>
                        {tafsir && <Check size={18} aria-hidden="true" />}
                    </button>
                    <button type="button" className="web-edition-action" data-reading-action="tajweed-lessons" onClick={onLessons}>
                        <BookOpenText size={22} aria-hidden="true" />
                        <span>{labels[language].colors.openLessons}</span>
                    </button>
                    {recordings && (
                        <button type="button" className="web-edition-action" data-reading-action="recordings-library" onClick={recordings.open}>
                            <Mic size={22} aria-hidden="true" /><span>{recordings.label}</span>
                        </button>
                    )}
                </div>
            </section>
        </div>
    );
}

const swatches = [
    ['silent', '#a5a5a5', '#999999'], ['naturalMadd', '#ce9e00', '#ffc1e0'],
    ['stopMadd', '#ff7b00', '#ff8e3b'], ['hamzahMadd', '#f40000', '#ff5e8e'],
    ['necessaryMadd', '#b50000', '#e30000'], ['ghunnahIkhfa', '#09b000', '#26b55d'],
    ['qalqalah', '#2fadff', '#00deff'], ['tafkhim', '#3f48e6', '#3c84d5'],
] as const;

export function WebTajweedColors({ language, dark, onLessons }: { language: Language; dark: boolean; onLessons: () => void }) {
    const legend = labels[language].colors;
    return (
        <details data-web-tajweed-colors className="web-tajweed-colors">
            <summary><span>{legend.title}</span><ChevronDown size={17} aria-hidden="true" /></summary>
            <ul>{swatches.map(([key, day, night]) => (
                <li key={key}><span aria-hidden="true" style={{ backgroundColor: dark ? night : day }} />{legend.labels[key]}</li>
            ))}</ul>
            <button type="button" className="web-edition-action" data-tajweed-dock-lessons onClick={onLessons}>
                <BookOpenText size={20} aria-hidden="true" /><span>{legend.openLessons}</span>
            </button>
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
        <div data-web-tafsir-controls className="web-tafsir-controls" dir={t.dir}>
            <label>
                <span>{t.languages}</span>
                <select value={selected} onChange={event => onSelect(event.target.value as Language)}>
                    {available.map(code => <option key={code} value={code}>{LANGUAGE_NAMES[code]}</option>)}
                </select>
            </label>
            {source && <p data-web-tafsir-source>
                {tafsirSourceLabel[language]} · <a href={source.sourceUrl} target="_blank" rel="noopener noreferrer"><bdi>{source.title}</bdi></a>
                {' · '}<bdi>{source.publisher}</bdi>{' · '}
                <a href={source.licenseUrl} target="_blank" rel="noopener noreferrer"><bdi>{source.licenseLabel}</bdi></a>
            </p>}
        </div>
    );
}
