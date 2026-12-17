import { useCallback, useEffect, useImperativeHandle, useRef, useState, type ReactNode, type RefObject } from 'react';
import { Archive, ArrowUpRight, BookOpen, Bookmark, Check, ChevronLeft, ChevronRight, Download, Headphones, Layers3, Menu, Wrench, X, type LucideIcon } from 'lucide-react';
import type { Language, Translations } from '../i18n/translations';
import { readingControlsText } from '../i18n/readingControlsText';
import { webMushafShelfText } from '../i18n/webMushafShelfText';
import { formatNumber } from '../utils/quranUtils';
import { desktopShelfQuery, useWebShelfDialogPolicy } from './WebShelfDialogs';
import './webMushafShelf.css';
import './webMobileMushafShelf.css';

const categories = [
    { id: 'reading', icon: BookOpen },
    { id: 'review', icon: Layers3 },
    { id: 'audio', icon: Headphones },
    { id: 'library', icon: Archive },
    { id: 'settings', icon: Wrench },
] as const;

export type ShelfCategory = typeof categories[number]['id'];
export type ShelfAction = {
    id: string;
    label: string;
    icon: LucideIcon;
    onClick: (trigger: HTMLButtonElement) => void;
    active?: boolean;
    disabled?: boolean;
    elementId?: string;
    dialog?: boolean;
    keepHiddenWords?: boolean;
    quizEntry?: boolean;
    badge?: number;
};
export type ShelfGroups = Record<ShelfCategory, ShelfAction[]>;

function ShelfCategoryButtons({ labels, selected, panelId, onSelect }: {
    labels: Record<ShelfCategory, string>;
    selected: ShelfCategory | null;
    panelId: string;
    onSelect: (id: ShelfCategory) => void;
}) {
    return categories.map(({ id, icon: Icon }) => (
        <button key={id} type="button" data-shelf-category={id}
            aria-controls={panelId} aria-expanded={selected === id}
            onClick={() => onSelect(id)}>
            <Icon size={20} aria-hidden="true" />
            <span>{labels[id]}</span>
        </button>
    ));
}

