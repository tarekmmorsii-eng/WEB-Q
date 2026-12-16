import { useEffect, useRef, useState, type Ref } from 'react';
import { Archive, BookOpen, Bookmark, Check, ChevronLeft, ChevronRight, Headphones, Layers3, Wrench, X } from 'lucide-react';
import type { Language, Translations } from '../i18n/translations';
import { readingControlsText } from '../i18n/readingControlsText';
import { webMushafShelfText } from '../i18n/webMushafShelfText';
import { formatNumber } from '../utils/quranUtils';
import type { ReadingMoreAction } from './WebReadingEditions';
import { useWebShelfDialogPolicy } from './WebShelfDialogs';
import './webMushafShelf.css';

const categories = [
    { id: 'reading', icon: BookOpen },
    { id: 'review', icon: Layers3 },
    { id: 'audio', icon: Headphones },
    { id: 'library', icon: Archive },
    { id: 'settings', icon: Wrench },
] as const;

type ShelfCategory = typeof categories[number]['id'];
export type ShelfAction = Omit<ReadingMoreAction, 'onClick'> & {
    onClick: (trigger: HTMLButtonElement) => void;
    elementId?: string;
    dialog?: boolean;
    keepHiddenWords?: boolean;
    expanded?: boolean;
    quizEntry?: boolean;
    badge?: number;
};
export type ShelfGroups = Record<ShelfCategory, ShelfAction[]>;

function ShelfButton({ action, dir, variant, buttonRef }: {
    action: ShelfAction;
    dir: string;
    variant: 'card' | 'quiet' | 'outline';
    buttonRef?: Ref<HTMLButtonElement>;
}) {
    const Icon = action.icon;
    const Disclosure = dir === 'rtl' ? ChevronLeft : ChevronRight;
    const { openWindow } = useWebShelfDialogPolicy();
    return (
        <button ref={buttonRef} type="button" id={action.elementId}
            className={`shelf-action shelf-action--${variant}`} data-shelf-action={action.id}
            data-open-web-reading-more={action.id === 'more' || undefined}
            data-open-web-mutashabihat-quiz={action.quizEntry || undefined}
            aria-haspopup={action.dialog ? 'dialog' : undefined} aria-expanded={action.expanded}
            aria-pressed={action.active} disabled={action.disabled}
            title={variant === 'quiet' ? action.label : undefined}
            onClick={({ currentTarget }) => {
                if (action.dialog) openWindow(() => action.onClick(currentTarget), action.keepHiddenWords);
                else action.onClick(currentTarget);
            }}>
            <span className="shelf-action-icon"><Icon size={18} aria-hidden="true" /></span>
            <span className="shelf-action-label">{action.label}</span>
            {action.badge ? <bdi className="shelf-notification-count" aria-hidden="true">{action.badge > 99 ? '99+' : action.badge}</bdi>
                : variant === 'card' && (action.active ? <Check className="shelf-action-end" size={15} aria-hidden="true" />
                    : action.dialog ? <Disclosure className="shelf-action-end" size={14} aria-hidden="true" /> : null)}
        </button>
    );
}

export function WebShelfHeader({ t, appearance, settings, more, moreRef }: {
    t: Translations;
    appearance: ShelfAction;
    settings: ShelfAction;
    more: ShelfAction;
    moreRef: Ref<HTMLButtonElement>;
}) {
    return (
        <header id="mushaf-controls-header" className="shelf-header" dir={t.dir} data-shelf-controls>
            <div className="shelf-brand">
                <span className="shelf-brand-mark"><BookOpen size={23} aria-hidden="true" /></span>
                <strong>{t.mushafAlMurajaa}</strong>
            </div>
            <div className="shelf-header-actions">
                <ShelfButton action={appearance} dir={t.dir} variant="quiet" />
                <ShelfButton action={settings} dir={t.dir} variant="outline" />
                <ShelfButton action={more} dir={t.dir} variant="outline" buttonRef={moreRef} />
            </div>
        </header>
    );
}

