import React, { useEffect, useState, useRef, useLayoutEffect } from 'react';
import { createPortal } from 'react-dom';
import clsx from 'clsx';
import { X } from 'lucide-react';
import { translations, Language } from '../i18n/translations';
import { useWordReviews, type WordReview } from '../services/wordReview';
import WordReviewEditor from './WordReviewEditor';
import { useReadingUiScale } from './ReadingUiScale';
import { useWebShelfDialogTarget } from './WebShelfDialogs';
import { hasWebWordMeanings, loadWebWordMeaning } from '../services/webWordMeanings';

export interface WordMeaningDetails {
    word: string;
    meaning: string;
    position: { x: number; y: number };
    isFallback?: boolean;
    needsWebMeaning?: boolean;
    fromQuranFoundation?: boolean;
    review: WordReview;
}

interface WordMeaningTooltipProps extends Omit<WordMeaningDetails, 'review'> {
    language?: string;
    review?: WordReview;
    onClose: () => void;
    stacked?: boolean;
    fallbackMessage?: string;
    hideTooltipHint?: string;
}

const WordMeaningTooltip: React.FC<WordMeaningTooltipProps> = ({ language='ar', review: initialReview, word, meaning, onClose, position, stacked = false, isFallback = false, needsWebMeaning = false, fromQuranFoundation = false, fallbackMessage, hideTooltipHint }) => {
    const locale=translations[language as Language]||translations.en;
    const text=locale.wordReview;
    const reviews = useWordReviews();
    const review = initialReview && (reviews[initialReview.key] ?? initialReview);
    const { surah, ayah, position: wordPosition } = initialReview ?? {};
    const lookupKey = needsWebMeaning && initialReview && hasWebWordMeanings(language)
        ? `${language}:${initialReview.key}` : null;
    const [fetchedMeaning, setFetchedMeaning] = useState<{ key: string; text: string }>();
    const webMeaning = lookupKey && fetchedMeaning?.key === lookupKey ? fetchedMeaning.text : undefined;
    const showFallback = isFallback && !webMeaning;
    const [editing, setEditing] = useState(false);
    const readingScale = useReadingUiScale();
    const dock = useWebShelfDialogTarget();
    const inDock = stacked || Boolean(dock);
    const enlarged = readingScale > 1;
    const [viewport, setViewport] = useState(() => ({ width: window.innerWidth, height: window.innerHeight }));
    const [isVisible, setIsVisible] = useState(false);
    const tooltipRef = useRef<HTMLDivElement>(null);
    const [tooltipHeight, setTooltipHeight] = useState<number>(0);

    useEffect(() => {
        if (!lookupKey || surah === undefined || ayah === undefined || wordPosition === undefined) return;
        const controller = new AbortController();
        void loadWebWordMeaning(language, surah, ayah, wordPosition, controller.signal).then(text => {
            if (text && !controller.signal.aborted) setFetchedMeaning({ key: lookupKey, text });
        }).catch(() => {});
        return () => controller.abort();
    }, [lookupKey, language, surah, ayah, wordPosition]);

    useLayoutEffect(() => {
        if (!inDock && tooltipRef.current) {
            setTooltipHeight(tooltipRef.current.offsetHeight);
        }
    }, [inDock, word, meaning, webMeaning, showFallback, readingScale, viewport, editing, review, language]);

    useEffect(() => {
        const resize = () => setViewport({ width: window.innerWidth, height: window.innerHeight });
        window.addEventListener('resize', resize);
        return () => window.removeEventListener('resize', resize);
    }, [enlarged]);

    useEffect(() => {
        const entryTimeout = setTimeout(() => setIsVisible(true), 10);

        const dismissOutside = (event: Event) => {
            if (event.target instanceof Node && !tooltipRef.current?.contains(event.target)) onClose();
        };

        if (stacked) {
            // Dismiss on the click so the underlying control can receive it
            // before the other window moves. Ignore release of the opening press.
            let pointerStarted = false;
            const trackPointer = () => { pointerStarted = true; };
            const onClick = (event: MouseEvent) => {
                if (pointerStarted || event.detail === 0) dismissOutside(event);
                pointerStarted = false;
            };
            document.addEventListener('pointerdown', trackPointer, true);
            document.addEventListener('click', onClick, true);
            return () => {
                clearTimeout(entryTimeout);
                document.removeEventListener('pointerdown', trackPointer, true);
                document.removeEventListener('click', onClick, true);
            };
        }

        const listenerTimeout = setTimeout(() => {
            document.addEventListener('pointerdown', dismissOutside);
        }, 150);

        return () => {
            clearTimeout(entryTimeout);
            clearTimeout(listenerTimeout);
            document.removeEventListener('pointerdown', dismissOutside);
        };
    }, [onClose, enlarged, stacked]);

    // Dimensions constraints
    const width = Math.min(260 * readingScale, (enlarged ? viewport.width : window.innerWidth) - 40);
    const safeTop = enlarged ? Math.max(20, (parseFloat(document.documentElement.style.getPropertyValue('--android-status-bar-height')) || 0) + 12) : 20;
    const safeBottom = enlarged ? Math.max(20, (parseFloat(document.documentElement.style.getPropertyValue('--android-navigation-bar-height')) || 0) + 12) : 20;

    // Horizontal centering over pointer with bounds
    let left = position.x - width / 2;
    if (left < 20) left = 20;
    if (left + width > window.innerWidth - 20) left = window.innerWidth - width - 20;

    // Vertical positioning: Default above finger, fallback below if clipped
    const isAbove = position.y > (tooltipHeight + 60);
    // Add 25px offset from the exact touch point so we don't cover the word
    const preferredTop = isAbove ? position.y - tooltipHeight - 25 : position.y + 25;
    const top = Math.max(safeTop, Math.min(preferredTop, viewport.height - tooltipHeight - safeBottom));

    // Arrow positioning
    const arrowLeft = Math.max(16, Math.min(width - 16, position.x - left));

    const tooltip = (
        <div
            className={clsx("app-dialog-colors word-meaning-tooltip z-[99999] pointer-events-auto", !stacked && "fixed")}
            data-reading-meaning-scale={enlarged ? readingScale : undefined}
            data-shelf-word-meaning={inDock ? true : undefined}
            role={stacked ? 'dialog' : undefined}
            aria-label={stacked ? word : undefined}
            dir={inDock ? locale.dir : undefined}
            onPointerDown={e => e.stopPropagation()}
            style={inDock ? undefined : {
                color: 'var(--text-primary, #1e293b)',
                left: `${left}px`,
                top: `${top}px`,
                width: `${width}px`,
                opacity: tooltipHeight > 0 ? 1 : 0
            }}
        >
            {/* The main box */}
            <div
                ref={tooltipRef}
                style={{ maxHeight: inDock ? undefined : viewport.height - safeTop - safeBottom, overflowY: 'auto', overscrollBehavior: 'contain' }}
                data-shelf-word-body={inDock ? true : undefined}
                className={clsx(
                    "relative bg-[var(--bg-card)] bg-opacity-95 backdrop-blur-xl border-2 border-[var(--border-primary)] shadow-lg rounded-xl transition-all duration-300 ease-out transform",
                    isVisible ? "scale-100 opacity-100" : "scale-95 opacity-0"
                )}
            >
                {/* Word/Phrase Header */}
                <div data-shelf-word-header={inDock ? true : undefined} className="bg-amber-50 dark:bg-amber-900/20 px-4 py-2 border-b border-[var(--border-primary)] opacity-80 rounded-t-[10px]"
                    style={enlarged ? { padding: `${8 * readingScale}px ${16 * readingScale}px` } : undefined}>
                    {inDock && <button type="button" onClick={onClose} aria-label={locale.close} className="shelf-word-dismiss">
                        <X size={17} aria-hidden="true" />
                    </button>}
                    <span
                        lang="ar"
                        dir="rtl"
                        className="text-amber-800 dark:text-amber-400 font-bold text-xl leading-snug block text-center"
                        style={{ fontFamily: "'Amiri', serif", ...(enlarged ? { fontSize: 20 * readingScale, whiteSpace: 'normal', lineHeight: 1.5 } : {}) }}
                    >
                        {word}
                    </span>
                </div>

                {editing && review ? <div className="p-3 text-[var(--text-primary)]"><button type="button" dir={locale.dir} style={{color:'var(--text-primary, #1e293b)',backgroundColor:'var(--bg-card, #fff)',border:'1px solid var(--border-primary, #ddd)',borderRadius:6,padding:'6px 10px'}} className="text-xs mb-3" onClick={()=>setEditing(false)}><span aria-hidden="true">{locale.dir==='rtl'?'→':'←'}</span> {text.backToMeaning}</button><WordReviewEditor record={review} language={language}/></div> : <div className="p-3 px-4" style={enlarged ? { padding: `${12 * readingScale}px ${16 * readingScale}px` } : undefined}>
                    <p
                        dir="auto"
                        lang={webMeaning || fromQuranFoundation ? language : undefined}
                        className="text-[var(--text-primary)] text-lg md:text-xl leading-relaxed text-center font-medium m-0"
                        style={{ fontFamily: "'Amiri', serif", ...(enlarged ? { fontSize: 20 * readingScale } : {}) }}
                    >
                        {webMeaning ?? meaning}
                    </p>

                    {(webMeaning || fromQuranFoundation) && <a href="https://quran.foundation/" target="_blank" rel="noreferrer"
                        className="dialog-muted mt-1 block text-center text-xs underline" lang="en" dir="ltr">Quran Foundation</a>}

                    {/* Fallback message - يظهر فقط عند استخدام لغة بديلة */}
                    {showFallback && (
                        <p
                            className="text-[10px] leading-relaxed text-center mt-2 pt-2 border-t border-[var(--border-primary)] m-0"
                            style={{
                                fontStyle: 'italic',
                                opacity: 0.5,
                                color: 'var(--text-secondary, #888)',
                                ...(enlarged ? { fontSize: 10 * readingScale } : {})
                            }}
                        >
                            {fallbackMessage || 'The alternative language was used because word meanings are not available in this language.'}
                        </p>
                    )}

                    {/* Hint: يمكنك إخفاء النافذة من الإعدادات */}
                    {showFallback && hideTooltipHint && (
                        <p className="text-red-500 text-[10px] leading-relaxed text-center mt-1 m-0" style={enlarged ? { fontSize: 10 * readingScale } : undefined}>
                            {hideTooltipHint}
                        </p>
                    )}
                </div>

                }
                {review && !editing && <button type="button" onClick={()=>setEditing(true)} className="w-full border-t border-[var(--border-primary)] bg-amber-500/5 px-3 py-2 text-xs text-[var(--text-primary)]" dir={locale.dir}>{review.forgotten||review.pronunciation ? text.reviewRecorded : review.note ? text.noteRecorded : '✎ '+text.openReview} ‹</button>}

                {/* Tooltip Arrow */}
                {!inDock && <div
                    className={clsx(
                        "absolute w-3.5 h-3.5 bg-[var(--bg-card)] bg-opacity-95 rotate-45 pointer-events-none",
                        isAbove
                            ? "border-r-2 border-b-2 border-[var(--border-primary)] -bottom-[8px]"
                            : "border-l-2 border-t-2 border-[var(--border-primary)] -top-[8px]"
                    )}
                    style={{
                        left: `${arrowLeft}px`,
                        transform: 'translateX(-50%) rotate(45deg)'
                    }}
                />}
            </div>

            {/* Accessibility note */}
            {!stacked && <div className="sr-only">اضغط في أي مكان خارج هذا الصندوق للإغلاق</div>}
        </div>
    );
    return stacked ? tooltip : createPortal(tooltip, dock ?? document.body);
};

export default WordMeaningTooltip;
