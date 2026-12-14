import AyahPronunciation from './AyahTransliteration';
import React, { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, BookOpenText, Check, ChevronDown } from 'lucide-react';
import { SURAHS } from '../constants/surahData';
import { ayahToolsText, notesLocale } from '../i18n/ayahToolsText';
import { formatRecitationMessage, personalRecitationText } from '../i18n/personalRecitationText';
import { translations } from '../i18n/translations';
import irabText from '../i18n/webIrabText.json';
import { formatNumber } from '../utils/quranUtils';
import { irabBookUrl, loadIrabBook, loadMushafIrab, type IrabBookContent, type IrabBookSource, type IrabPassage } from '../services/ayahIrabCorpus';
import { getAyahIrabTrial } from '../services/ayahIrabTrial';
import { getAyahIrabTrialBooks } from '../services/ayahIrabTrialBooks';
import { ayahIrabTrialWordSources, getAyahIrabTrialWords, type AyahIrabWord } from '../services/ayahIrabTrialWords';
import AyahDialogButton from './AyahDialogButton';
import ModalTitleIcon from './ModalTitleIcon';

type Props = {
    surahNumber: number;
    ayahNumber: number;
    language: string;
    onBack: () => void;
    onClose: () => void;
};

const tabs = ['ayah', 'words', 'books'] as const;
type IrabTab = typeof tabs[number];
type IrabText = typeof irabText.en.dialog;

const verseClass = 'notranslate rounded-xl border border-[var(--dialog-line)] px-3 py-2 text-center text-3xl leading-loose';
const verseStyle = { fontFamily: 'Amiri, serif' };
const swipeStyle = { touchAction: 'pan-y pinch-zoom' };
type IrabSnapshot = Awaited<ReturnType<typeof loadMushafIrab>>;

function BookPassages({ passages, shared, text: t, language }: {
    passages: readonly IrabPassage[];
    shared?: boolean;
    text: IrabText;
    language: string;
}) {
    return <>
        {shared && <p className="dialog-muted text-sm leading-relaxed">{t.sharedPassage}</p>}
        {passages.map(({ part, page, text, context }, index) => (
            <article key={`${part}-${page}-${index}`} data-irab-passage
                className="space-y-2 rounded-lg border border-[var(--dialog-line)] px-3 py-3">
                {(part || page > 0) && <h3 className="text-sm font-bold">
                    {part && formatRecitationMessage(t.volume, { number: /^\d+$/.test(part) ? formatNumber(Number(part), language) : part })}
                    {part && page > 0 && ' · '}
                    {page > 0 && formatRecitationMessage(t.page, { number: formatNumber(page, language) })}
                </h3>}
                {context && <p lang="ar" dir="rtl" translate="no" className="dialog-muted text-xs">{context}</p>}
                <p lang="ar" dir="rtl" translate="no" className="whitespace-pre-line text-sm leading-loose">{text}</p>
            </article>
        ))}
    </>;
}

function SourceLink({ href, children }: { href: string; children: React.ReactNode }) {
    return <a data-irab-source className="dialog-accent inline-flex min-h-11 items-center font-bold underline" href={href}
        target="_blank" rel="noopener noreferrer">{children}</a>;
}

