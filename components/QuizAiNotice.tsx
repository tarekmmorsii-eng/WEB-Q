import { Sparkles } from 'lucide-react';
import { translations, type Language } from '../i18n/translations';

export default function QuizAiNotice({ language }: { language: string }) {
    return (
        <p data-quiz-ai-notice className="dialog-muted flex items-center gap-2 px-1 text-xs leading-relaxed">
            <Sparkles size={16} className="shrink-0" aria-hidden="true" />
            {translations[language as Language]?.webMutashabihatQuiz.aiNotice ?? translations.en.webMutashabihatQuiz.aiNotice}
        </p>
    );
}
