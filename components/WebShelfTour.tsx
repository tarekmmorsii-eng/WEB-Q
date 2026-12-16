import { useLayoutEffect, useRef, useState } from 'react';
import { Archive, BookOpen, ChevronLeft, ChevronRight, Headphones, Layers3, ListOrdered, Menu, Wrench, type LucideIcon } from 'lucide-react';
import type { Language, Translations } from '../i18n/translations';
import { webMushafShelfText } from '../i18n/webMushafShelfText';
import { webShelfTourText, type WebShelfTourStop } from '../i18n/webShelfTourText';
import { formatNumber } from '../utils/quranUtils';
import { webShelfTourSteps, type WebShelfTourStep } from '../utils/webShelfTourSteps';
import './webShelfTour.css';

const icons: Partial<Record<WebShelfTourStop, LucideIcon>> = {
    reading: BookOpen,
    verse: ListOrdered,
    review: Layers3,
    audio: Headphones,
    library: Archive,
    settings: Wrench,
};

const screenMargin = 14;
const spotPadding = 5;
const cardGap = 14;

type Spotlight = { left: number; top: number; width: number; height: number };
type TourLayout = { left: number; top: number; spotlight: Spotlight | null };

function findTarget({ id, selector, category }: WebShelfTourStep, mobile: boolean): HTMLElement | null {
    if (mobile && id === 'welcome') return document.querySelector<HTMLElement>('[data-mobile-shelf-trigger]');
    if (id === 'verse') {
        const reader = document.querySelector('.shelf-reading-main');
        if (reader) {
            const visible = reader.getBoundingClientRect();
            const lines = reader.querySelectorAll<HTMLElement>(
                '.swiper-slide-active .qpc-v2-line[data-line-type="ayah"], [data-enlarged-reading] .qpc-v2-line[data-line-type="ayah"]',
            );
            const visibleLines = Array.from(lines).filter(element => {
                const rect = element.getBoundingClientRect();
                return rect.height > 0 && rect.top >= visible.top && rect.bottom <= visible.bottom;
            });
            const line = visibleLines.find(element => element.querySelector('[data-open-ayah-options]')) ?? visibleLines[0];
            if (line) return line;
        }
        if (mobile) return document.querySelector<HTMLElement>('.mobile-shelf-heading');
    }
    if (mobile && category) return document.querySelector<HTMLElement>('#mobile-shelf-section-title');
    return document.querySelector<HTMLElement>(selector ?? `[data-shelf-panel="${category}"]`);
}

function layoutTour(viewport: HTMLDialogElement, card: HTMLElement, target: HTMLElement | null): TourLayout {
    const { clientWidth: viewportWidth, clientHeight: viewportHeight } = viewport;
    const { width, height } = card.getBoundingClientRect();
    const fit = (position: number, size: number, limit: number) =>
        Math.min(Math.max(screenMargin, position), Math.max(screenMargin, limit - size - screenMargin));
    const centered = { left: (viewportWidth - width) / 2, top: (viewportHeight - height) / 2, spotlight: null };
    const rect = target?.getBoundingClientRect();
    if (!rect || !rect.width || !rect.height) return centered;

    const left = Math.max(3, rect.left - spotPadding);
    const top = Math.max(3, rect.top - spotPadding);
    const right = Math.min(viewportWidth - 3, rect.right + spotPadding);
    const bottom = Math.min(viewportHeight - 3, rect.bottom + spotPadding);
    if (right <= left || bottom <= top) return centered;
    const spotlight = { left, top, width: right - left, height: bottom - top };
    const spaceLeft = left - cardGap - screenMargin;
    const spaceRight = viewportWidth - right - cardGap - screenMargin;
    if (Math.max(spaceLeft, spaceRight) >= width) {
        return {
            left: spaceRight >= spaceLeft ? right + cardGap : left - width - cardGap,
            top: fit((top + bottom - height) / 2, height, viewportHeight),
            spotlight,
        };
    }
    return {
        left: fit((left + right - width) / 2, width, viewportWidth),
        top: fit(viewportHeight - bottom >= top ? bottom + cardGap : top - height - cardGap, height, viewportHeight),
        spotlight,
    };
}

