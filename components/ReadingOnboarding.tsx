import { useId, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react';
import { createPortal } from 'react-dom';
import { BookOpenText, ChevronLeft, ChevronRight, Ellipsis, Eye, EyeOff, Hand, Play, ZoomIn } from 'lucide-react';
import { readingControlsText } from '../i18n/readingControlsText';
import { readingViewText } from '../i18n/readingViewText';
import { localizeNumber, translations, type Language } from '../i18n/translations';
import './readingOnboarding.css';

export type ReadingOnboardingStage = 'reveal' | 'index' | 'index-open' | 'practice' | 'practice-masked'
    | 'audio-entry' | 'audio' | 'more' | 'zoom' | 'zoom-larger';

interface Props {
    stage: ReadingOnboardingStage;
    language: string;
    isRTL: boolean;
    onNext: () => void;
    onBack: () => void;
    onSkip: () => void;
}

const steps = {
    reveal: { number: 1, icon: Hand, target: '' },
    index: { number: 2, icon: BookOpenText, target: '[data-reading-action="index"]' },
    'index-open': { number: 2, icon: BookOpenText, target: '[data-reading-index]' },
    practice: { number: 3, icon: EyeOff, target: '[data-reading-practice-panel]' },
    'practice-masked': { number: 3, icon: Eye, target: '[data-reading-action="show-all"]' },
    'audio-entry': { number: 4, icon: Play, target: '[data-reading-action="audio"]' },
    audio: { number: 4, icon: Play, target: '#tour-audio-player' },
    more: { number: 5, icon: Ellipsis, target: '[data-reading-panel="more"] [data-reading-action="settings-shortcut"]' },
    zoom: { number: 6, icon: ZoomIn, target: '[data-reading-panel="zoom"] [data-reading-action="zoom-out"]' },
    'zoom-larger': { number: 6, icon: ZoomIn, target: '[data-reading-panel="zoom"] .unified-reading-panel-heading' },
} as const;
const stepCount = steps.zoom.number;

const descriptions: Record<'ar' | 'en', Record<ReadingOnboardingStage, string>> = {
    ar: {
        reveal: 'المس صفحة المصحف لتظهر أدوات القراءة أسفل الشاشة.',
        index: 'من الفهرس تنتقل إلى السورة أو الجزء المطلوب وتصل إلى مرجعياتك.',
        'index-open': 'تصفّح تبويبات السور والأجزاء والمرجعيات. يمكنك العودة إلى الصفحة التي كنت تقرؤها.',
        practice: 'يمكنك إخفاء الآيات أو الكلمات أو اختبار بدايات الآيات ونهاياتها. جرّب إخفاء أول كلمة من كل آية.',
        'practice-masked': 'أثناء القراءة يمكنك لمس الكلمات المخفية لكشفها والتحقق من حفظك. اضغط «إظهار الكل» الآن لاستعادة النص كاملًا.',
        'audio-entry': 'يفتح زر التشغيل مشغل التلاوة. يمكنك رؤية أدواته قبل بدء الاستماع.',
        audio: 'اسم القارئ ظاهر في المشغل. ومن إعداداته تختار القارئ ونطاق الآيات والتكرار والسرعة.',
        more: 'تجد هنا الإعدادات والبحث ومرجعية الصفحة ووضع الصلاة. افتح أيقونة الترس للوصول سريعًا إلى الإعدادات.',
        zoom: 'كبّر القراءة من «المزيد» أو بإبعاد إصبعين على الصفحة. جرّب تغيير الحجم لترى النسبة في شريط الأدوات.',
        'zoom-larger': 'تظهر نسبة التكبير كلما غيّرت الحجم. للعودة إلى المصحف الأصلي، صغّر القراءة إلى أقل من ١٠٠٪.',
    },
    en: {
        reveal: 'Tap the Quran page to reveal the reading controls at the bottom of the screen.',
        index: 'Use the index to jump to a surah or juz and find your bookmarks.',
        'index-open': 'Browse the surah, juz, and bookmark tabs. You can then return to the page you were reading.',
        practice: 'Hide verses or words, or practice the beginnings and endings of verses. Try hiding the first word of each verse.',
        'practice-masked': 'During reading, tap hidden words to reveal them and check your recall. Select Show All now to restore the full text.',
        'audio-entry': 'The play button opens the recitation player. You can see its controls before listening.',
        audio: 'The player shows the reciter’s name. In its settings you can choose a reciter, verse range, repeat, and speed.',
        more: 'Find settings, search, page bookmarks, and prayer mode here. The gear opens settings directly.',
        zoom: 'Enlarge the text from More or spread two fingers apart on the page. Try zooming to see the percentage above the controls.',
        'zoom-larger': 'The zoom percentage appears each time you change the size. To return to the original page, pinch inward below 100%.',
    },
};

const actionLabels: Record<'ar' | 'en', Partial<Record<ReadingOnboardingStage, string>>> = {
    ar: {
        index: 'افتح الفهرس',
        practice: 'أخفِ أول كلمة',
        'audio-entry': 'افتح مشغل التلاوة',
        more: 'افتح حجم الخط',
        zoom: 'جرّب التكبير',
        'zoom-larger': 'إنهاء الجولة',
    },
    en: {
        index: 'Open the index',
        practice: 'Hide first words',
        'audio-entry': 'Open the recitation player',
        more: 'Open text size',
        zoom: 'Try zooming',
        'zoom-larger': 'Finish tour',
    },
};

interface Spotlight {
    left: number;
    top: number;
    width: number;
    height: number;
}

interface Placement {
    left: number;
    top: number;
    spotlight?: Spotlight;
    pointer?: { side: 'top' | 'bottom'; offset: number };
}

const gap = 12;
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(value, max));

