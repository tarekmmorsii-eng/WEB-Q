import { useId } from 'react';
import type practiceText from '../i18n/mutashabihatPracticeText.json';
import { formatNumber } from '../utils/quranUtils';

interface Props {
    language: string;
    text: typeof practiceText.en.round;
    options: { index: number; size: number; score?: number }[];
    selected?: number;
    onSelect: (index: number) => void;
}

export default function QuizRoundPicker({ language, text, options, selected, onSelect }: Props) {
    const id = useId();
    const number = (value: number) => formatNumber(value, language);
    const current = selected === undefined ? undefined : options[selected];
    if (!current) return null;
    return (
        <div className="space-y-1.5">
            <label htmlFor={id} className="block font-semibold">{text.choose}</label>
            <select id={id} data-quiz-round className="dialog-selection min-h-11 w-full px-2"
                value={selected} onChange={event => onSelect(Number(event.target.value))}>
                {options.map(({ index, size, score }) => (
                    <option key={index} value={index}>
                        {text.numbered.replace('{number}', number(index + 1))} · {score === undefined
                            ? text.newStatus
                            : number(score) + ' / ' + number(size)}
                    </option>
                ))}
            </select>
            <p className="dialog-muted text-sm" data-quiz-round-detail>
                {text.count} · {number(current.size)}
                {current.score !== undefined && <>{' · '}{text.lastScore}{' '}
                    <bdi>{number(current.score)} / {number(current.size)}</bdi></>}
            </p>
        </div>
    );
}