function WordVerse({ text, words, selectedPosition, scrollable, label, onSelect }: {
    text: string;
    words: readonly AyahIrabWord[];
    selectedPosition: number;
    scrollable: boolean;
    label: string;
    onSelect: (position: number) => void;
}) {
    const contents: React.ReactNode[] = [];
    let offset = 0;
    for (const word of words) {
        const start = text.indexOf(word.text, offset);
        const separator = text.slice(offset, start);
        if (start < 0 || /\p{L}/u.test(separator)) {
            return <p data-irab-quran data-irab-quran-surface lang="ar" dir="rtl" translate="no" className={verseClass} style={verseStyle}>{text}</p>;
        }
        contents.push(separator, (
            <button key={word.position} type="button" aria-pressed={word.position === selectedPosition}
                data-irab-word={word.position} data-irab-quran lang="ar"
                className="dialog-selection inline min-h-11 min-w-10 rounded-md underline decoration-dotted underline-offset-4"
                onClick={() => onSelect(word.position)}>{word.text}</button>
        ));
        offset = start + word.text.length;
    }
    contents.push(text.slice(offset));
    return (
        <div data-irab-word-verse data-irab-quran data-irab-quran-surface aria-label={label} dir="rtl" translate="no"
            className={`${verseClass}${scrollable ? ' max-h-48 overflow-y-auto overscroll-contain' : ''}`}
            style={{ ...verseStyle, ...swipeStyle }}>{contents}</div>
    );
}