export default function ReadingOnboarding({ stage, language, isRTL, onNext, onBack, onSkip }: Props) {
    const headingId = useId();
    const descriptionId = useId();
    const overlayRef = useRef<HTMLDivElement>(null);
    const cardRef = useRef<HTMLDivElement>(null);
    const headingRef = useRef<HTMLHeadingElement>(null);
    const [placement, setPlacement] = useState<Placement>();
    const { number, icon: Icon, target: selector } = steps[stage];
    const locale = language as Language;
    const t = translations[locale] || translations.en;
    const copyLocale = language === 'ar' ? 'ar' : 'en';
    const controls = readingControlsText(locale);
    const titles: Record<ReadingOnboardingStage, string> = {
        reveal: copyLocale === 'ar' ? 'أظهر أدوات القراءة' : 'Show reading controls',
        index: t.index,
        'index-open': t.index,
        practice: controls.practice,
        'practice-masked': t.showAll,
        'audio-entry': t.ayahRecitation,
        audio: t.ayahRecitation,
        more: controls.more,
        zoom: readingViewText(language).open,
        'zoom-larger': readingViewText(language).size,
    };
    const NextIcon = isRTL ? ChevronLeft : ChevronRight;
    const first = stage === 'reveal';
    const last = stage === 'zoom-larger';
    const allowsTargetTap = stage === 'index' || stage === 'practice-masked' || stage === 'audio-entry';
    const actionLabel = language === 'ar' || language === 'en' ? actionLabels[language][stage] : undefined;
    const nextLabel = stage === 'practice-masked' ? t.showAll : actionLabel || (last ? t.tourFinish : t.tourNext);
    const count = localizeNumber(number, locale);
    const total = localizeNumber(stepCount, locale);

    useLayoutEffect(() => {
        headingRef.current?.focus({ preventScroll: true });
    }, [stage]);

    useLayoutEffect(() => {
        const overlay = overlayRef.current;
        const card = cardRef.current;
        if (!overlay || !card) return;

        let frame = 0;
        let target: HTMLElement | null = null;
        let followUntil = performance.now() + 360;
        const resize = new ResizeObserver(schedule);
        resize.observe(overlay);
        resize.observe(card);

        function schedule() {
            if (!frame) frame = requestAnimationFrame(measure);
        }

        function measure() {
            frame = 0;
            if (!overlay || !card) return;
            const viewport = overlay.getBoundingClientRect();
            const insets = getComputedStyle(overlay);
            const safe = {
                left: viewport.left + parseFloat(insets.paddingLeft),
                right: viewport.right - parseFloat(insets.paddingRight),
                top: viewport.top + parseFloat(insets.paddingTop),
                bottom: viewport.bottom - parseFloat(insets.paddingBottom),
            };
            const nextTarget = selector
                ? Array.from(document.querySelectorAll<HTMLElement>(selector)).find(node =>
                    !node.closest('[hidden], [data-controls-visible="false"], [data-audio-visible="false"]')) ?? null
                : null;
            if (target !== nextTarget) {
                if (target) resize.unobserve(target);
                target = nextTarget;
                if (target) resize.observe(target);
                followUntil = performance.now() + 360;
            }

            let spotlight: Spotlight | undefined;
            if (target) {
                const origin = target.getBoundingClientRect();
                const left = Math.max(safe.left - 6, origin.left - 4);
                const right = Math.min(safe.right + 6, origin.right + 4);
                const top = Math.max(safe.top - 6, origin.top - 4);
                // Keep the index tabs in view without highlighting the complete full-height drawer.
                const bottom = Math.min(safe.bottom + 6, origin.bottom + 4,
                    stage === 'index-open' ? origin.top + 125 : Number.POSITIVE_INFINITY);
                if (right - left > 8 && bottom - top > 8) spotlight = { left, top, width: right - left, height: bottom - top };
            }

            const { width, height } = card.getBoundingClientRect();
            const center = spotlight ? spotlight.left + spotlight.width / 2 : (safe.left + safe.right) / 2;
            const left = clamp(center - width / 2, safe.left, safe.right - width);
            let top = first ? safe.bottom - height : (safe.top + safe.bottom - height) / 2;
            let pointer: Placement['pointer'];
            if (spotlight) {
                const above = spotlight.top - gap - height;
                const below = spotlight.top + spotlight.height + gap;
                if (above >= safe.top) {
                    top = above;
                    pointer = { side: 'bottom', offset: clamp(center - left, 24, width - 24) };
                } else if (below + height <= safe.bottom) {
                    top = below;
                    pointer = { side: 'top', offset: clamp(center - left, 24, width - 24) };
                } else {
                    top = spotlight.top - safe.top > safe.bottom - below ? safe.top : safe.bottom - height;
                }
            }
            setPlacement({ left: left - viewport.left, top: clamp(top, safe.top, safe.bottom - height) - viewport.top, spotlight, pointer });
            if (performance.now() < followUntil) schedule();
        }

        const changes = new MutationObserver(records => {
            if (records.some(record => !overlay.contains(record.target))) schedule();
        });
        changes.observe(document.body, { childList: true, subtree: true, attributes: true,
            attributeFilter: ['hidden', 'inert', 'aria-hidden', 'data-reading-panel', 'data-controls-visible', 'data-audio-visible'] });
        window.addEventListener('resize', schedule);
        window.addEventListener('scroll', schedule, true);
        measure();
        return () => {
            cancelAnimationFrame(frame);
            resize.disconnect();
            changes.disconnect();
            window.removeEventListener('resize', schedule);
            window.removeEventListener('scroll', schedule, true);
        };
    }, [stage, selector, first]);

    const handleKeyDown = (event: KeyboardEvent) => {
        if (event.key === 'Escape') {
            event.preventDefault();
            event.stopPropagation();
            onSkip();
        }
        if (event.key !== 'Tab') return;
        const buttons = cardRef.current?.querySelectorAll<HTMLButtonElement>('button');
        if (!buttons?.length) return;
        const firstButton = buttons[0];
        const lastButton = buttons[buttons.length - 1];
        if (event.shiftKey && (document.activeElement === firstButton || document.activeElement === headingRef.current)) {
            event.preventDefault();
            lastButton.focus();
        } else if (!event.shiftKey && document.activeElement === lastButton) {
            event.preventDefault();
            firstButton.focus();
        }
    };

    return createPortal(
        <div ref={overlayRef} className="reading-onboarding" dir={isRTL ? 'rtl' : 'ltr'}
            data-reading-onboarding={stage} data-reading-onboarding-step={number}>
            <div className="reading-onboarding-surface" aria-hidden="true"
                data-reading-onboarding-reveal={first || undefined}
                data-has-spotlight={Boolean(placement?.spotlight)}
                onClick={first ? onNext : undefined}>
                {placement?.spotlight && (
                    <div className="reading-onboarding-spotlight" data-reading-onboarding-spotlight
                        data-reading-onboarding-target-tap={allowsTargetTap || undefined}
                        style={placement.spotlight} onClick={allowsTargetTap ? onNext : undefined} />
                )}
            </div>
            <div ref={cardRef} className="reading-onboarding-coach" data-positioned={Boolean(placement)}
                style={placement ? { top: placement.top, left: placement.left } : undefined}
                role="dialog" aria-modal="true" aria-labelledby={headingId} aria-describedby={descriptionId} onKeyDown={handleKeyDown}>
                {placement?.pointer && <span className="reading-onboarding-pointer" data-side={placement.pointer.side}
                    style={{ left: placement.pointer.offset }} aria-hidden="true" />}
                <div className="reading-onboarding-card">
                    <div className="reading-onboarding-heading">
                        <div className="reading-onboarding-icon"><Icon size={21} aria-hidden="true" /></div>
                        <h2 ref={headingRef} id={headingId} tabIndex={-1}>{titles[stage]}</h2>
                        <bdi className="reading-onboarding-count" dir="ltr" role="status"
                            aria-label={copyLocale === 'ar' ? `الخطوة ${count} من ${total}` : `Step ${count} of ${total}`}>
                            {count} / {total}
                        </bdi>
                    </div>
                    <p id={descriptionId} lang={copyLocale} dir={copyLocale === 'ar' ? 'rtl' : 'ltr'}>{descriptions[copyLocale][stage]}</p>
                    <div className="reading-onboarding-progress" aria-hidden="true">
                        {Array.from({ length: stepCount }, (_, index) =>
                            <span key={index} data-complete={index < number} data-current={index === number - 1} />
                        )}
                    </div>
                    <div className="reading-onboarding-actions">
                        <button type="button" data-reading-onboarding-skip onClick={onSkip}>{t.tourSkipAction}</button>
                        <div className="reading-onboarding-navigation">
                            {!first && <button type="button" data-reading-onboarding-back onClick={onBack}>{t.tourPrevious}</button>}
                            <button type="button" data-reading-onboarding-next onClick={onNext}>
                                {nextLabel}
                                {!last && <NextIcon size={16} aria-hidden="true" />}
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        </div>,
        document.body,
    );
}
