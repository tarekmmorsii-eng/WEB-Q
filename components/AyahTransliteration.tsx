import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import bengaliPronunciationDimensions from '../src/assets/bengali-pronunciation-dimensions.json';
import { formatNumber } from '../utils/quranUtils';
import { translations, type Language } from '../i18n/translations';
import {
    getBengaliPronunciationImage,
    getPronunciationVerse,
    hasPronunciationText,
} from '../services/ayahPronunciationDownloads';
import './ayahPronunciation.css';

type AyahPronunciationProps = { language: string; surah: number; ayah: number };

const BundledTurkishPronunciation = import.meta.env.VITE_LANGUAGE_DOWNLOAD_AUDIT === 'true'
    ? null
    : lazy(() => import('./AyahTurkishTransliteration'));

function bengaliDimensions(surah: number, ayah: number) {
    return bengaliPronunciationDimensions[surah - 1]?.[ayah - 1];
}

export function hasAyahPronunciation(language: string, surah: number, ayah: number) {
    if (!Number.isInteger(surah) || surah < 1 || !Number.isInteger(ayah) || ayah < 1) return false;
    return language === 'bn' ? Boolean(bengaliDimensions(surah, ayah)) : hasPronunciationText(language);
}

type RemoteState = { image: string } | { text?: string } | { failed: true };

function DownloadedPronunciation({ language, surah, ayah }: AyahPronunciationProps) {
    const anchor = useRef<HTMLDivElement>(null);
    const [state, setState] = useState<RemoteState>();
    const [retry, setRetry] = useState(0);

    useEffect(() => {
        const node = anchor.current;
        if (!node) return;
        let active = true;
        let imageUrl: string | undefined;
        const load = async () => {
            try {
                if (language === 'bn') {
                    const blob = await getBengaliPronunciationImage(surah, ayah);
                    if (active) {
                        imageUrl = URL.createObjectURL(blob);
                        setState({ image: imageUrl });
                    }
                } else {
                    const text = await getPronunciationVerse(language, surah, ayah);
                    if (active) setState({ text });
                }
            } catch {
                if (active) setState({ failed: true });
            }
        };

        const observer = new IntersectionObserver(entries => {
            if (entries.some(entry => entry.isIntersecting)) {
                observer.disconnect();
                void load();
            }
        }, { rootMargin: '100px 0px' });
        observer.observe(node);
        return () => {
            active = false;
            observer.disconnect();
            if (imageUrl) URL.revokeObjectURL(imageUrl);
        };
    }, [language, surah, ayah, retry]);

    const t = translations[language as Language] ?? translations.en;
    const dimensions = language === 'bn' ? bengaliDimensions(surah, ayah) : null;
    const key = surah + ':' + ayah;
    return (
        <div ref={anchor} className="min-h-px" dir="ltr" aria-busy={!state || undefined}>
            {state && 'image' in state && dimensions && (
                <div className="px-3">
                    <img data-ayah-transliteration={key} lang="bn" src={state.image}
                        width={dimensions[0]} height={dimensions[1]}
                        alt={'সূরা ' + formatNumber(surah, language) + ', আয়াত ' + formatNumber(ayah, language) + ' এর বাংলা উচ্চারণ'}
                        className="h-auto max-w-full" decoding="async" />
                </div>
            )}
            {state && 'text' in state && state.text && (
                <p data-ayah-transliteration={key} lang={language} dir="ltr"
                    className="px-3 text-start leading-relaxed break-words">{state.text}</p>
            )}
            {state && 'failed' in state && (
                <button type="button" data-pronunciation-retry={key} className="dialog-action mx-3 my-1 px-2 text-xs"
                    onClick={event => { event.stopPropagation(); setState(undefined); setRetry(value => value + 1); }}>
                    {t.privacyContribution.retry}
                </button>
            )}
        </div>
    );
}

export default function AyahPronunciation(props: AyahPronunciationProps) {
    const { language, surah, ayah } = props;
    if (!hasAyahPronunciation(language, surah, ayah)) return null;
    if (language === 'tr' && BundledTurkishPronunciation) {
        return (
            <Suspense fallback={null}>
                <BundledTurkishPronunciation surah={surah} ayah={ayah} />
            </Suspense>
        );
    }
    return <DownloadedPronunciation key={language + ':' + surah + ':' + ayah} {...props} />;
}
