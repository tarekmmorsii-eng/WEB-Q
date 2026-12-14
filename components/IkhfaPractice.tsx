import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { SURAHS } from '../constants/surahData';
import { localizedLessonText, type LessonQuestion, type TajweedLearningLanguage } from '../i18n/tajweedLessonTypes';
import { ikhfaLetters, type TajweedLearningText } from '../i18n/tajweedLearningText';
import { ikhfaQuizExamples, type IkhfaQuizExample } from './ikhfaQuizExamples';
import TajweedLessonExcerpt, { TajweedMappedExcerpt, type FollowingWords } from './TajweedLessonExcerpt';
import { lessonVerseReference } from './TajweedRuleLesson';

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
    return <TajweedPractice text={text} total={ikhfaQuizExamples.length} getQuestion={index => {
        const example = ikhfaQuizExamples[index];
        const quiz = text.quiz;
        const question = describeQuestion(example, index, quiz);
        const [surah, ayah] = example.verse.split(':').map(Number);
        const showHint = example.words.length > 2;
        return {
            prompt: quiz[question.type],
            options: question.options,
            correct: question.correct,
            reference: quiz.reference(SURAHS[surah - 1].name, surah, ayah),
            hint: showHint ? quiz.focusHint : undefined,
            renderExcerpt: answered => {
                const className = answered ? 'tajweed-example-mark' : showHint ? 'tajweed-quiz-focus' : undefined;
                const words = example.words.map(word => word.text === example.focus ? { ...word, className } : word);
                return <TajweedLessonExcerpt page={example.page} words={words} errorText={text.excerptError} practice />;
            },
            explanation: <>
                <p>{quiz.reason[example.kind](quiz.letters[example.trigger])}</p>
                {question.type === 'timing' && example.kind !== 'within' && <p>{quiz.atStop}</p>}
            </>,
        };
    }} />;
}

export function TajweedRulePractice({ questions, text, language }: {
    questions: readonly (LessonQuestion & { following?: FollowingWords })[];
    text: TajweedLearningText;
    language: TajweedLearningLanguage;
}) {
    return <TajweedPractice text={text} total={questions.length} getQuestion={index => {
        const { passage, following, prompt, options, correct, why } = questions[index];
        const reference = lessonVerseReference(passage, text);
        const followingPage = following?.page;
        return {
            prompt: localizedLessonText(prompt, language),
            options: options.map(option => ({ label: localizedLessonText(option, language) })),
            correct,
            reference: following && following.verse !== passage.verse
                ? `${reference} · ${lessonVerseReference(following, text)}` : reference,
            hint: text.lesson.focus,
            renderExcerpt: answered => <>
                <TajweedMappedExcerpt passage={passage} following={following} errorText={text.excerptError}
                    colored={answered} practice />
                {followingPage !== undefined && followingPage !== passage.page && <p className="tajweed-learning-caption">
                    {text.pageWitnesses.continuesOnPage(followingPage)}
                </p>}
            </>,
            explanation: <p>{localizedLessonText(why, language)}</p>,
        };
    }} />;
}

type PracticeQuestion = {
    prompt: string;
    options: Option[];
    correct: number;
    reference: string;
    hint?: string;
    renderExcerpt: (answered: boolean) => ReactNode;
    explanation: ReactNode;
};

function TajweedPractice({ text, total, getQuestion }: {
    text: TajweedLearningText;
    total: number;
    getQuestion: (index: number) => PracticeQuestion;
}) {
    const quiz = text.quiz;
    const [index, setIndex] = useState(0);
    const [selected, setSelected] = useState<number | null>(null);
    const [score, setScore] = useState(0);
    const scroller = useRef<HTMLDivElement>(null);
    const stepLabel = useRef<HTMLParagraphElement>(null);
    const feedback = useRef<HTMLDivElement>(null);
    useLayoutEffect(() => {
        if (scroller.current) scroller.current.scrollTop = 0;
        stepLabel.current?.focus({ preventScroll: true });
    }, [index]);
    useLayoutEffect(() => {
        const content = scroller.current;
        const explanation = feedback.current;
        if (selected === null || !content || !explanation) return;
        explanation.focus({ preventScroll: true });
        const viewport = content.getBoundingClientRect();
        const bounds = explanation.getBoundingClientRect();
        const overflow = bounds.bottom - viewport.bottom;
        if (overflow > 0) {
            content.scrollTop += Math.min(overflow + 8, Math.max(0, bounds.top - viewport.top));
        }
    }, [selected]);

    const start = () => {
        setScore(0);
        setSelected(null);
        setIndex(0);
    };

    let content: ReactNode;
    let action: ReactNode;
    if (index === total) {
        content = <p className="tajweed-learning-feedback" data-quiz-result ref={stepLabel} tabIndex={-1}>{quiz.result(score, total)}</p>;
        action = <button type="button" className="tajweed-learning-button" onClick={start}>{quiz.repeat}</button>;
    } else {
        const question = getQuestion(index);
        const answered = selected !== null;
        const correct = selected === question.correct;
        const correctOption = question.options[question.correct];
        content = <>
            <p className="tajweed-learning-caption" data-quiz-progress ref={stepLabel} tabIndex={-1}>
                {quiz.progress(index + 1, total)}
            </p>
            <div className="tajweed-example">
                <p className="tajweed-learning-caption">{question.reference}</p>
                {question.renderExcerpt(answered)}
            </div>
            <p id="tajweed-practice-question" className="font-bold">{question.prompt}</p>
            {question.hint && !answered && <p className="tajweed-learning-caption tajweed-quiz-focus-hint">{question.hint}</p>}
            <div className="tajweed-practice-options" data-letters={question.options.every(option => Boolean(option.letter))}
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
                {answered && <div className="tajweed-learning-feedback" data-correct={correct} data-quiz-feedback
                    ref={feedback} tabIndex={-1}>
                    {correct ? <p className="font-bold">{quiz.correct}</p>
                        : <p className="font-bold">{quiz.answer} · {correctOption.label}</p>}
                    {question.explanation}
                </div>}
            </div>
        </>;
        if (answered) {
            action = <button type="button" className="tajweed-learning-button" data-quiz-next
                onClick={() => {
                    setSelected(null);
                    setIndex(index + 1);
                }}>
                {index + 1 === total ? quiz.finish : quiz.next}
            </button>;
        }
    }

    return <section className="tajweed-quiz" aria-labelledby="tajweed-learning-heading">
        <div className="tajweed-learning-content tajweed-quiz-content" ref={scroller}>
            <div className="tajweed-quiz-question">{content}</div>
        </div>
        {action && <footer className="tajweed-quiz-footer">{action}</footer>}
    </section>;
}
