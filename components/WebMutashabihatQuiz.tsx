import { useEffect, useRef, useState } from 'react';
import { BookOpen, ChevronLeft, ChevronRight, FileText, Layers, LocateFixed, RotateCcw, X } from 'lucide-react';
import type { Language, Translations } from '../i18n/translations';
import type { Mutashabiha } from '../types';
import { practiceQuizPresets, type QuizScope } from '../services/mutashabihatPractice';
import practiceConfig from '../src/assets/mutashabihat-practice-seeds.json';
import quizText from '../i18n/mutashabihatPracticeText.json';
import WebLocateCompleteQuiz from './WebLocateCompleteQuiz';
import WebMutashabihatPractice from './WebMutashabihatPractice';
import { handleWebQuizKeys } from './webQuizKeyboard';
import './webMutashabihatPractice.css';

interface Props {
    page: number;
    data: Mutashabiha[];
    t: Translations;
    language: string;
    onClose: () => void;
    onNavigate: (page: number, surah: number, ayah: number) => void;
}

type QuizChoice = 'locate' | 'review' | QuizScope;

export default function WebMutashabihatQuiz(props: Props) {
    const { t, language, onClose } = props;
    const labels = quizText[language as Language] ?? quizText.en;
    const [choice, setChoice] = useState<QuizChoice>();
    const lastChoice = useRef<QuizChoice | undefined>(undefined);
    const heading = useRef<HTMLHeadingElement>(null);
    const menu = useRef<HTMLElement>(null);
    const Chevron = t.dir === 'rtl' ? ChevronLeft : ChevronRight;

    useEffect(() => {
        if (choice) return;
        const button = menu.current?.querySelector<HTMLButtonElement>('[data-web-practice-scope="' + lastChoice.current + '"]');
        (button ?? heading.current)?.focus({ preventScroll: true });
    }, [choice]);

    const back = () => setChoice(undefined);
    if (choice === 'locate' || choice === 'review') {
        return <WebLocateCompleteQuiz {...props} labels={labels} initialReview={choice === 'review'} onBack={back} />;
    }
    const preset = practiceQuizPresets.find(option => option.scope === choice);
    if (preset) return <WebMutashabihatPractice {...props} preset={preset} title={labels.menu[preset.scope]}
        config={practiceConfig} labels={labels} onBack={back} />;

    const choices = [
        { key: 'locate', icon: LocateFixed },
        { key: 'review', icon: RotateCcw },
        ...practiceQuizPresets.map(({ scope }) => ({
            key: scope,
            icon: scope === 'page' ? FileText : scope === 'surah' ? BookOpen : Layers,
        })),
    ] as const;

    return (
        <div className="app-modal dialog-harmonized fixed inset-0 z-[1250] flex" dir={t.dir} lang={language}>
            <section ref={menu} data-web-mutashabihat-quiz role="dialog" aria-modal="true" aria-labelledby="web-quiz-title"
                onKeyDown={event => handleWebQuizKeys(event, onClose)} className="web-quiz-panel flex max-w-[40rem] flex-col">
                <header className="modal-standard-header shrink-0">
                    <BookOpen size={24} aria-hidden="true" className="shrink-0 text-[var(--accent-color)]" />
                    <h2 ref={heading} tabIndex={-1} id="web-quiz-title" className="min-w-0 flex-1 text-xl font-bold">
                        {t.webMutashabihatQuiz.entry}
                    </h2>
                    <button type="button" className="modal-standard-close" aria-label={t.close} onClick={onClose}>
                        <X size={24} aria-hidden="true" />
                    </button>
                </header>
                <div className="min-h-0 space-y-2 overflow-y-auto overscroll-contain p-4">
                    {choices.map(({ key, icon: Icon }) => (
                        <button type="button" key={key} data-web-practice-scope={key}
                            className="dialog-action web-quiz-menu-row flex min-h-12 w-full items-center gap-3 rounded-xl text-start"
                            onClick={() => { lastChoice.current = key; setChoice(key); }}>
                            <Icon size={20} className="shrink-0 text-[var(--accent-color)]" aria-hidden="true" />
                            <span className="min-w-0 flex-1">{labels.menu[key]}</span>
                            <Chevron size={18} className="shrink-0 text-[var(--text-secondary)]" aria-hidden="true" />
                        </button>
                    ))}
                </div>
            </section>
        </div>
    );
}
