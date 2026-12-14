import { BookOpen } from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { SURAHS } from '../constants/surahData';
import type { TajweedLearningText } from '../i18n/tajweedLearningText';
import type { LessonPassage, TajweedLearningLanguage } from '../i18n/tajweedLessonTypes';
import { translations } from '../i18n/translations';
import { lessonVerseReference } from './TajweedRuleLesson';
import type { PageWitnessRule } from './tajweedPageWitnesses';
import type { WitnessFilter, WitnessFilterId, WitnessGroups } from './tajweedWitnessFilters';

type Witness = { passage: LessonPassage };
type RenderWitness<T> = (witness: T, index: number, action: ReactNode) => ReactNode;
type OpenWitness = (passage: LessonPassage) => void;

type SurahWitnessListProps<T extends Witness> = {
    text: TajweedLearningText;
    language: TajweedLearningLanguage;
    rule: 'ikhfa' | PageWitnessRule;
    ruleName: string;
    surah: number;
    onSurahChange: (surah: number) => void;
    groups: WitnessGroups<T> | null | undefined;
    getFilters: (groups: WitnessGroups<T>) => readonly WitnessFilter<T>[] | undefined;
    renderWitness: RenderWitness<T>;
    style?: CSSProperties;
    note?: (visible: WitnessGroups<T>) => ReactNode;
    onOpenWitness: OpenWitness;
};

const versesPerBatch = 16;

export function getTajweedSurahName(surah: number, language: TajweedLearningLanguage): string {
    const arabic = SURAHS[surah - 1]?.name ?? String(surah);
    return language === 'ar' ? arabic : translations[language].surahNames[surah - 1] || arabic;
}

export function TajweedOpenWitnessButton({ passage, text, onOpenWitness }: {
    passage: LessonPassage;
    text: TajweedLearningText;
    onOpenWitness: OpenWitness;
}) {
    const copy = text.surahWitnesses;
    return <button type="button" className="tajweed-learning-button tajweed-open-witness-action"
        aria-label={copy.openWitnessLabel(passage.page, lessonVerseReference(passage, text), passage.focus)}
        data-surah-open-page={passage.page} data-open-witness-page={passage.page}
        data-open-witness-verse={passage.verse} data-open-witness-words={passage.focus.join(',')}
        onClick={() => onOpenWitness(passage)}>
        <BookOpen size={16} aria-hidden="true" />
        {copy.openWitness}
    </button>;
}

function countWitnesses<T>(groups: WitnessGroups<T>) {
    return groups.reduce((count, group) => count + group.length, 0);
}

function SurahWitnessVerses<T extends Witness>({ groups, text, renderWitness, onOpenWitness }: {
    groups: WitnessGroups<T>;
    text: TajweedLearningText;
    renderWitness: RenderWitness<T>;
    onOpenWitness: OpenWitness;
}) {
    const [limit, setLimit] = useState(versesPerBatch);
    const firstNewVerse = useRef<HTMLHeadingElement>(null);
    const copy = text.surahWitnesses;
    const nextFocus = limit > versesPerBatch ? limit - versesPerBatch : -1;

    useEffect(() => {
        firstNewVerse.current?.focus();
    }, [limit]);

    return <>
        {groups.slice(0, limit).map((group, index) => {
            const { passage } = group[0];
            return <section className="tajweed-witness-group" key={passage.verse} data-witness-verse={passage.verse}>
                <h3 className="tajweed-lesson-heading" tabIndex={index === nextFocus ? -1 : undefined}
                    ref={index === nextFocus ? firstNewVerse : undefined}>
                    {lessonVerseReference(passage, text)}
                </h3>
                <ul>{group.map((witness, position) => renderWitness(witness, position,
                    <TajweedOpenWitnessButton passage={witness.passage} text={text} onOpenWitness={onOpenWitness} />))}
                </ul>
            </section>;
        })}
        {limit < groups.length && <button type="button" className="tajweed-learning-button tajweed-surah-more"
            data-surah-show-more onClick={() => setLimit(previous => previous + versesPerBatch)}>
            {copy.showMore}
        </button>}
    </>;
}

export default function TajweedSurahWitnessList<T extends Witness>({
    text, language, rule, ruleName, surah, onSurahChange, groups, getFilters, renderWitness, style, note, onOpenWitness,
}: SurahWitnessListProps<T>) {
    const [selected, setSelected] = useState<WitnessFilterId>('all');
    const filters = useMemo(() => groups?.length ? getFilters(groups) : undefined, [getFilters, groups]);
    const active = filters?.find(filter => filter.id === selected);
    const visible = active?.groups ?? groups;
    const copy = text.surahWitnesses;
    const filterLabels = text.ruleWitnesses.filters;

    return <div className="tajweed-page-witnesses" data-witnesses-surah={surah} data-witnesses-rule={rule} style={style}>
        <div className="tajweed-witness-summary tajweed-surah-witness-summary">
            <label className="tajweed-surah-select-label">
                <span>{copy.select}</span>
                <select className="tajweed-surah-select" data-surah-witness-select value={surah}
                    onChange={event => onSurahChange(Number(event.currentTarget.value))}>
                    {SURAHS.map(({ number }) => <option key={number} value={number}>
                        {filterLabels.count(number)}. {getTajweedSurahName(number, language)}
                    </option>)}
                </select>
            </label>
            {filters && <div className="tajweed-witness-filters" data-grid={filters.length > 3 ? 'two' : undefined}
                role="group" aria-label={copy.filterLabel}>
                {filters.map(({ id, groups: matches }) => <button key={id} type="button" data-witness-filter={id}
                    className="tajweed-learning-button" aria-pressed={(active?.id ?? 'all') === id} onClick={() => setSelected(id)}>
                    {filterLabels.options[id]} ({filterLabels.count(countWitnesses(matches))})
                </button>)}
            </div>}
            <div role="status">
                {visible === undefined && <p>{copy.loading}</p>}
                {visible && (groups?.length
                    ? <>
                        <p>{copy.summary(ruleName, countWitnesses(visible))}</p>
                        {!visible.length && <p className="tajweed-learning-secondary">{copy.noMatches}</p>}
                    </>
                    : <p>{copy.empty(ruleName)}</p>)}
            </div>
            {visible === null && <p role="alert">{copy.error}</p>}
            {!!visible?.length && note?.(visible)}
        </div>
        {!!visible?.length && <SurahWitnessVerses key={`${surah}:${active?.id ?? 'all'}`} groups={visible}
            text={text} renderWitness={renderWitness} onOpenWitness={onOpenWitness} />}
    </div>;
}
