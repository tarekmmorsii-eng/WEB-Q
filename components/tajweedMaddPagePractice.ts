import type { Localized } from '../i18n/tajweedLessonTypes';
import type { PageWitness, PageWitnessRule } from './tajweedPageWitnesses';
import {
    bilingual as copy, makePagePracticeQuestion, type PagePracticeDraft, type PagePracticeQuestion,
} from './tajweedPagePracticeQuestion';

export type MaddPracticeRule = Extract<PageWitnessRule,
    'natural' | 'arid' | 'leen' | 'connected' | 'separated' | 'silah-kubra' | 'necessary'>;

const two = copy('حركتان', 'Two counts');
const fourOrFive = copy('أربع حركات أو خمس', 'Four or five counts');
const twoFourSix = copy('حركتان أو أربع أو ستّ', 'Two, four or six counts');
const six = copy('ستّ حركات', 'Six counts');
const sixOnly = copy('ستّ حركات فقط', 'Six counts only');
const one = copy('حركة واحدة', 'One count');
const joinOnly = copy('في الوصل فقط', 'Only when joining');
const stopOnly = copy('عند الوقف فقط', 'Only when stopping');
const both = copy('في الوصل والوقف', 'When joining and stopping');
const permanentSukun = copy('السكون الأصلي', 'Permanent sukūn');
const temporarySukun = copy('السكون العارض بسبب الوقف', 'Temporary sukūn introduced by stopping');
const hamzahBefore = copy('همزة قبل حرف المدّ', 'A hamzah before the madd letter');
const nextWord = copy('في أول الكلمة التالية', 'At the beginning of the next word');
const waw = copy('الواو الصغيرة', 'The small wāw');
const ya = copy('الياء الصغيرة', 'The small yāʾ');
const alif = copy('الألف الصغيرة', 'The small alif');

function choices(prompt: Localized, answer: Localized, first: Localized, second: Localized): PagePracticeDraft {
    return { prompt, answer, alternatives: [first, second] };
}

const naturalAmount = choices(
    copy('كم يُمدّ حرف المدّ الطبيعي في هذا الشاهد؟', 'How long is the natural madd in this example?'),
    two, fourOrFive, six,
);
const naturalStopAmount = choices(
    copy('إذا صحّ الوقف على الكلمة المحدّدة ووقف القارئ، فكم يُمدّ هذا الحرف؟',
        'If a stop is appropriate on the marked word, how long is this madd at that stop?'),
    two, fourOrFive, six,
);
const variableSukunStopAmount = choices(
    copy('ما الأوجه الجائزة لهذا المدّ إذا صحّ الوقف على الكلمة بالسكون المحض؟',
        'What are the permitted lengths for this madd if a full sukūn stop is appropriate on the word?'),
    twoFourSix, fourOrFive, sixOnly,
);
const joiningShatibiyyahAmount = choices(
    copy('كم يُمدّ هذا الموضع في الوصل برواية حفص من طريق الشاطبية؟',
        'How long is this madd when joining in Ḥafṣ via al-Shāṭibiyyah?'),
    fourOrFive, two, sixOnly,
);

