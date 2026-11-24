import { Capacitor } from '@capacitor/core';
import { useId, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react';
import { createPortal } from 'react-dom';
import {
    Bell, BookOpenText, ChevronLeft, ChevronRight, CircleDot, CircleHelp, Download,
    Ellipsis, Eye, EyeOff, Hand, Hash, Play, Settings, StickyNote, WholeWord, ZoomIn,
} from 'lucide-react';
import { readingControlsText } from '../i18n/readingControlsText';
import { readingViewText } from '../i18n/readingViewText';
import { localizeNumber, translations, type Language } from '../i18n/translations';
import './readingOnboarding.css';

export type ReadingOnboardingStage = 'reveal' | 'index' | 'index-open' | 'practice-entry' | 'practice' | 'practice-masked'
    | 'audio-entry' | 'audio' | 'more-entry' | 'zoom' | 'prayer' | 'download' | 'notifications' | 'help'
    | 'ayah' | 'ayah-menu' | 'surah' | 'surah-menu' | 'word' | 'word-meaning' | 'word-notes' | 'settings';

interface Props {
    stage: ReadingOnboardingStage;
    language: string;
    isRTL: boolean;
    onNext: () => void;
    onBack: () => void;
    onSkip: () => void;
}

const steps = {
    reveal: { number: 1, icon: Hand, target: [] },
    index: { number: 2, icon: BookOpenText, target: ['[data-reading-action="index"]'] },
    'index-open': { number: 2, icon: BookOpenText, target: ['[data-reading-index]'] },
    'practice-entry': { number: 3, icon: EyeOff, target: ['[data-reading-action="practice"]'] },
    practice: { number: 3, icon: EyeOff, target: ['[data-reading-practice-panel]'] },
    'practice-masked': { number: 3, icon: Eye, target: ['[data-reading-action="show-all"]'] },
    'audio-entry': { number: 4, icon: Play, target: ['[data-reading-action="audio"]'] },
    audio: { number: 4, icon: Play, target: ['#tour-audio-player'] },
    'more-entry': { number: 5, icon: Ellipsis, target: ['[data-reading-action="more"]'] },
    zoom: { number: 6, icon: ZoomIn, target: ['[data-reading-panel="more"] [data-reading-action="zoom"]'] },
    prayer: { number: 7, icon: CircleDot, target: ['[data-reading-panel="more"] [data-reading-action="prayer"]'] },
    download: { number: 8, icon: Download, target: ['[data-reading-panel="more"] [data-reading-action="download"]'] },
    notifications: { number: 9, icon: Bell, target: ['[data-reading-panel="more"] [data-reading-action="notifications"]', '[data-reading-panel="more"] [data-reading-action="reminders"]'] },
    help: { number: 10, icon: CircleHelp, target: ['[data-reading-panel="more"] [data-reading-action="help"]'] },
    ayah: { number: 11, icon: Hash, target: ['[data-reading-onboarding-sample] #tour-ayah-number'] },
    'ayah-menu': { number: 11, icon: Hash, target: ['[data-reading-onboarding-ayah-menu]'] },
    surah: { number: 12, icon: BookOpenText, target: ['[data-reading-onboarding-sample] #tour-surah-name'] },
    'surah-menu': { number: 12, icon: BookOpenText, target: ['[data-reading-onboarding-surah-menu]'] },
    word: { number: 13, icon: WholeWord, target: ['[data-reading-onboarding-sample] #tour-word-long-press'] },
    'word-meaning': { number: 13, icon: WholeWord, target: ['[data-reading-onboarding-word-meaning]'] },
    'word-notes': { number: 13, icon: StickyNote, target: ['[data-reading-onboarding-word-notes]'] },
    settings: { number: 14, icon: Settings, target: ['[data-reading-panel="more"] [data-reading-action="settings-shortcut"]', '[data-reading-panel="more"] [data-reading-action="settings"]'] },
} as const;
const stepCount = steps.settings.number;
const isNative = Capacitor.isNativePlatform();

const descriptions: Record<'ar' | 'en', Record<ReadingOnboardingStage, string>> = {
    ar: {
        reveal: 'المس صفحة المصحف لتظهر أدوات القراءة أسفل الشاشة.',
        index: 'من الفهرس تنتقل إلى السورة أو الجزء المطلوب وتصل إلى مرجعياتك.',
        'index-open': 'تصفّح تبويبات السور والأجزاء والمرجعيات. يمكنك العودة إلى الصفحة التي كنت تقرؤها.',
        'practice-entry': 'افتح «اختبار الحفظ» لترى طرق مراجعة ما حفظته من الصفحة.',
        practice: 'يمكنك إخفاء الآيات أو الكلمات، أو اختيار «إخفاء أول كلمة» و«إخفاء آخر كلمة». جرّب إخفاء أول كلمة من كل آية.',
        'practice-masked': 'أثناء القراءة يمكنك لمس الكلمات المخفية لكشفها والتحقق من حفظك. اضغط «ظهور الكل» الآن لاستعادة النص كاملًا.',
        'audio-entry': 'يفتح زر التشغيل مشغل التلاوة. يمكنك رؤية أدواته قبل بدء الاستماع.',
        audio: 'يظهر اسم القارئ في المشغّل. غيّره من القائمة وحدّد نطاق الآيات من الإعدادات. يظهر التكرار والسرعة أثناء التشغيل.',
        'more-entry': 'افتح «المزيد» للوصول إلى أدوات القراءة والإعدادات.',
        zoom: 'كبّر القراءة بالضغط على هذا الزر أو بإبعاد إصبعين على صفحة المصحف.',
        prayer: 'أثناء الصلاة، فعّل وضع الصلاة ليظهر زر يكشف النص المخفي بيد واحدة.',
        download: isNative
            ? 'نزّل تلاوات القارئ من هنا لسماعها دون إنترنت. ويمكنك أيضًا إعادة سماع الآيات التي حفظها التطبيق أثناء الاستماع.'
            : 'ثبّت المصحف أو حمّل صفحاته للقراءة دون إنترنت. ويمكن الاستماع إلى التلاوات المحفوظة على جهازك.',
        notifications: 'اضبط موعد المراجعة من «التذكيرات» في الإعدادات. تجد التنبيه هنا عند وصوله.',
        help: 'افتح المساعدة لإعادة الجولة أو مشاهدة فيديو الشرح من قسم الشروحات.',
        ayah: 'المس رقم الآية لفتح خياراتها. يبيّن لون الرقم تقييم حفظك، والخط أسفله يشير إلى المتشابهات.',
        'ayah-menu': 'من خيارات الآية تقرأ التفسير، وتضيف ملاحظة أو مرجعية، وتقيّم الحفظ، وتطّلع على المتشابهات المتاحة.',
        surah: 'المس اسم السورة لفتح خيارات تقييم الحفظ.',
        'surah-menu': 'قيّم حفظ السورة كلها، أو اختر مجموعة من آياتها لتقييمها دفعة واحدة.',
        word: 'اضغط مطوّلًا على كلمة لنحو نصف ثانية. يظهر معناها ويمكن سماع نطقها حسب إعداداتك.',
        'word-meaning': 'تجد هنا معنى الكلمة. ويمكنك فتح خيارات المراجعة لتسجيل صعوبة أو ملاحظة تخصّ هذه الكلمة.',
        'word-notes': 'من نافذة معنى الكلمة سجّل نسيانها أو صعوبة نطقها، أو أضف ملاحظة. تجد كلماتك المسجّلة في مكتبة الكلمات.',
        settings: 'يفتح الترس شاشة الإعدادات، وفيها تخصيص المظهر والإيماءات والأدوات التي تظهر لك.',
    },
    en: {
        reveal: 'Tap the Quran page to reveal the reading controls at the bottom of the screen.',
        index: 'Use the index to jump to a surah or juz and find your bookmarks.',
        'index-open': 'Browse the surah, juz, and bookmark tabs. You can then return to the page you were reading.',
        'practice-entry': 'Open Review to see ways to practice the page you have memorized.',
        practice: 'Hide verses or words, or practice the beginnings and endings of verses. Try hiding the first word of each verse.',
        'practice-masked': 'During reading, tap hidden words to reveal them and check your recall. Select Show All now to restore the full text.',
        'audio-entry': 'The play button opens the recitation player. You can see its controls before listening.',
        audio: 'Choose the reciter from the list and set the verse range from the gear. Repeat and speed controls appear in the player during playback.',
        'more-entry': 'Open More to find reading tools and settings.',
        zoom: 'Enlarge the text with this button or spread two fingers apart on the Mushaf page.',
        prayer: 'Turn on Prayer Mode to reveal hidden text with one hand while praying.',
        download: isNative
            ? 'Download recitations from your chosen reciter to listen offline. Some recitations you have already heard may be available if the app kept a copy.'
            : 'Install the Quran or download pages to read offline. You can also listen to recitations saved on your device.',
        notifications: 'See alerts in Notifications. Create a reminder in Reminders to receive an alert when it is due.',
        help: 'Find the illustrated guide, video, and this tour in the Help section of Settings.',
        ayah: 'Tap a verse number to see its options. The number color reflects your memorization rating, and the underline marks similar verses.',
        'ayah-menu': 'Read the explanation, add a note or bookmark, rate your memorization, or view similar verses when available.',
        surah: 'Tap the surah name to open its memorization rating options.',
        'surah-menu': 'Rate your memorization of the entire surah or select a group of verses to rate together.',
        word: 'Press and hold a word for about half a second. You can see the meaning and hear its pronunciation, depending on your settings.',
        'word-meaning': 'Read the word’s meaning here, or open its review options to mark a difficulty or add a note.',
        'word-notes': 'From the word meaning window, mark a forgotten word or a pronunciation difficulty, or add a note. Find saved words in the Words library.',
        settings: 'Open the gear in More to customize the reading view, appearance, and which tools you see.',
    },
};

const actionLabels: Record<'ar' | 'en', Partial<Record<ReadingOnboardingStage, string>>> = {
    ar: {
        index: 'افتح الفهرس',
        'practice-entry': 'افتح اختبار الحفظ',
        practice: 'أخفِ أول كلمة',
        'audio-entry': 'افتح مشغل التلاوة',
        'more-entry': 'افتح المزيد',
        ayah: 'اعرض خيارات الآية',
        surah: 'اعرض خيارات السورة',
        word: 'اعرض معنى الكلمة',
        'word-meaning': 'اعرض ملاحظات الكلمة',
        settings: 'إنهاء الجولة',
    },
    en: {
        index: 'Open the index',
        'practice-entry': 'Open Review',
        practice: 'Hide first words',
        'audio-entry': 'Open the recitation player',
        'more-entry': 'Open More',
        ayah: 'Show verse options',
        surah: 'Show surah options',
        word: 'Show word meaning',
        'word-meaning': 'Show word notes',
        settings: 'Finish tour',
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
const tappableStages: ReadonlySet<ReadingOnboardingStage> = new Set([
    'index', 'practice-entry', 'practice-masked', 'audio-entry', 'more-entry', 'ayah', 'surah',
]);

function findVisibleTarget(selectors: readonly string[]) {
    for (const selector of selectors) {
        const match = Array.from(document.querySelectorAll<HTMLElement>(selector)).find(node =>
            !node.closest('[hidden], [data-controls-visible="false"], [data-audio-visible="false"]'));
        if (match) return match;
    }
    return null;
}

export default function ReadingOnboarding({ stage, language, isRTL, onNext, onBack, onSkip }: Props) {
    const headingId = useId();
    const descriptionId = useId();
    const overlayRef = useRef<HTMLDivElement>(null);
    const cardRef = useRef<HTMLDivElement>(null);
    const headingRef = useRef<HTMLHeadingElement>(null);
    const [placement, setPlacement] = useState<Placement>();
    const { number, icon: Icon, target: selectors } = steps[stage];
    const locale = language as Language;
    const t = translations[locale] || translations.en;
    const copyLocale = language === 'ar' ? 'ar' : 'en';
    const controls = readingControlsText(locale);
    const titles: Record<ReadingOnboardingStage, string> = {
        reveal: copyLocale === 'ar' ? 'أظهر أدوات القراءة' : 'Show reading controls',
        index: t.index,
        'index-open': t.index,
        'practice-entry': controls.practice,
        practice: controls.practice,
        'practice-masked': t.showAll,
        'audio-entry': t.ayahRecitation,
        audio: t.ayahRecitation,
        'more-entry': controls.more,
        zoom: readingViewText(language).open,
        prayer: t.prayerMode,
        download: isNative ? t.tourDownloadRecitationsTitle : t.installAndDownload,
        notifications: t.notifications,
        help: t.help,
        ayah: t.tourAyahNumberTitle,
        'ayah-menu': copyLocale === 'ar' ? 'خيارات الآية' : 'Verse options',
        surah: t.tourSurahNameTitle,
        'surah-menu': copyLocale === 'ar' ? 'تقييم حفظ السورة' : 'Surah memorization rating',
        word: t.tourLongPressTitle,
        'word-meaning': copyLocale === 'ar' ? 'معنى الكلمة' : 'Word meaning',
        'word-notes': t.wordReview.wordNoteLabel,
        settings: t.settings,
    };
    const NextIcon = isRTL ? ChevronLeft : ChevronRight;
    const first = stage === 'reveal';
    const last = stage === 'settings';
    const allowsTargetTap = tappableStages.has(stage);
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
            const nextTarget = findVisibleTarget(selectors);
            if (target !== nextTarget) {
                if (target) resize.unobserve(target);
                target = nextTarget;
                if (target) resize.observe(target);
                followUntil = performance.now() + 360;
            }

            let spotlight: Spotlight | undefined;
            if (target) {
                const scroller = target.closest<HTMLElement>('.unified-reading-controls-content');
                const panel = scroller?.getBoundingClientRect();
                let origin = target.getBoundingClientRect();
                if (scroller && panel && target.matches('button') && origin.height < panel.height) {
                    const overlapTop = panel.top - origin.top;
                    const overlapBottom = origin.bottom - panel.bottom;
                    if (overlapTop > 1 || overlapBottom > 1) {
                        scroller.scrollTop += overlapTop > 1 ? -overlapTop - 4 : overlapBottom + 4;
                        origin = target.getBoundingClientRect();
                    }
                }
                const left = Math.max(safe.left - 6, origin.left - 4);
                const right = Math.min(safe.right + 6, origin.right + 4);
                const top = Math.max(safe.top - 6, origin.top - 4, panel?.top ?? Number.NEGATIVE_INFINITY);
                // Keep the index tabs in view without highlighting the complete full-height drawer.
                const bottom = Math.min(safe.bottom + 6, origin.bottom + 4, panel?.bottom ?? Number.POSITIVE_INFINITY,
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
    }, [stage, selectors, first]);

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