export default function WebShelfTour({ stepIndex, language, t, mobile = false, onStepChange, onDismiss }: {
    stepIndex: number;
    language: Language;
    t: Translations;
    mobile?: boolean;
    onStepChange: (stepIndex: number) => void;
    onDismiss: () => void;
}) {
    const dialogRef = useRef<HTMLDialogElement>(null);
    const cardRef = useRef<HTMLElement>(null);
    const headingRef = useRef<HTMLHeadingElement>(null);
    const [layout, setLayout] = useState<TourLayout>();
    const step = webShelfTourSteps[stepIndex];
    const labels = webMushafShelfText(language);
    const titles = { ...labels, welcome: t.interactiveTour, verse: t.tourAyahNumberTitle, settings: labels.siteTools };
    const lastStep = stepIndex === webShelfTourSteps.length - 1;
    const Next = t.dir === 'rtl' ? ChevronLeft : ChevronRight;
    const Previous = t.dir === 'rtl' ? ChevronRight : ChevronLeft;
    const Icon = mobile && step.id === 'welcome' ? Menu : icons[step.id];

    useLayoutEffect(() => {
        const dialog = dialogRef.current;
        if (!dialog) return;
        dialog.showModal();
        return () => dialog.close();
    }, []);

    useLayoutEffect(() => {
        const dialog = dialogRef.current;
        const card = cardRef.current;
        if (!dialog || !card) return;
        const target = findTarget(step, mobile);
        const update = () => setLayout(layoutTour(dialog, card, target));
        update();
        headingRef.current?.focus({ preventScroll: true });
        const observer = new ResizeObserver(update);
        observer.observe(dialog);
        observer.observe(card);
        if (target) observer.observe(target);
        window.addEventListener('scroll', update, true);
        return () => {
            observer.disconnect();
            window.removeEventListener('scroll', update, true);
        };
    }, [language, mobile, step]);

    return (
        <dialog ref={dialogRef} className="shelf-tour" data-web-shelf-tour={step.id}
            lang={language} dir={t.dir} aria-labelledby="shelf-tour-title" aria-describedby="shelf-tour-copy"
            onCancel={event => { event.preventDefault(); onDismiss(); }}
            onKeyDown={event => event.stopPropagation()}>
            {layout?.spotlight
                ? <div className="shelf-tour-spotlight" style={layout.spotlight} aria-hidden="true" />
                : <div className="shelf-tour-shade" aria-hidden="true" />}
            <section ref={cardRef} className="shelf-tour-card" style={layout && { left: layout.left, top: layout.top }}>
                <header className="shelf-tour-header">
                    {Icon
                        ? <span className="shelf-tour-icon"><Icon size={20} aria-hidden="true" /></span>
                        : <img className="shelf-tour-logo" src="/icons/icon-96.webp" alt="" width={40} height={40} />}
                    <h2 id="shelf-tour-title" tabIndex={-1} ref={headingRef}>{titles[step.id]}</h2>
                    <div className="shelf-tour-progress">
                        <bdi dir="ltr" aria-hidden="true">
                            {formatNumber(stepIndex + 1, language)} / {formatNumber(webShelfTourSteps.length, language)}
                        </bdi>
                        <progress aria-label={t.interactiveTour} max={webShelfTourSteps.length} value={stepIndex + 1} />
                    </div>
                </header>
                <p id="shelf-tour-copy">{webShelfTourText[language][step.id]}</p>
                <footer className="shelf-tour-footer">
                    <button type="button" className="shelf-tour-skip" onClick={onDismiss}>{t.tourSkipAction}</button>
                    <div className="shelf-tour-controls">
                        {stepIndex > 0 && (
                            <button type="button" onClick={() => onStepChange(stepIndex - 1)}>
                                <Previous size={16} aria-hidden="true" />{t.tourPrevious}
                            </button>
                        )}
                        <button type="button" className="shelf-tour-next" onClick={lastStep ? onDismiss : () => onStepChange(stepIndex + 1)}>
                            {lastStep ? t.tourFinish : t.tourNext}
                            {!lastStep && <Next size={16} aria-hidden="true" />}
                        </button>
                    </div>
                </footer>
            </section>
        </dialog>
    );
}
