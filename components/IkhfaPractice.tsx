import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { SURAHS } from '../constants/surahData';
import { ikhfaLetters, type TajweedLearningText } from '../i18n/tajweedLearningText';
import { ikhfaQuizExamples, type IkhfaQuizExample } from './ikhfaQuizExamples';
import TajweedLessonExcerpt from './TajweedLessonExcerpt';

const questionTypes = [
    'trigger', 'pattern', 'trigger', 'sound', 'trigger',
    'trigger', 'pattern', 'trigger', 'sound', 'trigger',
    'trigger', 'pattern', 'trigger', 'sound', 'trigger',
    'sound', 'sound', 'pattern', 'pattern', 'timing',
] as const;

type QuestionType = (typeof questionTypes)[number];
type Option = { label: string; letter?: string };

function describeQuestion(example: IkhfaQuizExample, index: number, copy: TajweedLearningText['quiz']) {
    const type: QuestionType = questionTypes[index];
    let options: Option[];
    let correct: number;
    if (type === 'trigger') {
        const first = ikhfaLetters.indexOf(example.trigger);
        options = [0, 3, 8].map(offset => {
            const letter = ikhfaLetters[(first + offset) % ikhfaLetters.length];
            return { letter, label: copy.letters[letter] };
        });
        correct = 0;
    } else if (type === 'sound') {
        options = copy.soundOptions.map(label => ({ label }));
        correct = example.kind === 'tanwin' ? 1 : 0;
    } else if (type === 'pattern') {
        options = copy.patternOptions.map(label => ({ label }));
        correct = ['within', 'across', 'tanwin'].indexOf(example.kind);
    } else {
        options = copy.timingOptions.map(label => ({ label }));
        correct = example.kind === 'within' ? 2 : 0;
    }
    const offset = index % options.length;
    return {
        type,
        options: [...options.slice(offset), ...options.slice(0, offset)],
        correct: (correct + options.length - offset) % options.length,
    };
}

export default function IkhfaPractice({ text }: { text: TajweedLearningText }) {
    const quiz = text.quiz;
    const total = ikhfaQuizExamples.length;
    const [index, setIndex] = useState(-1);
    const [selected, setSelected] = useState<number | null>(null);
    const [score, setScore] = useState(0);
    const stepLabel = useRef<HTMLParagraphElement>(null);
    useLayoutEffect(() => {
        if (index >= 0) stepLabel.current?.focus();
    }, [index]);

    const example = ikhfaQuizExamples[index];
    const start = () => {
        setScore(0);
        setSelected(null);
        setIndex(0);
    };

    let content: ReactNode;
    if (index < 0) {
        content = <>
            <p>{quiz.intro(total)}</p>
            <button type="button" className="tajweed-learning-button tajweed-practice-action" onClick={start}>{quiz.start}</button>
        </>;
    } else if (!example) {
        content = <>
            <p className="tajweed-learning-feedback" data-quiz-result ref={stepLabel} tabIndex={-1}>{quiz.result(score, total)}</p>
            <button type="button" className="tajweed-learning-button tajweed-practice-action" onClick={start}>{quiz.repeat}</button>
        </>;
    } else {
        const question = describeQuestion(example, index, quiz);
        const [surah, ayah] = example.verse.split(':').map(Number);
        const answered = selected !== null;
        const correct = selected === question.correct;
        const correctOption = question.options[question.correct];
        const showHint = example.words.length > 2;
        const focusClass = answered ? 'tajweed-example-mark' : showHint ? 'tajweed-quiz-focus' : undefined;
        const words = example.words.map(word => word.text === example.focus
            ? { ...word, className: focusClass } : word);
        content = <>
            <p className="tajweed-learning-caption" data-quiz-progress ref={stepLabel} tabIndex={-1}>
                {quiz.progress(index + 1, total)}
            </p>
            <div className="tajweed-example">
                <p className="tajweed-learning-caption">{quiz.reference(SURAHS[surah - 1].name, surah, ayah)}</p>
                <TajweedLessonExcerpt page={example.page} words={words} errorText={text.excerptError} practice />
            </div>
            <p id="tajweed-practice-question" className="font-bold">{quiz[question.type]}</p>
            {showHint && !answered && <p className="tajweed-learning-caption">{quiz.focusHint}</p>}
            <div className="tajweed-practice-options" data-letters={question.type === 'trigger'}
                role="group" aria-labelledby="tajweed-practice-question">
                {question.options.map((option, optionIndex) => <button type="button" key={option.label}
                    className="tajweed-learning-button" aria-label={option.letter ? option.label : undefined}
                    data-quiz-option disabled={answered} aria-pressed={selected === optionIndex}
                    data-selected={selected === optionIndex} data-correct={answered && optionIndex === question.correct}
                    onClick={() => {
                        if (answered) return;
                        setSelected(optionIndex);
                        if (optionIndex === question.correct) setScore(count => count + 1);
                    }}>
                    {option.letter ? <bdi lang="ar">{option.letter}</bdi> : option.label}
                </button>)}
            </div>
            <div aria-live="polite">
                {answered && <div className="tajweed-learning-feedback" data-correct={correct} data-quiz-feedback>
                    {correct ? <p className="font-bold">{quiz.correct}</p>
                        : <p className="font-bold">{quiz.answer} · {correctOption.label}</p>}
                    <p>{quiz.reason[example.kind](quiz.letters[example.trigger])}</p>
                    {question.type === 'timing' && example.kind !== 'within' && <p>{quiz.atStop}</p>}
                </div>}
            </div>
            {answered && <button type="button" className="tajweed-learning-button tajweed-practice-action" data-quiz-next
                onClick={() => {
                    setSelected(null);
                    setIndex(index + 1);
                }}>
                {index + 1 === total ? quiz.finish : quiz.next}
            </button>}
        </>;
    }

    return <section className="tajweed-practice" aria-labelledby="tajweed-practice-title">
        <h3 id="tajweed-practice-title" className="tajweed-lesson-heading">{text.practice}</h3>
        {content}
    </section>;
}