function naturalQuestion({ caseId, letter, reason }: PageWitness, alternate: boolean): PagePracticeDraft {
    switch (caseId) {
        case 'initial': {
            return choices(
                letter ? copy(`كم يُمدّ صوت الألف في هجاء الحرف المقطّع «${letter}»؟`,
                    `How long is the alif in the name «${letter}» of this opening letter?`)
                    : copy('كم يُمدّ صوت الألف في هجاء الحرف المقطّع؟', 'How long is the alif in this opening letter’s name?'),
                two, fourOrFive, six,
            );
        }
        case 'imalah':
            return choices(
                copy('ما زمن المدّ مع الإمالة في الألف الأولى من «مَجْرَاهَا»؟',
                    'How long is the first alif in مَجْرَاهَا when read with imālah?'),
                two, fourOrFive, six,
            );
        case 'optionalStopAlif':
            return choices(
                copy('إذا صحّ الوقف على «سَلَاسِلَا»، فما الوجهان لحفص؟',
                    'If a stop is appropriate on سَلَاسِلَا, what two forms does Ḥafṣ allow?'),
                copy('إثبات الألف حركتين أو حذفها والوقف على اللام الساكنة',
                    'Keep the two-count alif or omit it and stop on lām with sukūn'),
                copy('إثبات الألف أربعًا أو ستَّ حركات', 'Keep the alif for four or six counts'),
                copy('حذف الألف والوقف على اللام المتحرّكة', 'Omit the alif and keep the vowel on lām at the stop'),
            );
        case 'wasl':
            if (alternate) return naturalStopAmount;
            return choices(
                copy('ماذا يحدث لصوت حرف المدّ عند وصل الكلمتين والثانية تبدأ بهمزة وصل؟',
                    'What happens to the madd sound when the two words are joined and the second begins with hamzat al-waṣl?'),
                copy('يسقط في النطق لالتقاء الساكنين', 'It is omitted to avoid two successive sukūns'),
                copy('يثبت حركتين في الوصل', 'It keeps its two counts when joining'),
                copy('يزداد إلى ستّ حركات', 'It increases to six counts'),
            );
        case 'separatedStop':
            if (alternate) return naturalStopAmount;
            return choices(
                copy('لماذا يبقى هذا المدّ حركتين عند الوقف إذا صحّ على الكلمة المحدّدة؟',
                    'Why does the madd stay at two counts if a stop is appropriate on the marked word?'),
                copy('لأن الوقف ينتهي قبل همزة القطع في الكلمة التالية',
                    'Because the stop ends before the pronounced hamzah in the next word'),
                copy('لأن الهمزة قبل حرف المدّ في الكلمة نفسها', 'Because the hamzah comes before madd in the same word'),
                copy('لأن بعد حرف المدّ سكونًا أصليًّا', 'Because permanent sukūn comes after madd'),
            );
        case 'stopAlif':
            if (alternate) return naturalStopAmount;
            return choices(
                copy('متى يثبت النطق بهذه الألف في القراءة؟', 'When is this alif pronounced?'),
                stopOnly, joinOnly, both,
            );
        default:
            if (reason.mode === 'join') {
                return alternate ? choices(
                    copy('لماذا يُمدّ هذا الحرف مدًّا طبيعيًّا عند الوصل؟',
                        'Why is the madd natural when reading this example in flow?'),
                    copy('الحرف بعد المدّ متحرّك ولا يقتضي زيادة المدّ', 'The following letter has a vowel and gives no cause to lengthen the madd'),
                    copy('بعد المدّ سكون أصليّ', 'Permanent sukūn follows the madd'),
                    copy('بعد المدّ همزة قطع', 'A pronounced hamzah follows the madd'),
                ) : choices(copy('كم يُمدّ هذا الحرف مدًّا طبيعيًّا عند الوصل؟',
                    'How long is this natural madd when joining?'), two, fourOrFive, six);
            }
            if (alternate && caseId === 'ordinary') {
                return choices(
                    copy('ما الذي يميّز المدّ الطبيعي في هذا الشاهد؟', 'What identifies the natural madd in this example?'),
                    copy('لا يوجد سبب يقتضي زيادة المدّ على حركتين', 'Nothing calls for lengthening the madd beyond two counts'),
                    copy('همزة قطع بعد حرف المدّ', 'A pronounced hamzah after the madd letter'),
                    copy('سكون أصليّ بعد حرف المدّ', 'Permanent sukūn after the madd letter'),
                );
            }
            return naturalAmount;
    }
}

