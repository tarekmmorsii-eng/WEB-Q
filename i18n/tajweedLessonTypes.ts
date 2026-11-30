export type Localized = { ar: string; en: string };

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