export function WebShelfNavigation({ language, t, groups }: {
    language: Language;
    t: Translations;
    groups: ShelfGroups;
}) {
    const [selected, setSelected] = useState<ShelfCategory | null>(() =>
        window.matchMedia('(min-width: 801px)').matches ? 'reading' : null);
    const containerRef = useRef<HTMLDivElement>(null);
    const navRef = useRef<HTMLElement>(null);
    const text = webMushafShelfText(language);
    const labels = { ...text, settings: text.siteTools };
    const toolLabel = readingControlsText(language).tools;
    const close = () => {
        if (!selected) return;
        navRef.current?.querySelector<HTMLButtonElement>(`[data-shelf-category="${selected}"]`)?.focus();
        setSelected(null);
    };
    useEffect(() => {
        if (!selected) return;
        const dismissMobilePanel = (event: PointerEvent) => {
            if (window.matchMedia('(max-width: 800px)').matches && event.target instanceof Node
                && !containerRef.current?.contains(event.target)) setSelected(null);
        };
        document.addEventListener('pointerdown', dismissMobilePanel);
        return () => document.removeEventListener('pointerdown', dismissMobilePanel);
    }, [selected]);
    return (
        <div ref={containerRef} className="shelf-tools" dir={t.dir} data-shelf-controls data-shelf-open={Boolean(selected) || undefined} onKeyDown={event => {
            if (event.key !== 'Escape' || !selected) return;
            event.stopPropagation();
            close();
        }}>
            <nav ref={navRef} id="navigation-bar" className="shelf-categories" aria-label={toolLabel}>
                {categories.map(({ id, icon: Icon }) => (
                    <button key={id} type="button" data-shelf-category={id}
                        aria-controls="mushaf-shelf-tools" aria-expanded={selected === id}
                        onClick={() => setSelected(current => current === id ? null : id)}>
                        <Icon size={20} aria-hidden="true" />
                        <span>{labels[id]}</span>
                    </button>
                ))}
            </nav>
            <section id="mushaf-shelf-tools" className="shelf-panel" hidden={!selected}
                data-shelf-panel={selected ?? undefined} aria-labelledby="shelf-panel-title">
                {selected && <>
                    <header className="shelf-panel-header">
                        <h2 id="shelf-panel-title">{labels[selected]}</h2>
                        <button type="button" aria-label={t.close} className="shelf-dismiss" onClick={close}>
                            <X size={18} aria-hidden="true" />
                        </button>
                    </header>
                    <div className="shelf-panel-tools" key={selected}>
                        {groups[selected].map(action => <ShelfButton key={action.id} action={action} dir={t.dir} variant="card" />)}
                    </div>
                </>}
            </section>
        </div>
    );
}

export function WebShelfReadingHeading({ t, language, title, page, juz, actions }: {
    t: Translations;
    language: Language;
    title?: string;
    page: number;
    juz?: number;
    actions: ShelfAction[];
}) {
    return (
        <div className="shelf-reading-heading" data-shelf-controls>
            <div className="shelf-reading-title">
                <p className="shelf-location">
                    {juz && <><span>{t.juz} {formatNumber(juz, language)}</span><span aria-hidden="true" className="shelf-location-dot" /></>}
                    <span>{t.page} {formatNumber(page, language)}</span>
                </p>
                <h1>{title ?? t.mushafAlMurajaa}</h1>
            </div>
            <div className="shelf-reading-actions">
                {actions.map(action => <ShelfButton key={action.id} action={action} dir={t.dir} variant="quiet" />)}
            </div>
        </div>
    );
}

export function WebShelfPages({ t, language, page, total, previous, next, index }: {
    t: Translations;
    language: Language;
    page: number;
    total: number;
    previous: ShelfAction;
    next: ShelfAction;
    index: ShelfAction;
}) {
    const { openWindow } = useWebShelfDialogPolicy();
    return (
        <nav aria-label={t.pageNavigation} className="shelf-pages" data-shelf-page-navigation data-shelf-controls>
            <ShelfButton action={previous} dir={t.dir} variant="quiet" />
            <button type="button" className="shelf-page-number" aria-haspopup="dialog"
                aria-label={`${t.index} · ${t.page} ${formatNumber(page, language)}`}
                onClick={({ currentTarget }) => openWindow(() => index.onClick(currentTarget))}>
                <bdi>{formatNumber(page, language)}<span aria-hidden="true"> / </span>{formatNumber(total, language)}</bdi>
            </button>
            <ShelfButton action={next} dir={t.dir} variant="quiet" />
        </nav>
    );
}

export function WebShelfContext({ t, language, surahName, ayahNumber, text, options, shortcuts }: {
    t: Translations;
    language: Language;
    surahName?: string;
    ayahNumber?: number;
    text?: string;
    options: ShelfAction;
    shortcuts: ShelfAction[];
}) {
    const labels = webMushafShelfText(language);
    return (
        <aside className="shelf-context" data-shelf-controls aria-label={labels.nowReading}>
            {surahName && <>
                <header className="shelf-context-header">
                    <span className="shelf-context-mark"><Bookmark size={20} aria-hidden="true" /></span>
                    <div><p>{labels.nowReading}</p><h2>{surahName}</h2></div>
                </header>
                {ayahNumber && <div className="shelf-context-ayah" data-shelf-context-ayah={ayahNumber}>
                    <p>{t.ayahNumber} · {formatNumber(ayahNumber, language)}</p>
                    {text && <blockquote className="font-quran notranslate" lang="ar" dir="rtl">{text}</blockquote>}
                    <ShelfButton action={options} dir={t.dir} variant="outline" />
                </div>}
            </>}
            <section className="shelf-context-shortcuts" aria-labelledby="shelf-shortcuts-title">
                <h3 id="shelf-shortcuts-title">{labels.shortcuts}</h3>
                {shortcuts.map(action => <ShelfButton key={action.id} action={action} dir={t.dir} variant="card" />)}
            </section>
        </aside>
    );
}