export default function AyahIrabModal({ surahNumber, ayahNumber, language, onBack, onClose }: Props) {
    const dialog = useRef<HTMLElement>(null);
    const scrollPanel = useRef<HTMLDivElement>(null);
    const bookTrigger = useRef<HTMLButtonElement>(null);
    const swipeStart = useRef<{ id: number; x: number; y: number } | null>(null);
    const suppressSwipeClick = useRef(false);
    const id = useId();
    const sample = getAyahIrabTrial(surahNumber, ayahNumber);
    const referenceSamples = sample ? getAyahIrabTrialBooks(surahNumber, ayahNumber) : [];
    const [snapshot, setSnapshot] = useState<IrabSnapshot | null>(null);
    const [verseError, setVerseError] = useState(false);
    const [verseAttempt, setVerseAttempt] = useState(0);
    const [bookResult, setBookResult] = useState<{ id: number; content: IrabBookContent | null } | null>(null);
    const [bookAttempt, setBookAttempt] = useState(0);
    const [tab, setTab] = useState<IrabTab>('ayah');
    const [bookId, setBookId] = useState<number | null>(null);
    const [booksOpen, setBooksOpen] = useState(false);
    const [selectedPosition, setSelectedPosition] = useState(1);
    const [showFullVerse, setShowFullVerse] = useState(false);
    const verseText = sample?.ayahText ?? snapshot?.text;
    const books = snapshot?.books ?? referenceSamples;
    const defaultBook = snapshot?.defaultBook ?? referenceSamples[0];
    const words = sample ? getAyahIrabTrialWords(surahNumber, ayahNumber) : snapshot?.words ?? [];
    const longVerse = words.length > 48;
    const sourceSpelling = !sample && snapshot?.sourceSpelling;
    const book = books.find(item => item.id === bookId) ?? defaultBook;
    const readingBook = tab === 'books' ? book : tab === 'ayah' && !sample ? defaultBook : undefined;
    const readingBookId = readingBook?.id;
    const referenceSample = referenceSamples.find(item => item.id === readingBookId);
    const fetchedContent = bookResult?.id === readingBookId ? bookResult?.content : undefined;
    const bookFailed = bookResult?.id === readingBookId && bookResult?.content === null;
    const selectedWord = words.find(word => word.position === selectedPosition) ?? words[0];
    const locale = notesLocale(language);
    const labels = translations[locale];
    const t = irabText[notesLocale(language)].dialog;
    const direction = labels.dir;
    const title = irabText[notesLocale(language)].title;
    const surahName = labels.surahNames[surahNumber - 1] || sample?.surahName || SURAHS[surahNumber - 1]?.name;
    const verseLabel = formatRecitationMessage(personalRecitationText(locale).fileNames.ayah, { ayah: formatNumber(ayahNumber, locale) });
    const tabLabels = { ayah: title, words: t.words, books: t.books };
    const BackIcon = direction === 'rtl' ? ArrowRight : ArrowLeft;

    useEffect(() => {
        dialog.current?.focus({ preventScroll: true });
    }, []);

    useEffect(() => {
        let current = true;
        setVerseError(false);
        loadMushafIrab(surahNumber, ayahNumber).then(data => {
            if (current) setSnapshot(data);
        }).catch(() => {
            if (current) setVerseError(true);
        });
        return () => { current = false; };
    }, [surahNumber, ayahNumber, verseAttempt]);

    useEffect(() => {
        if (!readingBookId || referenceSample) return;
        let current = true;
        loadIrabBook(surahNumber, ayahNumber, readingBookId).then(content => {
            if (current) setBookResult({ id: readingBookId, content });
        }).catch(() => {
            if (current) setBookResult({ id: readingBookId, content: null });
        });
        return () => { current = false; };
    }, [surahNumber, ayahNumber, readingBookId, referenceSample, bookAttempt]);

    useLayoutEffect(() => {
        scrollPanel.current?.scrollTo(0, 0);
    }, [tab, bookId]);

    function startSwipe(event: React.PointerEvent<HTMLElement>) {
        suppressSwipeClick.current = false;
        swipeStart.current = null;
        if (!verseText || !event.isPrimary || event.pointerType === 'mouse' ||
            (event.target instanceof Element && event.target.closest('select, input, textarea'))) return;
        swipeStart.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
    }

    function endSwipe(event: React.PointerEvent<HTMLElement>) {
        const start = swipeStart.current;
        swipeStart.current = null;
        if (!start || start.id !== event.pointerId) return;
        const dx = event.clientX - start.x;
        const dy = event.clientY - start.y;
        if (Math.abs(dx) < 48 || Math.abs(dx) < Math.abs(dy) * 1.4) return;
        suppressSwipeClick.current = true;
        const next = tabs[tabs.indexOf(tab) + ((dx > 0) === (direction === 'rtl') ? 1 : -1)];
        if (next) selectTab(next);
    }

    function selectTab(next: IrabTab) {
        setBooksOpen(false);
        setTab(next);
    }

    function selectBook(item: IrabBookSource) {
        setBookId(item.id);
        setBooksOpen(false);
        bookTrigger.current?.focus({ preventScroll: true });
    }

    function bookLoading() {
        return bookFailed
            ? <div role="alert" className="space-y-2 text-sm">
                <p>{t.bookLoadFailed}</p>
                <button type="button" className="dialog-action min-h-11 rounded-lg px-3"
                    onClick={() => { setBookResult(null); setBookAttempt(attempt => attempt + 1); }}>{labels.retry}</button>
            </div>
            : <p role="status" className="dialog-muted text-sm">{t.bookLoading}</p>;
    }

    function handleTabKeyDown(event: React.KeyboardEvent<HTMLButtonElement>, index: number) {
        let next: number;
        switch (event.key) {
            case 'ArrowLeft': next = index + (direction === 'rtl' ? 1 : -1); break;
            case 'ArrowRight': next = index + (direction === 'rtl' ? -1 : 1); break;
            case 'Home': next = 0; break;
            case 'End': next = tabs.length - 1; break;
            default: return;
        }
        event.preventDefault();
        const nextTab = tabs[(next + tabs.length) % tabs.length];
        selectTab(nextTab);
        document.getElementById(`${id}-${nextTab}`)?.focus();
    }

    function handleKeyDown(event: React.KeyboardEvent<HTMLElement>) {
        if (event.key === 'Escape') {
            event.preventDefault();
            event.stopPropagation();
            if (booksOpen) {
                setBooksOpen(false);
                bookTrigger.current?.focus({ preventScroll: true });
                return;
            }
            onBack();
        }

        if (event.key !== 'Tab' || !dialog.current) return;
        const controls = Array.from(dialog.current.querySelectorAll<HTMLElement>('button, select, a[href]'))
            .filter(control => control.tabIndex >= 0 && !control.matches(':disabled') && control.getClientRects().length > 0);
        const first = controls[0];
        const last = controls[controls.length - 1];
        const active = document.activeElement;
        if (event.shiftKey && (active === first || active === dialog.current)) {
            event.preventDefault();
            last?.focus();
        } else if (!event.shiftKey && active === last) {
            event.preventDefault();
            first?.focus();
        }
    }

    return (
        <div
            className="app-modal dialog-harmonized fixed inset-0 z-50 flex"
            onClick={event => { if (event.target === event.currentTarget) onClose(); }}
        >
            <section
                ref={dialog}
                data-ayah-irab
                role="dialog"
                aria-modal="true"
                aria-labelledby="ayah-irab-title"
                tabIndex={-1}
                lang={locale}
                dir={direction}
                className="flex max-h-full w-full max-w-xl flex-col rounded-2xl bg-[var(--bg-card)] text-[var(--text-primary)] shadow-xl outline-none"
                style={swipeStyle}
                onKeyDown={handleKeyDown}
                onPointerDown={startSwipe}
                onPointerUp={endSwipe}
                onPointerCancel={() => { swipeStart.current = null; }}
                onClickCapture={event => {
                    if (!suppressSwipeClick.current || event.detail === 0) return;
                    suppressSwipeClick.current = false;
                    event.preventDefault();
                    event.stopPropagation();
                }}
            >
                <header className="grid shrink-0 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 border-b border-[var(--border-primary)] p-3">
                    <button type="button" className="modal-standard-close" data-ayah-dialog-button="back" aria-label={ayahToolsText(language).back} onClick={onBack}>
                        <BackIcon size={20} aria-hidden="true" />
                    </button>
                    <div className="min-w-0 text-center">
                        <h2 id="ayah-irab-title" className="dialog-heading modal-branded-title flex-wrap justify-center text-base font-bold">
                            <ModalTitleIcon icon={BookOpenText} />{title}
                        </h2>
                        <p className="dialog-muted text-sm"><bdi>{surahName}</bdi> · {verseLabel}</p>
                    </div>
                    <AyahDialogButton language={language} onClick={onClose} />
                </header>
                {verseText ? <>
                    <div role="tablist" aria-label={t.sections}
                        className="grid shrink-0 grid-cols-3 gap-1 border-b border-[var(--dialog-line)] px-2 py-2">
                        {tabs.map((tabId, index) => (
                            <button key={tabId} id={`${id}-${tabId}`} type="button" role="tab" aria-selected={tab === tabId}
                                aria-controls={`${id}-panel`} tabIndex={tab === tabId ? 0 : -1} data-irab-tab={tabId}
                                className="dialog-selection min-h-11 min-w-0 rounded-lg border-2 border-transparent px-1 py-1 text-center text-xs font-bold leading-snug focus-visible:outline focus-visible:outline-2 sm:text-sm"
                                onKeyDown={event => handleTabKeyDown(event, index)} onClick={() => selectTab(tabId)}>{tabLabels[tabId]}</button>
                        ))}
                    </div>
                    <div ref={scrollPanel} id={`${id}-panel`} role="tabpanel" aria-labelledby={`${id}-${tab}`}
                        className="min-h-0 space-y-4 overflow-y-auto overscroll-contain break-words p-4" style={swipeStyle}>
                        {tab === 'ayah' && <>
                            <div data-irab-quran-surface className={verseClass}>
                                {longVerse && <button type="button" data-irab-expand-verse
                                    aria-expanded={showFullVerse} aria-controls={`${id}-verse`}
                                    className="dialog-action mb-2 min-h-11 rounded-lg px-3 text-sm font-bold"
                                    onClick={() => setShowFullVerse(expanded => !expanded)}>
                                    {showFullVerse ? t.hideVerse : t.showVerse}
                                </button>}
                                <p id={`${id}-verse`} data-irab-verse data-irab-quran lang="ar" dir="rtl" translate="no" style={verseStyle}
                                    className={longVerse && !showFullVerse ? 'line-clamp-2' : undefined}>{verseText}</p>
                            </div>
                            <AyahPronunciation language={language} surah={surahNumber} ayah={ayahNumber} />
                            {sample ? <>
                                <div className="border-b border-[var(--dialog-line)] pb-2" data-irab-default-book={defaultBook?.id}>
                                    <p lang="ar" dir="rtl" translate="no" className="text-sm font-bold">{sample.bookTitle} · {sample.author}</p>
                                    <p className="dialog-muted mt-1 text-xs"><bdi lang="ar" dir="rtl" translate="no">{sample.bookReference}</bdi> · {t.summarized}</p>
                                </div>
                                <ol aria-label={t.phrases} className="space-y-3">
                                    {sample.notes.map(({ phrase, explanation }) => <li key={phrase} data-irab-note lang="ar" dir="rtl" translate="no"
                                        className="rounded-lg border border-[var(--dialog-line)] px-3 py-2">
                                        <h3 data-irab-phrase data-irab-quran data-irab-quran-surface translate="no"
                                            className="inline-block max-w-full rounded-md px-2 py-0.5 font-bold leading-relaxed">{phrase}</h3>
                                        <p className="mt-1 text-sm leading-loose">{explanation}</p>
                                    </li>)}
                                </ol>
                            </> : defaultBook && <>
                                <div className="border-b border-[var(--dialog-line)] pb-2" data-irab-default-book={defaultBook.id}>
                                    <p lang="ar" dir="rtl" translate="no" className="text-sm font-bold">{defaultBook.title} · {defaultBook.author}</p>
                                    <p className="dialog-muted mt-1 text-xs">{t.fromReference}</p>
                                </div>
                                {fetchedContent
                                    ? <BookPassages text={t} language={locale} passages={fetchedContent.grammar.length ? fetchedContent.grammar : fetchedContent.pages} shared={!fetchedContent.scoped} />
                                    : bookLoading()}
                            </>}
                            {defaultBook && <button type="button" className="dialog-action min-h-11 rounded-lg px-3 font-bold"
                                onClick={() => {
                                    setBookId(defaultBook.id);
                                    selectTab('books');
                                    document.getElementById(`${id}-books`)?.focus();
                                }}>{t.readBook}</button>}
                        </>}
                        {tab === 'words' && selectedWord && <>
                            {longVerse && <p className="dialog-muted text-sm">{t.scrollToWord}</p>}
                            {sourceSpelling && <p className="dialog-muted text-xs">{t.sourceSpelling}</p>}
                            <WordVerse text={sourceSpelling ? words.map(word => word.text).join(' ') : verseText} words={words} selectedPosition={selectedWord.position}
                                scrollable={longVerse} label={t.pickWord} onSelect={setSelectedPosition} />
                            <AyahPronunciation language={language} surah={surahNumber} ayah={ayahNumber} />
                            <section aria-live="polite" data-irab-word-details={selectedWord.position}
                                className="space-y-2 rounded-xl border border-[var(--dialog-line)] px-3 py-3">
                                <div className="flex flex-wrap items-baseline gap-2">
                                    <h3 data-irab-quran data-irab-quran-surface lang="ar" dir="rtl" translate="no"
                                        className="rounded-md px-2 py-0.5 text-xl font-bold">{selectedWord.text}</h3>
                                    <span className="dialog-muted text-xs">{formatRecitationMessage(t.wordNumber, { number: formatNumber(selectedWord.position, locale) })}</span>
                                </div>
                                <ul lang="ar" dir="rtl" translate="no" className="list-disc space-y-1 ps-5 text-sm leading-relaxed">
                                    {selectedWord.details.map(detail => <li key={detail}>{detail}</li>)}
                                </ul>
                                {selectedWord.relations.length > 0 && <div className="space-y-1">
                                    <h4 className="text-sm font-bold">{t.grammaticalLinks}</h4>
                                    {selectedWord.relations.map(relation => <button key={`${relation.position}-${relation.label}`} type="button"
                                        data-irab-related={relation.position} lang="ar" dir="rtl" translate="no"
                                        className="dialog-action me-1 min-h-11 rounded-md px-2 text-start text-sm"
                                        onClick={() => {
                                            setSelectedPosition(relation.position);
                                            scrollPanel.current?.querySelector<HTMLButtonElement>(`[data-irab-word="${relation.position}"]`)?.focus({ preventScroll: !longVerse });
                                        }}>
                                        {relation.label} · <span data-irab-quran translate="no">{words.find(word => word.position === relation.position)?.text}</span>
                                    </button>)}
                                </div>}
                            </section>
                            <footer className="border-t border-[var(--dialog-line)] pt-2 text-sm">
                                <p className="dialog-muted">{t.wordSources}</p>
                                <ul>
                                    {ayahIrabTrialWordSources.map(source => <li key={source.url} className="flex flex-wrap items-center gap-x-2">
                                        <SourceLink href={source.url}>{source.name}</SourceLink>
                                        <a href={source.licenseUrl} target="_blank" rel="noopener noreferrer"
                                            className="dialog-accent inline-flex min-h-11 items-center underline">{source.license}</a>
                                    </li>)}
                                </ul>
                            </footer>
                        </>}
                        {tab === 'books' && book && <>
                            <div className="space-y-1" onBlur={event => {
                                if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) setBooksOpen(false);
                            }}>
                                <button ref={bookTrigger} type="button" data-irab-book={book.id} aria-expanded={booksOpen}
                                    aria-controls={`${id}-books-menu`}
                                    className="dialog-field flex min-h-12 w-full items-center justify-between gap-2 rounded-lg border px-3 py-2 text-start text-sm font-bold"
                                    onClick={() => setBooksOpen(open => !open)}>
                                    <span lang="ar" dir="rtl" translate="no" className="min-w-0">{book.title} · {book.author}</span>
                                    <ChevronDown size={17} aria-hidden="true" className={`shrink-0 ${booksOpen ? 'rotate-180' : ''}`} />
                                </button>
                                {booksOpen && <div id={`${id}-books-menu`} data-irab-books-menu role="group" aria-label={t.availableBooks}
                                    className="dialog-surface-subtle grid gap-1 rounded-lg border border-[var(--dialog-line)] p-1">
                                    {books.map(item => <button key={item.id} type="button" data-irab-book-option={item.id}
                                        aria-pressed={item.id === book.id}
                                        className="dialog-selection flex min-h-11 items-center justify-between gap-2 rounded-md border border-transparent px-2 py-2 text-start text-sm"
                                        onClick={() => selectBook(item)}>
                                        <span lang="ar" dir="rtl" translate="no">{item.title} · {item.author}</span>
                                        {item.id === book.id && <Check size={16} aria-hidden="true" className="dialog-accent shrink-0" />}
                                    </button>)}
                                </div>}
                            </div>
                            {referenceSample
                                ? <BookPassages text={t} language={locale} passages={referenceSample.passages} />
                                : fetchedContent
                                    ? <BookPassages text={t} language={locale} passages={fetchedContent.pages} shared={!fetchedContent.scoped} />
                                    : bookLoading()}
                            <SourceLink href={fetchedContent?.sourceUrl ?? irabBookUrl(surahNumber, book.id)}>
                                {fetchedContent?.sourceUrl ? t.referencePage : t.referenceBook}
                            </SourceLink>
                            {snapshot && <p className="dialog-muted text-xs">{formatRecitationMessage(t.sourceVersion, { version: snapshot.version })}</p>}
                        </>}
                    </div>
                </> : verseError
                    ? <div role="alert" className="space-y-2 p-4 text-sm">
                        <p>{t.loadFailed}</p>
                        <button type="button" className="dialog-action min-h-11 rounded-lg px-3"
                            onClick={() => setVerseAttempt(attempt => attempt + 1)}>{labels.retry}</button>
                    </div>
                    : <p role="status" className="p-4 text-sm leading-loose">{t.loading}</p>}
            </section>
        </div>
    );
}
