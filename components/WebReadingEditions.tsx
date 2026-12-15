import { useFeedback } from '../contexts/FeedbackContext';
import { useEffect, useRef, useState } from 'react';
import type { LucideIcon } from 'lucide-react';
import { BookOpen, BookOpenText, Check, ChevronDown, ScrollText, Settings, Plus, MessageSquare, X } from 'lucide-react';
import { LANGUAGE_NAMES, type Language, type Translations } from '../i18n/translations';
import { mushafTafsirControls, tafsirSourceLabel } from '../i18n/guideTafsirText';
import labels from '../i18n/webReadingEditionText.json';
import settingsLabels from '../i18n/webSettingsText.json';
import { getWebTafsirSource } from '../services/webMushafTafsir';
import { handleWebQuizKeys } from './webQuizKeyboard';
import { useWebShelfDialogPolicy } from './WebShelfDialogs';
import './webReadingEditions.css';

export interface ReadingMoreAction {
    id: string;
    label: string;
    icon: LucideIcon;
    onClick: (trigger: HTMLButtonElement) => void;
    active?: boolean;
    disabled?: boolean;
}

function ReadingMoreButton({ action }: { action: ReadingMoreAction }) {
    const Icon = action.icon;
    return <button type="button" className="web-edition-action" data-reading-action={action.id}
        aria-pressed={action.active} disabled={action.disabled} onClick={event => action.onClick(event.currentTarget)}>
        <Icon size={20} aria-hidden="true" />
        <span>{action.label}</span>
        {action.active && <Check size={16} aria-hidden="true" />}
    </button>;
}

export function WebReadingMore({ language, t, title, tajweed, tafsir, onTajweed, onTafsir, onLessons, onSettings, onCustomize, pinned, shortcuts, onClose }: {
    language: Language;
    t: Translations;
    title: string;
    tajweed: boolean;
    tafsir: boolean;
    onTajweed: () => void;
    onTafsir: () => void;
    onLessons: () => void;
    onSettings: () => void;
    onCustomize: () => void;
    pinned: ReadingMoreAction[];
    shortcuts: ReadingMoreAction[];
    onClose: () => void;
}) {
    const heading = useRef<HTMLHeadingElement>(null);
    const { openFeedback } = useFeedback();
    const { docked } = useWebShelfDialogPolicy();
    useEffect(() => { heading.current?.focus({ preventScroll: true }); }, []);

    return (
        <div className="app-modal dialog-harmonized web-more-backdrop fixed inset-0 z-[1200] flex"
            onClick={event => { if (event.target === event.currentTarget) onClose(); }} dir={t.dir} lang={language}>
            <section className="web-editions-menu w-full max-w-md" aria-labelledby="web-reading-more-title"
                data-web-reading-more role="dialog" aria-modal={!docked} onKeyDown={event => handleWebQuizKeys(event, onClose)}>
                <header className="web-more-header">
                    <button type="button" className="modal-standard-close" onClick={onClose} aria-label={t.close}><X size={20} aria-hidden="true" /></button>
                    <h2 ref={heading} tabIndex={-1} id="web-reading-more-title" className="min-w-0 flex-1 text-center font-bold">{title}</h2>
                    <button type="button" className="modal-standard-close" onClick={onSettings} aria-label={t.settings}><Settings size={20} aria-hidden="true" /></button>
                </header>
                <div className="web-more-actions" data-more-pinned>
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
                    {pinned.map(action => <ReadingMoreButton key={action.id} action={action} />)}
                    <ReadingMoreButton action={{ id: 'feedback', icon: MessageSquare, label: t.feedback, onClick: () => {
                        onClose();
                        openFeedback('interface_notes');
                    } }} />
                </div>
                <div className="web-more-actions web-more-shortcuts" data-more-shortcuts>
                    {shortcuts.map(action => <ReadingMoreButton key={action.id} action={action} />)}
                    <ReadingMoreButton action={{ id: 'more-shortcuts', icon: Plus, label: settingsLabels[language].addMoreShortcuts, onClick: onCustomize }} />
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
    const [open, setOpen] = useState(true);
    return (
        <details data-web-tajweed-colors className="web-tajweed-colors" open={open}
            onToggle={event => setOpen(event.currentTarget.open)}>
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
