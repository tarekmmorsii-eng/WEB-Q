export const alternateTajweedLanguages = ['tr', 'id', 'ru'] as const;
export type AlternateTajweedLanguage = typeof alternateTajweedLanguages[number];
export type TajweedLearningLanguage = 'ar' | 'en' | AlternateTajweedLanguage;
export const tajweedLearningLanguages = ['ar', 'en', ...alternateTajweedLanguages] as const;

export type Localized = { ar: string; en: string } & Partial<Record<AlternateTajweedLanguage, string>>;

export function hasTajweedLearningLanguage(language: string): language is TajweedLearningLanguage {
    return tajweedLearningLanguages.some(code => code === language);
}

export function isAlternateTajweedLanguage(language: TajweedLearningLanguage): language is AlternateTajweedLanguage {
    return language !== 'ar' && language !== 'en';
}

export function localizedLessonText(text: Localized, language: TajweedLearningLanguage): string {
    return text[language] ?? text.en;
}

export type LessonPassage = {
    verse: `${number}:${number}`;
    page: number;
    words: readonly number[];
    focus: readonly number[];
};

export type LessonExample = {
    passage: LessonPassage;
    title: Localized;
    why: Localized;
    listen?: true;
};

export type LessonQuestion = {
    passage: LessonPassage;
    prompt: Localized;
    options: readonly [Localized, Localized, Localized];
    correct: 0 | 1 | 2;
    why: Localized;
};

export type TajweedRuleLesson = {
    title: Localized;
    first: Localized;
    next: Localized;
    symbols?: string;
    rule: Localized;
    terms: Localized;
    how: Localized;
    join: Localized;
    stop: Localized;
    examples: readonly LessonExample[];
    questions: readonly LessonQuestion[];
};
