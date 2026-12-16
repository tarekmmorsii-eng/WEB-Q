import { useEffect, useRef, useState } from 'react';
import type { Language, Translations } from '../i18n/translations';
import type { Mutashabiha } from '../types';
import { practiceQuizPresets } from '../services/mutashabihatPractice';
import practiceConfig from '../src/assets/mutashabihat-practice-seeds.json';
import quizText from '../i18n/mutashabihatPracticeText.json';
import WebLocateCompleteQuiz from './WebLocateCompleteQuiz';
import WebMutashabihatPractice from './WebMutashabihatPractice';
import type { ViewMode } from '../types';
import WebReadingPracticePanel, { type QuizChoice, type ReadingPracticeTab } from './WebReadingPracticePanel';
import { readingControlsText } from '../i18n/readingControlsText';
import { handleWebQuizKeys } from './webQuizKeyboard';
import { useWebShelfDialogPolicy } from './WebShelfDialogs';
import './webMutashabihatPractice.css';

interface Props {
    page: number;
    data: Mutashabiha[];
    t: Translations;
    language: string;
    onClose: () => void;
    currentMode: ViewMode;
    toggleState: number;
    onSelectMode: (mode: ViewMode, state?: number) => void;
    onNavigate: (page: number, surah: number, ayah: number) => void;
    initialTab?: ReadingPracticeTab;
    keepModePickerOpen?: boolean;
}

export default function WebMutashabihatQuiz(props: Props) {
    const { docked } = useWebShelfDialogPolicy();
    const { t, language, onClose } = props;
    const labels = quizText[language as Language] ?? quizText.en;
    const [choice, setChoice] = useState<QuizChoice>();
    const lastChoice = useRef<QuizChoice | undefined>(undefined);
    const [tab, setTab] = useState<ReadingPracticeTab>(props.initialTab ?? 'similarities');
    const menu = useRef<HTMLElement>(null);

    useEffect(() => {
        if (choice) return;
        const button = menu.current?.querySelector<HTMLButtonElement>('[data-web-practice-scope="' + lastChoice.current + '"]');
        button?.focus({ preventScroll: true });
    }, [choice]);

    const back = () => setChoice(undefined);
    if (choice === 'locate' || choice === 'review') {
        return <WebLocateCompleteQuiz {...props} labels={labels} initialReview={choice === 'review'} onBack={back} />;
    }
    const preset = practiceQuizPresets.find(option => option.scope === choice);
    if (preset) return <WebMutashabihatPractice {...props} preset={preset} title={labels.menu[preset.scope]}
        config={practiceConfig} labels={labels} onBack={back} />;

    return (
        <div className="app-modal dialog-harmonized fixed inset-0 z-[1250] flex"
            onClick={event => { if (event.target === event.currentTarget) onClose(); }} dir={t.dir} lang={language}>
            <section ref={menu} data-web-mutashabihat-quiz role="dialog" aria-modal={!docked} aria-labelledby="reading-practice-title"
                className="web-quiz-menu-scroll modal-size-large modal-fit-content"
                onKeyDown={event => handleWebQuizKeys(event, onClose)}>
                <WebReadingPracticePanel currentMode={props.currentMode} toggleState={props.toggleState}
                    t={t} language={language as Language} isRTL={t.dir === 'rtl'}
                    practiceLabel={readingControlsText(language as Language).practice}
                    onBack={onClose} onSelect={(mode, state) => {
                        props.onSelectMode(mode, state);
                        if (!props.keepModePickerOpen) onClose();
                    }}
                    quiz={{ tab, onSelectTab: setTab, onOpen: key => { lastChoice.current = key; setChoice(key); } }} />
            </section>
        </div>
    );
}
