import { localizedTajweedWitnessReason, tajweedPagePracticeText } from '../i18n/tajweedLessonTranslations';
import type { AlternateTajweedLanguage, Localized } from '../i18n/tajweedLessonTypes';
import { buildConsonantMarkPagePracticeQuestion } from './tajweedConsonantMarkPagePractice';
import { buildMaddPagePracticeQuestion } from './tajweedMaddPagePractice';
import { makePagePracticeQuestion, pagePracticeLimit, type PagePracticeQuestion } from './tajweedPagePracticeQuestion';
import type { PageWitness, PageWitnessRule } from './tajweedPageWitnesses';
import type { WitnessGroups } from './tajweedWitnessFilters';

type LessonTitles = Readonly<Record<PageWitnessRule, { title: Localized }>>;
const modes = ['join', 'stop', 'join-and-stop'] as const;
const otherRules = ['natural', 'ghunnah', 'qalqalah', 'silent'] as const;

export function buildRulePagePracticeQuestions(
    rule: PageWitnessRule, groups: WitnessGroups<PageWitness>,
    localized?: { language: AlternateTajweedLanguage; lessons: LessonTitles },
): PagePracticeQuestion[] {
    const unique = new Map<string, PageWitness>();
    const firstByCase = new Map<string, PageWitness>();
    for (const witness of groups.flat()) {
        const { passage, caseId, letter } = witness;
        // A word normally has one question. A passage of opening letters can contain named questions for separate letters.
        const openingLetter = (rule === 'natural' || rule === 'necessary')
            && (caseId === 'initial' || caseId === 'initialAyn' || caseId === 'aliImranMim') ? letter ?? '' : '';
        const key = `${passage.verse}:${passage.focus.join(',')}:${openingLetter}`;
        if (unique.has(key)) continue;
        unique.set(key, witness);
        if (!firstByCase.has(caseId)) firstByCase.set(caseId, witness);
    }
    const selection = new Set([...firstByCase.values(), ...unique.values()]);
    if (localized) {
        const { language, lessons } = localized;
        const text = tajweedPagePracticeText(language);
        const [first, second] = otherRules.filter(code => code !== rule);
        return [...selection].slice(0, pagePracticeLimit).map((witness, index) => {
            const why = { ...witness.reason, [language]: localizedTajweedWitnessReason(rule, witness, language) };
            const answer = modes.findIndex(mode => mode === witness.reason.mode);
            if (answer !== -1) {
                return makePagePracticeQuestion(witness, index, {
                    prompt: text.timing, answer: text.timingOptions[answer],
                    alternatives: [text.timingOptions[(answer + 1) % 3], text.timingOptions[(answer + 2) % 3]], why,
                });
            }
            return makePagePracticeQuestion(witness, index, {
                prompt: text.identify, answer: lessons[rule].title,
                alternatives: [lessons[first].title, lessons[second].title], why,
            });
        });
    }
    return Array.from(selection).slice(0, pagePracticeLimit).map((witness, index) => {
        switch (rule) {
            case 'ghunnah':
            case 'qalqalah':
            case 'tafkhim':
            case 'silent':
            case 'stop-frame':
                return buildConsonantMarkPagePracticeQuestion(rule, witness, index);
            default:
                return buildMaddPagePracticeQuestion(rule, witness, index);
        }
    });
}
