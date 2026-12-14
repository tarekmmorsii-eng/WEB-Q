import type { TajweedLearningText } from '../i18n/tajweedLearningText';
import type { IkhfaPageWitness } from './ikhfaPageWitnesses';
import type { PageWitness, PageWitnessRule } from './tajweedPageWitnesses';

export type WitnessFilterId = keyof TajweedLearningText['ruleWitnesses']['filters']['options'];
export type WitnessGroups<T> = readonly (readonly T[])[];
export type WitnessFilter<T> = { id: WitnessFilterId; groups: WitnessGroups<T> };

function makeFilters<T>(groups: WitnessGroups<T>, categories: readonly WitnessFilterId[],
    categoryOf: (witness: T) => WitnessFilterId | undefined): WitnessFilter<T>[] {
    const categorized = groups.map(group => group.map(witness => ({ witness, category: categoryOf(witness) })));
    return [
        { id: 'all', groups },
        ...categories.map(id => ({
            id,
            groups: categorized.map(group => group.filter(row => row.category === id).map(row => row.witness))
                .filter(group => group.length > 0),
        })),
    ];
}

export function getIkhfaWitnessFilters(groups: WitnessGroups<IkhfaPageWitness>) {
    const filters = makeFilters(groups, ['insideWord', 'sameVerse', 'betweenVerses', 'letterNames'], ({ kind, following }) => {
        if (following) return 'betweenVerses';
        if (kind === 'within') return 'insideWord';
        if (kind === 'across' || kind === 'tanwin') return 'sameVerse';
        return 'letterNames';
    });
    return filters.filter(({ id, groups: matches }) => id !== 'letterNames' || matches.length > 0);
}

const wordMadd = new Set(['doubled', 'undoubled', 'substitution']);
const waslaCases = new Set([
    'wasla', 'wasla-after-prefix', 'wasla-solar', 'wasla-solar-after-prefix', 'wasla-alif-after-waw',
    'wasla-prefix-alif-after-waw', 'two-wasla-alifs', 'madd-before-wasla',
]);
const assimilationCases = new Set([
    'solar', 'noon-idgham', 'tanwin-idgham', 'noon-iqlab', 'noon-iqlab-within-word', 'lam-idgham',
    'dal-into-ta-within', 'qaf-into-kaf-within', 'dal-into-ta-between', 'ta-into-ta-heavy',
    'ta-into-dal-between', 'dhal-into-zha',
]);
const frameVowels = new Set(['vowel', 'frame-final-nun-with-shaddah']);
const frameMadd = new Set(['silah', 'frame-separated-madd', 'frame-silah-kubra']);

export function getRuleWitnessFilters(rule: PageWitnessRule, groups: WitnessGroups<PageWitness>) {
    switch (rule) {
        case 'qalqalah':
        case 'natural':
            return makeFilters(groups, ['join', 'stop'], ({ reason, caseId }) => {
                if (reason.mode === 'stop') return 'stop';
                // Two-count vowels in the names of opening letters also apply in joined reading.
                return reason.mode === 'join' || reason.mode === 'join-and-stop' || (rule === 'natural' && caseId === 'initial')
                    ? 'join' : undefined;
            });
        case 'tafkhim':
            return makeFilters(groups, ['istila', 'ra'], ({ letter }) => letter === 'ر' ? 'ra' : 'istila');
        case 'ghunnah':
            return makeFilters(groups, ['nun', 'mim'], ({ letter }) => letter === 'ن' ? 'nun' : 'mim');
        case 'necessary':
            return makeFilters(groups, ['wordMadd', 'letterMadd'], ({ caseId }) => wordMadd.has(caseId) ? 'wordMadd' : 'letterMadd');
        case 'connected':
            return makeFilters(groups, ['sixAtStop', 'otherConnected'], ({ caseId }) =>
                caseId === 'finalHamzah' ? 'sixAtStop' : 'otherConnected');
        case 'silent':
            return makeFilters(groups, ['waslaRelated', 'assimilationIqlab', 'scriptAndNotation'], ({ caseId }) => {
                if (waslaCases.has(caseId)) return 'waslaRelated';
                if (assimilationCases.has(caseId)) return 'assimilationIqlab';
                return caseId === 'gray' ? undefined : 'scriptAndNotation';
            });
        case 'stop-frame':
            return makeFilters(groups, ['vowelShaddah', 'tanwinClosedTa', 'maddSilah'], ({ caseId }) => {
                if (frameVowels.has(caseId)) return 'vowelShaddah';
                if (frameMadd.has(caseId)) return 'maddSilah';
                return caseId === 'frame' ? undefined : 'tanwinClosedTa';
            });
        default:
            return undefined;
    }
}