function aridQuestion({ caseId }: PageWitness, alternate: boolean): PagePracticeDraft {
    if (!alternate) return variableSukunStopAmount;
    if (caseId === 'feminine') {
        return choices(
            copy('إذا صحّ الوقف بالسكون على الكلمة المحدّدة، كيف تُقرأ التاء المربوطة بعد حرف المدّ؟',
                'At a sukūn stop, if appropriate on this word, how is the tāʾ marbūṭah after the madd letter read?'),
            copy('هاءً ساكنة', 'Hāʾ with sukūn'),
            copy('تاءً متحرّكة', 'Tāʾ with a vowel'),
            copy('ألفًا مدّيّة', 'A long alif'),
        );
    }
    return choices(
        copy('ما سبب المدّ العارض للسكون في هذا الشاهد؟', 'What allows this madd to be lengthened at a stop?'),
        temporarySukun, permanentSukun, hamzahBefore,
    );
}

function leenQuestion(_witness: PageWitness, alternate: boolean): PagePracticeDraft {
    return alternate ? choices(
        copy('كيف تميّز حرف اللين في هذا الشاهد؟', 'What identifies the līn letter in this example?'),
        copy('واو أو ياء ساكنة قبلها فتحة', 'An unvowelled wāw or yāʾ after fatḥah'),
        copy('واو ساكنة قبلها ضمّة', 'An unvowelled wāw after ḍammah'),
        copy('ياء ساكنة قبلها كسرة', 'An unvowelled yāʾ after kasrah'),
    ) : variableSukunStopAmount;
}

function connectedQuestion({ caseId }: PageWitness, alternate: boolean): PagePracticeDraft {
    if (!alternate) return joiningShatibiyyahAmount;
    if (caseId === 'finalHamzah') {
        return choices(
            copy('إذا صحّ الوقف بالسكون المحض على الهمزة الأخيرة، فأيّ مقدار إضافي يجوز؟',
                'If a full sukūn stop is appropriate on the final hamzah, which additional length is allowed?'),
            six, one, copy('حذف حرف المدّ', 'Omit the madd letter'),
        );
    }
    return choices(
        copy('أين تأتي همزة القطع المسبّبة للمدّ المتصل في هذا الشاهد؟',
            'Where is the pronounced hamzah that causes connected madd in this example?'),
        copy('بعد حرف المدّ مباشرةً في الكلمة نفسها', 'Immediately after the madd letter in the same word'),
        nextWord, copy('قبل حرف المدّ في الكلمة نفسها', 'Before the madd letter in the same word'),
    );
}

function separatedQuestion({ caseId }: PageWitness, alternate: boolean): PagePracticeDraft {
    if (!alternate) return joiningShatibiyyahAmount;
    if (caseId === 'nextVerse') {
        return choices(
            copy('متى يجتمع حرف المدّ بهمزة القطع في هذا الشاهد؟',
                'When does the madd letter meet the pronounced hamzah in this example?'),
            copy('عند وصل آخر الآية الأولى بأول الآية التالية', 'When joining the end of the first verse to the start of the next'),
            copy('عند الوقف على رأس الآية الأولى', 'When stopping at the end of the first verse'),
            copy('عند البدء بالآية التالية وحدها', 'When beginning directly at the next verse'),
        );
    }
    if (caseId === 'fused') {
        return choices(
            copy('لماذا يُعدّ هذا المدّ منفصلًا مع اجتماع الجزأين في الرسم؟',
                'Why is the madd separated even though the two parts are joined in writing?'),
            copy('حرف المدّ في آخر جزء والهمزة في أول الجزء الآخر في النطق',
                'One part ends with the madd letter and the other starts with the hamzah in speech'),
            copy('الهمزة قبل حرف المدّ داخل الجزء الأول', 'The hamzah precedes madd within the first part'),
            copy('بعد حرف المدّ سكون أصليّ', 'Permanent sukūn follows the madd'),
        );
    }
    return choices(
        copy('أين تقع همزة القطع التي تلي حرف المدّ هنا؟', 'Where is the pronounced hamzah that follows the madd letter here?'),
        nextWord, copy('في آخر كلمة المدّ نفسها', 'At the end of the same word as the madd'),
        copy('في الكلمة التي قبل حرف المدّ', 'In the word before the madd letter'),
    );
}