function ShelfButton({ action, dir, variant, showLabelTooltip = variant === 'quiet' }: {
    action: ShelfAction;
    dir: string;
    variant: 'card' | 'quiet' | 'outline';
    showLabelTooltip?: boolean;
}) {
    const Icon = action.icon;
    const Disclosure = dir === 'rtl' ? ChevronLeft : ChevronRight;
    const { openWindow } = useWebShelfDialogPolicy();
    return (
        <button type="button" id={action.elementId}
            className={`shelf-action shelf-action--${variant}`} data-shelf-action={action.id}
            data-open-web-mutashabihat-quiz={action.quizEntry || undefined}
            aria-haspopup={action.dialog ? 'dialog' : undefined}
            aria-pressed={action.active} disabled={action.disabled}
            title={showLabelTooltip ? action.label : undefined}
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

function ShelfAppDownload({ label }: { label: string }) {
    return (
        <a className="shelf-app-download" href="https://play.google.com/store/apps/details?id=com.mushafalmurajaa.app"
            target="_blank" rel="noopener noreferrer">
            <span className="shelf-app-download-icon"><Download size={17} aria-hidden="true" /></span>
            <span className="shelf-app-download-label">
                <strong>{label}</strong>
                <bdi dir="ltr" lang="en">Google Play</bdi>
            </span>
            <ArrowUpRight className="shelf-app-download-arrow" size={16} aria-hidden="true" />
        </a>
    );
}

export function WebShelfHeader({ t, language, fullscreenExit, children }: {
    t: Translations;
    language: Language;
    fullscreenExit?: ShelfAction;
    children?: ReactNode;
}) {
    return (
        <header id="mushaf-controls-header" className="shelf-header" dir={t.dir} data-shelf-controls>
            <div className="shelf-brand">
                <img className="shelf-brand-mark" src="/icons/icon-96.webp" alt="" width={42} height={42} />
                <strong>{t.mushafAlMurajaa}</strong>
            </div>
            {children && <div className="shelf-fullscreen-controls">{children}</div>}
            {fullscreenExit && <ShelfButton action={fullscreenExit} dir={t.dir} variant="outline" showLabelTooltip />}
            <ShelfAppDownload label={webMushafShelfText(language).downloadApp} />
        </header>
    );
}

export function WebMobileShelf({ t, language, title, juz, groups, drawerRef, tajweed, tourCategory }: {
    t: Translations;
    language: Language;
    title?: string;
    juz?: number;
    groups: ShelfGroups;
    drawerRef: RefObject<HTMLDialogElement | null>;
    tajweed?: ReactNode;
    tourCategory?: ShelfCategory;
}) {
    const [selection, setSelected] = useState<ShelfCategory>('reading');
    const [open, setOpen] = useState(false);
    const selected = tourCategory ?? selection;
    const text = webMushafShelfText(language);
    const labels = { ...text, settings: text.siteTools };
    const toolsLabel = readingControlsText(language).tools;
    const close = () => drawerRef.current?.close();

    return (
        <header id="mushaf-controls-header" className="mobile-shelf-header" dir={t.dir} data-shelf-controls>
            <button type="button" className="mobile-shelf-menu" data-mobile-shelf-trigger
                aria-label={toolsLabel} aria-haspopup="dialog" aria-controls="mobile-mushaf-shelf" aria-expanded={open || !!tourCategory}
                onClick={() => {
                    drawerRef.current?.showModal();
                    setOpen(true);
                }}>
                <Menu size={22} aria-hidden="true" />
            </button>
            <div className="mobile-shelf-heading">
                <h1>{title ?? t.mushafAlMurajaa}</h1>
                {juz && <span>{t.juz} {formatNumber(juz, language)}</span>}
            </div>
            <ShelfAppDownload label={text.downloadApp} />
            <dialog ref={drawerRef} id="mobile-mushaf-shelf" className="mobile-shelf-drawer" dir={t.dir}
                open={tourCategory ? true : undefined} inert={!!tourCategory}
                aria-labelledby="mobile-shelf-title" onClose={() => setOpen(false)}
                onClick={event => {
                    if (event.target !== event.currentTarget) return;
                    const { left, right } = event.currentTarget.getBoundingClientRect();
                    if (event.clientX < left || event.clientX > right) close();
                }}>
                <button type="button" className="mobile-shelf-drawer-heading" aria-label={t.close} onClick={close}>
                    <img src="/icons/icon-96.webp" width={35} height={35} alt="" />
                    <span id="mobile-shelf-title" className="mobile-shelf-drawer-title">{toolsLabel}</span>
                    <span className="shelf-dismiss" aria-hidden="true"><X size={20} /></span>
                </button>
                <div className="mobile-shelf-columns">
                    <nav id="navigation-bar" className="shelf-categories" aria-label={toolsLabel}>
                        <ShelfCategoryButtons labels={labels} selected={selected} panelId="mobile-shelf-tools" onSelect={setSelected} />
                    </nav>
                    <section key={selected} className="mobile-shelf-tools" id="mobile-shelf-tools"
                        data-shelf-panel={selected} aria-labelledby="mobile-shelf-section-title">
                        <h3 id="mobile-shelf-section-title">{labels[selected]}</h3>
                        <div className="mobile-shelf-actions">
                            {groups[selected].map(action => (
                                <ShelfButton key={action.id} dir={t.dir} variant="card" action={{
                                    ...action,
                                    onClick: trigger => {
                                        // The legend stays in the drawer. Other direct actions return to the reader.
                                        if (!action.dialog && action.id !== 'tajweed') close();
                                        action.onClick(trigger);
                                    },
                                }} />
                            ))}
                        </div>
                    </section>
                </div>
                {tajweed && <div className="shelf-reader-tools mobile-shelf-accessory" hidden={selected !== 'reading'}
                    data-shelf-reader-tools>{tajweed}</div>}
            </dialog>
        </header>
    );
}

export type MobileRecitationPlayerHandle = {
    show: () => void;
    keepVisible: () => void;
};

export function WebMobileRecitationPlayer({ controlsRef, dir, label, children }: {
    controlsRef: RefObject<MobileRecitationPlayerHandle | null>;
    dir: Translations['dir'];
    label: string;
    children: ReactNode;
}) {
    const [visible, setVisible] = useState(true);
    const idleTimer = useRef<number | undefined>(undefined);
    const clearIdleTimer = useCallback(() => window.clearTimeout(idleTimer.current), []);
    const restartIdleTimer = useCallback(() => {
        clearIdleTimer();
        idleTimer.current = window.setTimeout(() => setVisible(false), 5_000);
    }, [clearIdleTimer]);

    useEffect(() => {
        restartIdleTimer();
        return clearIdleTimer;
    }, [clearIdleTimer, restartIdleTimer]);

    useImperativeHandle(controlsRef, () => ({
        show() {
            setVisible(true);
            restartIdleTimer();
        },
        keepVisible() {
            if (visible) restartIdleTimer();
        },
    }), [restartIdleTimer, visible]);

    return (
        <section className="shelf-reader-tools mobile-shelf-player" dir={dir} aria-label={label}
            data-mobile-recitation-player data-shelf-controls hidden={!visible}
            onKeyDownCapture={restartIdleTimer} onChangeCapture={restartIdleTimer}>
            {children}
        </section>
    );
}

export function WebShelfNavigation({ language, t, groups, tourCategory }: {
    language: Language;
    t: Translations;
    groups: ShelfGroups;
    tourCategory?: ShelfCategory;
}) {
    const [selection, setSelected] = useState<ShelfCategory | null>(() =>
        window.matchMedia(desktopShelfQuery).matches ? 'reading' : null);
    const selected = tourCategory ?? selection;
    const containerRef = useRef<HTMLDivElement>(null);
    const navRef = useRef<HTMLElement>(null);
    const text = webMushafShelfText(language);
    const labels = { ...text, settings: text.siteTools };
    const toolLabel = readingControlsText(language).tools;
    const close = () => {
        if (!selected || tourCategory) return;
        navRef.current?.querySelector<HTMLButtonElement>(`[data-shelf-category="${selected}"]`)?.focus();
        setSelected(null);
    };
    useEffect(() => {
        if (!selected || tourCategory) return;
        const dismissMobilePanel = (event: PointerEvent) => {
            if (window.matchMedia('(max-width: 800px)').matches && event.target instanceof Node
                && !containerRef.current?.contains(event.target)) setSelected(null);
        };
        document.addEventListener('pointerdown', dismissMobilePanel);
        return () => document.removeEventListener('pointerdown', dismissMobilePanel);
    }, [selected, tourCategory]);
    return (
        <div ref={containerRef} className="shelf-tools" dir={t.dir} data-shelf-controls data-shelf-open={Boolean(selected) || undefined} onKeyDown={event => {
            if (event.key !== 'Escape' || !selected) return;
            event.stopPropagation();
            close();
        }}>
            <nav ref={navRef} id="navigation-bar" className="shelf-categories" aria-label={toolLabel}>
                <ShelfCategoryButtons labels={labels} selected={selected} panelId="mushaf-shelf-tools"
                    onSelect={id => setSelected(current => current === id ? null : id)} />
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

export function WebShelfContext({ t, language, surahName, ayahNumber, text, options, shortcuts, scrollablePreview }: {
    t: Translations;
    language: Language;
    surahName?: string;
    ayahNumber?: number;
    text?: string;
    options: ShelfAction;
    shortcuts: ShelfAction[];
    scrollablePreview?: boolean;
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
                    {text && <blockquote key={scrollablePreview ? text : undefined}
                        tabIndex={scrollablePreview ? 0 : undefined} className="font-quran notranslate" lang="ar" dir="rtl">
                        {text}
                    </blockquote>}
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
