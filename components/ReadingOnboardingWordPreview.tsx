import { useLayoutEffect, useState } from 'react';
import { translations, type Language } from '../i18n/translations';
import { wordReviewKey, type WordReview } from '../services/wordReview';
import WordMeaningTooltip from './WordMeaningTooltip';

interface Props {
    language: string;
    mode: 'meaning' | 'notes';
}

interface Position {
    x: number;
    y: number;
}

const sample: WordReview = {
    key: wordReviewKey(1, 2, 1),
    surah: 1,
    ayah: 2,
    position: 1,
    page: 1,
    word: 'الْحَمْدُ',
    forgotten: false,
    pronunciation: false,
    note: '',
};

const ignoreOutsideDismiss = () => {};

export default function ReadingOnboardingWordPreview({ language, mode }: Props) {
    const [position, setPosition] = useState<Position | null>(null);

    useLayoutEffect(() => {
        let anchor: HTMLElement | null = null;
        let frame = 0;
        const resize = new ResizeObserver(schedule);
        const mutations = new MutationObserver(schedule);

        function measure() {
            frame = 0;
            const nextAnchor = document.querySelector<HTMLElement>('[data-reading-onboarding-sample] #tour-word-long-press');
            if (anchor !== nextAnchor) {
                if (anchor) resize.unobserve(anchor);
                anchor = nextAnchor;
                if (anchor) resize.observe(anchor);
            }

            const bounds = anchor?.getBoundingClientRect();
            if (!bounds?.width || !bounds.height) {
                setPosition(null);
                return;
            }
            const x = bounds.left + bounds.width / 2;
            const y = bounds.top + bounds.height / 2;
            setPosition(current => current?.x === x && current?.y === y ? current : { x, y });
        }

        function schedule() {
            if (!frame) frame = requestAnimationFrame(measure);
        }

        mutations.observe(document.body, { childList: true, subtree: true });
        window.addEventListener('resize', schedule);
        window.addEventListener('scroll', schedule, true);
        measure();

        return () => {
            if (frame) cancelAnimationFrame(frame);
            resize.disconnect();
            mutations.disconnect();
            window.removeEventListener('resize', schedule);
            window.removeEventListener('scroll', schedule, true);
        };
    }, []);

    if (!position) return null;
    const t = translations[language as Language] ?? translations.en;

    return <WordMeaningTooltip
        language={language}
        word={sample.word}
        meaning={t.readingTutorial.labels.sampleMeaning}
        review={sample}
        position={position}
        onClose={ignoreOutsideDismiss}
        onboardingPreview={mode}
    />;
}
