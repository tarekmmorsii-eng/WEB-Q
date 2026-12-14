import type { PageWitness, PageWitnessRule } from '../components/tajweedPageWitnesses';
import { isAlternateTajweedLanguage, localizedLessonText, type AlternateTajweedLanguage, type Localized,
    type TajweedLearningLanguage, type TajweedRuleLesson } from './tajweedLessonTypes';
import { pagePractice as indonesianPractice } from './tajweedLocales/id';
import indonesianLessons from './tajweedLocales/id-lessons.json';
import indonesianWitnesses from './tajweedLocales/id-witnesses.json';
import russianLessons from './tajweedLocales/ru-lessons.json';
import russianWitnesses from './tajweedLocales/ru-witnesses.json';
import { pagePractice as russianPractice } from './tajweedLocales/ru';
import turkishLessons from './tajweedLocales/tr-lessons.json';
import turkishWitnesses from './tajweedLocales/tr-witnesses.json';
import { pagePractice as turkishPractice } from './tajweedLocales/tr';

type LessonCopy = {
    title: string;
    first: string;
    next: string;
    rule: string;
    terms: string;
    how: string;
    join: string;
    stop: string;
    examples: readonly { title: string; why: string }[];
    questions: readonly { prompt: string; options: readonly string[]; why: string }[];
};

const lessonCopies = {
    id: indonesianLessons, ru: russianLessons, tr: turkishLessons,
} satisfies Record<string, Record<PageWitnessRule, LessonCopy>>;

const witnessCopies: Record<'id' | 'ru' | 'tr', Record<PageWitnessRule, Record<string, string>>> = {
    id: indonesianWitnesses, ru: russianWitnesses, tr: turkishWitnesses,
};

const pagePractice = { id: indonesianPractice, ru: russianPractice, tr: turkishPractice };

export function tajweedPagePracticeText(language: AlternateTajweedLanguage) {
    const localized = pagePractice[language];
    const copy = (ar: string, en: string, name: string): Localized => ({ ar, en, [language]: name });
    return {
        identify: copy('أيّ حكم أو علامة قراءة يظهر في الموضع المحدّد؟',
            'Which rule or reading feature is highlighted in this example?', localized.identify),
        timing: copy('متى يطبق الحكم على هذا الموضع؟',
            'When does this rule apply in this example?', localized.timing),
        timingOptions: [
            copy('في الوصل فقط', 'Only when joining', localized.timingOptions[0]),
            copy('عند الوقف فقط', 'Only when stopping', localized.timingOptions[1]),
            copy('في الوصل والوقف', 'When joining and stopping', localized.timingOptions[2]),
        ] as const,
    };
}

export function addTajweedLessonTranslations(rule: PageWitnessRule, base: TajweedRuleLesson): TajweedRuleLesson {
    const translate = (original: Localized, field: (copy: LessonCopy) => string): Localized => ({
        ...original, id: field(lessonCopies.id[rule]), ru: field(lessonCopies.ru[rule]), tr: field(lessonCopies.tr[rule]),
    });
    return {
        ...base,
        title: translate(base.title, copy => copy.title),
        first: translate(base.first, copy => copy.first),
        next: translate(base.next, copy => copy.next),
        rule: translate(base.rule, copy => copy.rule),
        terms: translate(base.terms, copy => copy.terms),
        how: translate(base.how, copy => copy.how),
        join: translate(base.join, copy => copy.join),
        stop: translate(base.stop, copy => copy.stop),
        examples: base.examples.map((example, index) => ({
            ...example,
            title: translate(example.title, copy => copy.examples[index].title),
            why: translate(example.why, copy => copy.examples[index].why),
        })),
        questions: base.questions.map((question, index) => ({
            ...question,
            prompt: translate(question.prompt, copy => copy.questions[index].prompt),
            options: [
                translate(question.options[0], copy => copy.questions[index].options[0]),
                translate(question.options[1], copy => copy.questions[index].options[1]),
                translate(question.options[2], copy => copy.questions[index].options[2]),
            ],
            why: translate(question.why, copy => copy.questions[index].why),
        })),
    };
}

export function localizedTajweedWitnessReason(
    rule: PageWitnessRule, witness: PageWitness, language: TajweedLearningLanguage,
): string {
    return isAlternateTajweedLanguage(language)
        ? witnessCopies[language][rule][witness.caseId] ?? witness.reason.en
        : localizedLessonText(witness.reason, language);
}