function silahQuestion({ caseId }: PageWitness, alternate: boolean): PagePracticeDraft {
    if (caseId === 'demonstrative') {
        return choices(
            copy('بأيّ حرف مدّي تُوصل هاء «هَٰذِهِ» هنا قبل همزة القطع؟',
                'Which long vowel connects the hāʾ of هَٰذِهِ to the following pronounced hamzah here?'),
            ya, waw, alif,
        );
    }
    if (!alternate) return joiningShatibiyyahAmount;
    const sound = caseId === 'waw' ? waw : ya;
    const other = caseId === 'waw' ? ya : waw;
    return choices(
        copy('أيُّ صوت مدّي يُنطق بعد هاء الضمير عند وصلها بهمزة القطع؟',
            'Which long vowel is pronounced after the pronoun hāʾ when joined to the pronounced hamzah?'),
        sound, other, alif,
    );
}

function necessaryQuestion({ caseId, letter }: PageWitness, alternate: boolean): PagePracticeDraft {
    switch (caseId) {
        case 'substitution':
            return choices(
                copy('كم يُمدّ هذا الموضع إذا قرأه حفص بوجه الإبدال؟',
                    'In Ḥafṣ, how long is the madd here when using the substitution reading?'),
                six, two, fourOrFive,
            );
        case 'initialAyn':
            return choices(
                copy('ما وجها المدّ الجائزان عند هجاء «عَيْنْ» في فواتح السور من طريق الشاطبية؟',
                    'What are the two lengths allowed when reading the name عَيْنْ among the opening letters via al-Shāṭibiyyah?'),
                copy('أربع حركات أو ستّ', 'Four or six counts'), two, fourOrFive,
            );
        case 'aliImranMim':
            return choices(
                copy('ما وجها المدّ عند وصل ميم «الم» بلفظ الجلالة في أول آل عمران؟',
                    'What are the two lengths for the mīm of الم when joined to the divine name at the start of Āl ʿImrān?'),
                copy('حركتان أو ستّ', 'Two or six counts'), fourOrFive, sixOnly,
            );
        case 'initial': {
            const name = letter ? ` «${letter}»` : '';
            if (alternate) return choices(
                copy(`أين يقع السكون الأصلي المسبّب للمدّ اللازم في اسم هذا الحرف${name}؟`,
                    `Where is the permanent sukūn that causes necessary madd in this letter’s name${name}?`),
                copy('بعد حرف المدّ في اسم الحرف نفسه', 'After the madd letter within the letter’s name'),
                nextWord, copy('قبل حرف المدّ في اسم الحرف', 'Before the madd letter in the letter’s name'),
            );
            return choices(
                copy(`كم يُمدّ هذا المدّ اللازم في اسم الحرف${name}؟`,
                    `How long is the necessary madd in this letter’s name${name}?`),
                six, two, fourOrFive,
            );
        }
        default:
            if (alternate) return choices(
                copy('لماذا يكون المدّ في هذا الشاهد لازمًا؟', 'Why is the madd necessary in this example?'),
                permanentSukun, temporarySukun, hamzahBefore,
            );
            return choices(copy('كم يُمدّ هذا المدّ اللازم؟', 'How long is this necessary madd?'), six, two, fourOrFive);
    }
}

export function buildMaddPagePracticeQuestion(rule: MaddPracticeRule, witness: PageWitness, index: number): PagePracticeQuestion {
    const alternate = index % 2 === 1;
    const question = {
        natural: naturalQuestion,
        arid: aridQuestion,
        leen: leenQuestion,
        connected: connectedQuestion,
        separated: separatedQuestion,
        'silah-kubra': silahQuestion,
        necessary: necessaryQuestion,
    }[rule](witness, alternate);
    return makePagePracticeQuestion(witness, index, question);
}
