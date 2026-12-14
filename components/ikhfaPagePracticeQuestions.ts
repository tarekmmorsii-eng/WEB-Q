import { SURAHS } from '../constants/surahData';
import type { AlternateTajweedLanguage, LessonQuestion, Localized } from '../i18n/tajweedLessonTypes';
import { ikhfaLetters, tajweedLearningText } from '../i18n/tajweedLearningText';
import { tajweedPagePracticeText } from '../i18n/tajweedLessonTranslations';
import { ikhfaWitnessExplanation, type IkhfaPageWitness } from './ikhfaPageWitnesses';

export type IkhfaPagePracticeQuestion = LessonQuestion & { following?: IkhfaPageWitness['following'] };

type QuestionText = {
    prompt: Localized;
    answer: Localized;
    alternatives: readonly [Localized, Localized];
    why: Localized;
};

const copy = (ar: string, en: string): Localized => ({ ar, en });
const timingOptions = {
    join: copy('عند وصل الكلمتين', 'When joining the two words'),
    stop: copy('عند الوقف على الكلمة الأولى', 'At a stop on the first word'),
    both: copy('في الوصل وعند الوقف على الكلمة الأولى', 'When joining and when stopping on the first word'),
};
const verseTiming = {
    join: copy('عند وصل الآيتين', 'When joining the two verses'),
    stop: copy('عند الوقف بالسكون على آخر الآية الأولى', 'At a sukūn stop at the end of the first verse'),
    both: copy('في الوصل وعند الوقف بالسكون', 'Both when joining and at a sukūn stop'),
};
const withinTiming = {
    join: copy('عند وصلها بالكلمة التالية فقط', 'Only when joining it to the next word'),
    stop: copy('عند الوقف على آخرها فقط', 'Only when stopping at the end of the word'),
    both: copy('في الوصل وعند الوقف على آخر الكلمة', 'When joining and at a stop at the end of the word'),
};
type AuthoredQuestion = readonly [reference: string, text: QuestionText];

// Each key is verse, QCF word position, kind and triggering letter.
// The first five cover all three kinds when the full page is visible.
const pageFourQuestions: readonly AuthoredQuestion[] = [
    ['2:22:21:within:د', {
        prompt: copy('أيُّ حرف يأتي بعد النون الساكنة مباشرةً في «أَنْدَادًا»؟',
            'Which letter immediately follows the unvowelled nūn in أَنْدَادًا?'),
        answer: copy('الدال الأولى', 'The first dāl'),
        alternatives: [copy('الدال الثانية', 'The second dāl'), copy('الألف بعد الدال الأولى', 'The alif after the first dāl')],
        why: copy('تأتي الدال الأولى بعد النون الساكنة مباشرةً، فتُخفى النون عندها مع الغنّة.',
            'The first dāl immediately follows the unvowelled nūn, so the nūn takes ikhfāʾ with ghunnah.'),
    }],
    ['2:21:8:across:ق', {
        prompt: copy('لماذا تُخفى النون في «مِنْ» عند وصلها بـ«قَبْلِكُمْ»؟',
            'Why does the nūn of مِنْ take ikhfāʾ when joined to قَبْلِكُمْ?'),
        answer: copy('لأنها نون ساكنة تليها قاف', 'An unvowelled nūn is followed by qāf'),
        alternatives: [copy('لأنها نون مفتوحة تليها قاف', 'A nūn with fatḥah is followed by qāf'),
            copy('لأن القاف آخر الكلمة', 'Qāf comes at the end of the word')],
        why: copy('تأتي القاف في أول «قَبْلِكُمْ» بعد النون الساكنة في آخر «مِنْ» عند الوصل، فتُخفى النون.',
            'When the words are joined, the opening qāf of قَبْلِكُمْ follows the unvowelled nūn at the end of مِنْ, so the nūn takes ikhfāʾ.'),
    }],
    ['2:22:11:tanwin:ف', {
        prompt: copy('متى يظهر الإخفاء على تنوين «مَاءً» في «مَاءً فَأَخْرَجَ»؟',
            'When does the tanwīn in مَاءً فَأَخْرَجَ take ikhfāʾ?'),
        answer: timingOptions.join,
        alternatives: [timingOptions.stop, timingOptions.both],
        why: copy('عند وصل الكلمتين تأتي الفاء بعد التنوين مباشرةً، فيُخفى صوت نون التنوين. وعند الوقف على «مَاءً» ينتهي النطق قبل الفاء.',
            'When the words are joined, fāʾ immediately follows the tanwīn and its nūn sound takes ikhfāʾ. A stop on مَاءً ends before the fāʾ.'),
    }],
    ['2:22:22:within:ت', {
        prompt: copy('إذا وقفت على آخر «وَأَنْتُمْ»، كيف تُقرأ النون قبل التاء؟',
            'If you stop at the end of وَأَنْتُمْ, how is its nūn before tāʾ pronounced?'),
        answer: copy('تُخفى عند التاء', 'It takes ikhfāʾ before tāʾ'),
        alternatives: [copy('تُقرأ ظاهرة عند التاء', 'It is pronounced clearly before tāʾ'), copy('تُدغم في التاء', 'It merges into tāʾ')],
        why: copy('النون والتاء داخل الكلمة نفسها. عند الوقف على آخرها تُقرأ التاء بعد النون، فيبقى الإخفاء.',
            'Nūn and tāʾ are in the same word. The tāʾ is still read after the nūn at a stop on the word, so ikhfāʾ still applies.'),
    }],
    ['2:17:5:tanwin:ف', {
        prompt: copy('ما الصوت الذي يقع عليه الإخفاء عند وصل «نَارًا فَلَمَّا»؟',
            'Which sound takes ikhfāʾ when نَارًا فَلَمَّا is joined?'),
        answer: copy('صوت نون التنوين في «نَارًا»', 'The nūn sound of the tanwīn in نَارًا'),
        alternatives: [copy('صوت الراء في «نَارًا»', 'The rāʾ in نَارًا'), copy('صوت الفاء في «فَلَمَّا»', 'The fāʾ in فَلَمَّا')],
        why: copy('تأتي فاء «فَلَمَّا» بعد تنوين «نَارًا» عند الوصل، فيقع الإخفاء على صوت نون التنوين.',
            'The fāʾ of فَلَمَّا follows the tanwīn of نَارًا when joined. The tanwīn’s nūn sound takes ikhfāʾ.'),
    }],
    ['2:22:8:within:ز', {
        prompt: copy('أين يقع الإخفاء في «وَأَنْزَلَ»؟', 'Where does ikhfāʾ occur in وَأَنْزَلَ?'),
        answer: copy('على النون قبل الزاي', 'On the nūn before zāy'),
        alternatives: [copy('على الزاي قبل اللام', 'On the zāy before lām'), copy('على الهمزة قبل النون', 'On the hamzah before nūn')],
        why: copy('تسبق النون الساكنة الزاي داخل «وَأَنْزَلَ»، فتُخفى النون عند الزاي.',
            'The unvowelled nūn precedes zāy inside وَأَنْزَلَ, so the nūn takes ikhfāʾ.'),
    }],
    ['2:23:2:within:ت', {
        prompt: copy('ما حال النون قبل التاء في «كُنْتُمْ» الأولى بعد «وَإِنْ»؟',
            'What condition does the nūn before tāʾ have in the first كُنْتُمْ, after وَإِنْ?'),
        answer: copy('نون ساكنة', 'Nūn with sukūn'),
        alternatives: [copy('نون مفتوحة', 'Nūn with fatḥah'), copy('نون مكسورة', 'Nūn with kasrah')],
        why: copy('النون في «كُنْتُمْ» ساكنة، وتليها التاء داخل الكلمة، فتُخفى.',
            'The nūn in كُنْتُمْ has sukūn. The following tāʾ is inside the same word and triggers ikhfāʾ.'),
    }],
    ['2:23:19:within:ت', {
        prompt: copy('أيّ نون تليها تاء في المقطع الأخير «إِنْ كُنْتُمْ»؟',
            'In the later phrase إِنْ كُنْتُمْ, which nūn is followed by tāʾ?'),
        answer: copy('نون «كُنْتُمْ»', 'The nūn in كُنْتُمْ'),
        alternatives: [copy('نون «إِنْ»', 'The nūn in إِنْ'), copy('كلتا النونين', 'Both nūn sounds')],
        why: copy('يلي نون «كُنْتُمْ» حرف التاء داخل الكلمة، وتلي نون «إِنْ» كاف «كُنْتُمْ» عند الوصل.',
            'Tāʾ follows the nūn within كُنْتُمْ. When the words are joined, the kāf of كُنْتُمْ follows the nūn of إِنْ.'),
    }],
    ['2:23:1:across:ك', {
        prompt: copy('أيُّ حرف يلي نون «وَإِنْ» في أوّل الآية عند وصلها بـ«كُنْتُمْ»؟',
            'Which letter follows the nūn of وَإِنْ when it is joined to كُنْتُمْ at the start of the verse?'),
        answer: copy('الكاف من «كُنْتُمْ»', 'The kāf in كُنْتُمْ'),
        alternatives: [copy('التاء من «كُنْتُمْ»', 'The tāʾ in كُنْتُمْ'), copy('الميم من «كُنْتُمْ»', 'The mīm in كُنْتُمْ')],
        why: copy('عند الوصل تلي الكافُ النونَ الساكنة في آخر «وَإِنْ» مباشرةً، فتُخفى تلك النون.',
            'When the words are joined, kāf immediately follows the unvowelled nūn at the end of وَإِنْ. That nūn takes ikhfāʾ.'),
    }],
    ['2:23:15:across:د', {
        prompt: copy('أين يقع الإخفاء عند وصل «مِنْ دُونِ»؟', 'Where does ikhfāʾ occur when مِنْ دُونِ is joined?'),
        answer: copy('على النون في آخر «مِنْ»', 'On the final nūn of مِنْ'),
        alternatives: [copy('على الدال في أوّل «دُونِ»', 'On the opening dāl of دُونِ'),
            copy('على النون في آخر «دُونِ»', 'On the final nūn of دُونِ')],
        why: copy('تأتي دال «دُونِ» بعد النون الساكنة في آخر «مِنْ» عند الوصل. النون هي التي تُخفى.',
            'The dāl of دُونِ follows the unvowelled nūn at the end of مِنْ when joined. That nūn takes ikhfāʾ.'),
    }],
    ['2:23:18:across:ك', {
        prompt: copy('في المقطع الأخير «إِنْ كُنْتُمْ»، أيّ نون تُخفى عند الكاف؟',
            'In the later phrase إِنْ كُنْتُمْ, which nūn takes ikhfāʾ before kāf?'),
        answer: copy('نون «إِنْ»', 'The nūn in إِنْ'),
        alternatives: [copy('نون «كُنْتُمْ»', 'The nūn in كُنْتُمْ'), copy('كلتا النونين', 'Both nūn sounds')],
        why: copy('كاف «كُنْتُمْ» تأتي بعد نون «إِنْ» مباشرةً عند الوصل. ونون «كُنْتُمْ» يليها حرف التاء داخل الكلمة.',
            'The kāf of كُنْتُمْ immediately follows the nūn in إِنْ when joined. Within كُنْتُمْ itself, tāʾ follows the nūn.'),
    }],
    ['2:24:4:across:ت', {
        prompt: copy('متى تُخفى نون «وَلَنْ» عند تاء «تَفْعَلُوا»؟',
            'When does the nūn of وَلَنْ take ikhfāʾ before the tāʾ of تَفْعَلُوا?'),
        answer: timingOptions.join,
        alternatives: [timingOptions.stop, timingOptions.both],
        why: copy('التاء أول «تَفْعَلُوا». تتصل بالنون الساكنة في آخر «وَلَنْ» عند وصل الكلمتين فيقع الإخفاء.',
            'Tāʾ begins تَفْعَلُوا. It follows the unvowelled nūn at the end of وَلَنْ when the words are joined, triggering ikhfāʾ.'),
    }],
    ['2:18:3:tanwin:ف', {
        prompt: copy('أيُّ حرف يلي تنوين «عُمْيٌ» عند وصلها بـ«فَهُمْ»؟',
            'Which letter follows the tanwīn in عُمْيٌ when joined to فَهُمْ?'),
        answer: copy('الفاء من «فَهُمْ»', 'The fāʾ in فَهُمْ'),
        alternatives: [copy('الهاء من «فَهُمْ»', 'The hāʾ in فَهُمْ'), copy('الميم من «فَهُمْ»', 'The mīm in فَهُمْ')],
        why: copy('الفاء أول «فَهُمْ». عند الوصل تأتي بعد تنوين «عُمْيٌ» مباشرةً، فتُخفى نون التنوين.',
            'Fāʾ begins فَهُمْ. When joined, it immediately follows the tanwīn in عُمْيٌ, so the tanwīn’s nūn sound takes ikhfāʾ.'),
    }],
    ['2:20:24:tanwin:ق', {
        prompt: copy('أيّ حرف يسبّب إخفاء تنوين «شَيْءٍ» عند وصلها بـ«قَدِيرٌ»؟',
            'Which letter triggers ikhfāʾ on the tanwīn in شَيْءٍ when joined to قَدِيرٌ?'),
        answer: copy('القاف في أوّل «قَدِيرٌ»', 'The opening qāf of قَدِيرٌ'),
        alternatives: [copy('الدال في «قَدِيرٌ»', 'The dāl in قَدِيرٌ'), copy('الراء في آخر «قَدِيرٌ»', 'The final rāʾ of قَدِيرٌ')],
        why: copy('عند وصل «شَيْءٍ» بـ«قَدِيرٌ» تلي القافُ التنوينَ مباشرةً، فيقع الإخفاء على صوت نون التنوين.',
            'When شَيْءٍ and قَدِيرٌ are joined, qāf immediately follows the tanwīn, and its nūn sound takes ikhfāʾ.'),
    }],
];

const questionsByPage: Readonly<Partial<Record<number, readonly AuthoredQuestion[]>>> = {
    4: pageFourQuestions,
    6: [
        ['2:36:19:tanwin:ف', {
            prompt: copy('متى يقع الإخفاء بين تنوين «حِينٍ» في آخر الآية ٣٦ وفاء «فَتَلَقَّىٰ» في أول الآية ٣٧؟',
                'When does the tanwīn in حِينٍ at the end of verse 36 take ikhfāʾ before the fāʾ of فَتَلَقَّىٰ in verse 37?'),
            answer: verseTiming.join,
            alternatives: [verseTiming.stop, verseTiming.both],
            why: copy('عند وصل الآية ٣٦ بالآية ٣٧ تأتي الفاء بعد تنوين «حِينٍ»، فيُخفى صوت نون التنوين. وعند الوقف بالسكون يسقط التنوين.',
                'Joining verses 36 and 37 brings fāʾ right after the tanwīn of حِينٍ. The tanwīn’s nūn sound takes ikhfāʾ. At a sukūn stop, the tanwīn drops.'),
        }],
        ['2:31:13:across:ك', {
            prompt: copy('أيُّ حرف يلي نون «إِنْ» عند وصلها بـ«كُنْتُمْ» في «إِنْ كُنْتُمْ صَادِقِينَ»؟',
                'Which letter follows the nūn of إِنْ when joined to كُنْتُمْ in إِنْ كُنْتُمْ صَادِقِينَ?'),
            answer: copy('الكاف من «كُنْتُمْ»', 'The kāf in كُنْتُمْ'),
            alternatives: [copy('التاء من «كُنْتُمْ»', 'The tāʾ in كُنْتُمْ'), copy('الميم من «كُنْتُمْ»', 'The mīm in كُنْتُمْ')],
            why: copy('تبدأ «كُنْتُمْ» بالكاف. وعند الوصل تأتي بعد نون «إِنْ» الساكنة مباشرةً، فتُخفى تلك النون.',
                'When the words are joined, the opening kāf of كُنْتُمْ immediately follows the unvowelled nūn in إِنْ. That nūn takes ikhfāʾ.'),
        }],
        ['2:32:10:within:ت', {
            prompt: copy('أين يقع الإخفاء في «أَنْتَ» التي تسبق «الْعَلِيمُ»؟',
                'Where does ikhfāʾ occur inside أَنْتَ before الْعَلِيمُ?'),
            answer: copy('على النون قبل التاء', 'On the nūn before tāʾ'),
            alternatives: [copy('على الهمزة قبل النون', 'On the hamzah before nūn'), copy('على التاء في آخر الكلمة', 'On the final tāʾ')],
            why: copy('تلي التاء النونَ الساكنة داخل «أَنْتَ»، فتُخفى النون عند التاء.',
                'Tāʾ follows the unvowelled nūn inside أَنْتَ, so the nūn takes ikhfāʾ.'),
        }],
        ['2:30:6:tanwin:ف', {
            prompt: copy('أيُّ صوت يُخفى عند وصل «جَاعِلٌ فِي»؟', 'Which sound takes ikhfāʾ when جَاعِلٌ فِي is joined?'),
            answer: copy('صوت نون التنوين في «جَاعِلٌ»', 'The nūn sound of the tanwīn in جَاعِلٌ'),
            alternatives: [copy('صوت اللام في «جَاعِلٌ»', 'The lām in جَاعِلٌ'), copy('صوت الفاء في «فِي»', 'The fāʾ of فِي')],
            why: copy('الفاء أول «فِي». عند الوصل تلي تنوين «جَاعِلٌ»، فيقع الإخفاء على صوت نون التنوين.',
                'Fāʾ begins فِي. When joined, it follows the tanwīn in جَاعِلٌ, so the tanwīn’s nūn sound takes ikhfāʾ.'),
        }],
        ['2:33:21:within:ت', {
            prompt: copy('لماذا تُخفى النون في «كُنْتُمْ» من «وَمَا كُنْتُمْ تَكْتُمُونَ»؟',
                'Why does the nūn of كُنْتُمْ take ikhfāʾ in وَمَا كُنْتُمْ تَكْتُمُونَ?'),
            answer: copy('لأنها نون ساكنة تليها تاء داخل الكلمة', 'An unvowelled nūn is followed by tāʾ in the same word'),
            alternatives: [copy('لأن أول «كُنْتُمْ» كاف', 'كُنْتُمْ starts with kāf'),
                copy('لأن التاء أول «تَكْتُمُونَ»', 'تَكْتُمُونَ starts with tāʾ')],
            why: copy('تلي التاء النونَ الساكنة مباشرةً داخل «كُنْتُمْ». فيقع الإخفاء داخل الكلمة.',
                'Tāʾ comes immediately after the unvowelled nūn inside كُنْتُمْ. This is where ikhfāʾ occurs.'),
        }],
        ['2:30:9:tanwin:ق', {
            prompt: copy('أيُّ حرف يأتي بعد تنوين «خَلِيفَةً» عند وصلها بـ«قَالُوا»؟',
                'Which letter follows the tanwīn of خَلِيفَةً when joined to قَالُوا?'),
            answer: copy('القاف في أوّل «قَالُوا»', 'The opening qāf of قَالُوا'),
            alternatives: [copy('اللام في «قَالُوا»', 'The lām in قَالُوا'), copy('الواو في «قَالُوا»', 'The wāw in قَالُوا')],
            why: copy('عند وصل «خَلِيفَةً» بـ«قَالُوا» تأتي القاف بعد التنوين مباشرةً، فيُخفى صوت نون التنوين.',
                'When خَلِيفَةً is joined to قَالُوا, qāf immediately follows the tanwīn. The tanwīn’s nūn sound takes ikhfāʾ.'),
        }],
        ['2:31:14:within:ت', {
            prompt: copy('أيُّ حرف يلي النون الساكنة داخل «كُنْتُمْ» التي قبل «صَادِقِينَ»؟',
                'Which letter follows the unvowelled nūn inside كُنْتُمْ before صَادِقِينَ?'),
            answer: copy('التاء', 'Tāʾ'),
            alternatives: [copy('الكاف', 'Kāf'), copy('الميم', 'Mīm')],
            why: copy('في «كُنْتُمْ» تلي التاءُ النونَ الساكنة داخل الكلمة، فتُخفى النون.',
                'The tāʾ follows the unvowelled nūn inside كُنْتُمْ, so this nūn takes ikhfāʾ.'),
        }],
        ['2:35:4:within:ت', {
            prompt: copy('أيُّ حرف يسبّب إخفاء النون في «أَنْتَ» من «أَنْتَ وَزَوْجُكَ»؟',
                'Which letter triggers ikhfāʾ on the nūn of أَنْتَ in أَنْتَ وَزَوْجُكَ?'),
            answer: copy('التاء التي تلي النون داخل «أَنْتَ»', 'The tāʾ after nūn within أَنْتَ'),
            alternatives: [copy('الواو في أول «وَزَوْجُكَ»', 'The opening wāw of وَزَوْجُكَ'),
                copy('الهمزة قبل النون في «أَنْتَ»', 'The hamzah before nūn in أَنْتَ')],
            why: copy('تأتي التاء بعد النون الساكنة مباشرةً داخل «أَنْتَ»، فيقع الإخفاء عند التاء.',
                'Tāʾ immediately follows the unvowelled nūn inside أَنْتَ, so that nūn takes ikhfāʾ.'),
        }],
        ['2:37:5:tanwin:ف', {
            prompt: copy('ما سبب الإخفاء عند وصل «كَلِمَاتٍ فَتَابَ»؟', 'What triggers ikhfāʾ when كَلِمَاتٍ فَتَابَ is joined?'),
            answer: copy('تنوين تليه فاء', 'Tanwīn followed by fāʾ'),
            alternatives: [copy('تنوين تليه تاء', 'Tanwīn followed by tāʾ'), copy('تاء تليها ألف', 'Tāʾ followed by alif')],
            why: copy('عند الوصل تلي فاء «فَتَابَ» تنوين «كَلِمَاتٍ» مباشرةً، فيُخفى صوت نون التنوين.',
                'In connected reading, the fāʾ in فَتَابَ comes right after the tanwīn in كَلِمَاتٍ. The tanwīn’s nūn sound takes ikhfāʾ.'),
        }],
    ],
    27: [
        ['2:181:14:tanwin:ف', {
            prompt: copy('متى يقع الإخفاء بين تنوين «عَلِيمٌ» في آخر الآية ١٨١ وفاء «فَمَنْ» في أول الآية ١٨٢؟',
                'When does the tanwīn in عَلِيمٌ at the end of verse 181 take ikhfāʾ before the fāʾ of فَمَنْ in verse 182?'),
            answer: verseTiming.join,
            alternatives: [verseTiming.stop, verseTiming.both],
            why: copy('عند وصل الآية ١٨١ بالآية ١٨٢ يلي تنوين «عَلِيمٌ» حرفُ الفاء في «فَمَنْ»، فيُخفى صوت نون التنوين. وعند الوقف بالسكون يسقط التنوين.',
                'Joining verses 181 and 182 brings the fāʾ of فَمَنْ immediately after the tanwīn of عَلِيمٌ. Its nūn sound takes ikhfāʾ. At a sukūn stop, the tanwīn drops.'),
        }],
        ['2:178:13:within:ث', {
            prompt: copy('أيُّ حرف يلي النون الساكنة في «وَالْأُنْثَىٰ»؟',
                'Which letter follows the unvowelled nūn in وَالْأُنْثَىٰ?'),
            answer: copy('الثاء', 'Thāʾ'),
            alternatives: [copy('اللام', 'Lām'), copy('الهمزة', 'Hamzah')],
            why: copy('الثاء بعد النون الساكنة مباشرةً داخل «وَالْأُنْثَىٰ»، فتُخفى النون عند الثاء.',
                'Thāʾ immediately follows the unvowelled nūn within وَالْأُنْثَىٰ, so the nūn takes ikhfāʾ.'),
        }],
        ['2:177:3:across:ت', {
            prompt: copy('أين يقع الإخفاء عند وصل «أَنْ تُوَلُّوا»؟', 'Where does ikhfāʾ occur when أَنْ تُوَلُّوا is joined?'),
            answer: copy('على نون «أَنْ»', 'On the nūn of أَنْ'),
            alternatives: [copy('على تاء «تُوَلُّوا»', 'On the tāʾ of تُوَلُّوا'), copy('على لام «تُوَلُّوا»', 'On the lām in تُوَلُّوا')],
            why: copy('التاء أول «تُوَلُّوا». عند الوصل تأتي بعد النون الساكنة في «أَنْ»، فتُخفى النون.',
                'Tāʾ begins تُوَلُّوا. It comes after the unvowelled nūn of أَنْ in connected reading, so the nūn takes ikhfāʾ.'),
        }],
        ['2:178:25:tanwin:ذ', {
            prompt: copy('أيُّ حرف يسبّب إخفاء تنوين «بِإِحْسَانٍ» عند وصلها بـ«ذَٰلِكَ»؟',
                'Which letter triggers ikhfāʾ on the tanwīn of بِإِحْسَانٍ when joined to ذَٰلِكَ?'),
            answer: copy('الذال في أوّل «ذَٰلِكَ»', 'The opening dhāl of ذَٰلِكَ'),
            alternatives: [copy('اللام في «ذَٰلِكَ»', 'The lām in ذَٰلِكَ'), copy('الكاف في آخر «ذَٰلِكَ»', 'The final kāf of ذَٰلِكَ')],
            why: copy('عند الوصل تأتي الذال في أوّل «ذَٰلِكَ» بعد تنوين «بِإِحْسَانٍ»، فيُخفى صوت نون التنوين.',
                'When joined, the opening dhāl of ذَٰلِكَ follows the tanwīn of بِإِحْسَانٍ. The tanwīn’s nūn sound takes ikhfāʾ.'),
        }],
        ['2:180:7:across:ت', {
            prompt: copy('كيف تُقرأ نون «إِنْ» عند وصلها بـ«تَرَكَ»؟', 'How is the nūn of إِنْ read when joined to تَرَكَ?'),
            answer: copy('تُخفى عند التاء مع الغنّة', 'It takes ikhfāʾ with ghunnah before tāʾ'),
            alternatives: [copy('تُقرأ ظاهرة عند التاء', 'It is pronounced clearly before tāʾ'), copy('تُدغم في التاء', 'It merges into tāʾ')],
            why: copy('تلي التاءُ النونَ الساكنة مباشرةً عند وصل «إِنْ» بـ«تَرَكَ»، فتُخفى النون عند التاء.',
                'When إِنْ is joined to تَرَكَ, tāʾ immediately follows unvowelled nūn. The nūn takes ikhfāʾ.'),
        }],
        ['2:178:14:within:ث', {
            prompt: copy('متى تُخفى النون الساكنة في «بِالْأُنْثَىٰ»؟', 'When does the unvowelled nūn take ikhfāʾ inside بِالْأُنْثَىٰ?'),
            answer: withinTiming.both,
            alternatives: [withinTiming.join, withinTiming.stop],
            why: copy('تأتي الثاء بعد النون داخل «بِالْأُنْثَىٰ»، لذلك يبقى الإخفاء عند الوصل وعند الوقف على آخر الكلمة.',
                'Thāʾ comes after nūn within بِالْأُنْثَىٰ. Ikhfāʾ applies both when joining and at a stop at the end of the word.'),
        }],
        ['2:178:20:tanwin:ف', {
            prompt: copy('أيُّ صوت يُخفى عند وصل «شَيْءٌ فَاتِّبَاعٌ»؟', 'Which sound takes ikhfāʾ when شَيْءٌ فَاتِّبَاعٌ is joined?'),
            answer: copy('صوت نون تنوين «شَيْءٌ»', 'The nūn sound of the tanwīn in شَيْءٌ'),
            alternatives: [copy('صوت الهمزة في «شَيْءٌ»', 'The hamzah in شَيْءٌ'), copy('صوت الفاء في «فَاتِّبَاعٌ»', 'The fāʾ in فَاتِّبَاعٌ')],
            why: copy('عند وصل الكلمتين تأتي الفاء بعد تنوين «شَيْءٌ»، فيقع الإخفاء على صوت نون التنوين.',
                'When the words are joined, fāʾ follows the tanwīn in شَيْءٌ. Its nūn sound takes ikhfāʾ.'),
        }],
        ['2:178:30:tanwin:ف', {
            prompt: copy('أيُّ حرف يلي تنوين «وَرَحْمَةٌ» عند وصلها بـ«فَمَنِ»؟',
                'Which letter follows the tanwīn of وَرَحْمَةٌ when joined to فَمَنِ?'),
            answer: copy('الفاء في «فَمَنِ»', 'The fāʾ in فَمَنِ'),
            alternatives: [copy('الميم في «فَمَنِ»', 'The mīm in فَمَنِ'), copy('النون في «فَمَنِ»', 'The nūn in فَمَنِ')],
            why: copy('الفاء في أول «فَمَنِ». عند الوصل تلي تنوين «وَرَحْمَةٌ»، فيُخفى صوت نون التنوين.',
                'Fāʾ begins فَمَنِ. It follows the tanwīn in وَرَحْمَةٌ when joined, so the tanwīn’s nūn sound takes ikhfāʾ.'),
        }],
    ],
    602: [
        ['106:4:3:across:ج', {
            prompt: copy('أيُّ حرف يلي نون «مِنْ» عند وصلها بـ«جُوعٍ»؟',
                'Which letter follows the nūn of مِنْ when joined to جُوعٍ?'),
            answer: copy('الجيم', 'Jīm'),
            alternatives: [copy('الواو', 'Wāw'), copy('العين', 'ʿAyn')],
            why: copy('تأتي الجيم أول «جُوعٍ». عند وصل «مِنْ جُوعٍ» تلي النون الساكنة مباشرةً، فتُخفى النون عند الجيم.',
                'Jīm begins جُوعٍ. When مِنْ جُوعٍ is joined, jīm immediately follows the unvowelled nūn, so the nūn takes ikhfāʾ.'),
        }],
        ['107:5:3:across:ص', {
            prompt: copy('لماذا تُخفى نون «عَنْ» عند وصلها بـ«صَلَاتِهِمْ»؟',
                'Why does the nūn of عَنْ take ikhfāʾ when joined to صَلَاتِهِمْ?'),
            answer: copy('لأنها نون ساكنة يليها حرف الصاد', 'An unvowelled nūn is followed by ṣād'),
            alternatives: [copy('لأنها نون ساكنة تليها لام', 'An unvowelled nūn is followed by lām'),
                copy('لأنها نون متحرّكة يليها حرف الصاد', 'A vowelled nūn is followed by ṣād')],
            why: copy('عند الوصل تأتي الصاد في أول «صَلَاتِهِمْ» بعد النون الساكنة في آخر «عَنْ»، فتُخفى النون عند الصاد.',
                'When the words are joined, the opening ṣād in صَلَاتِهِمْ follows the unvowelled nūn at the end of عَنْ. The nūn takes ikhfāʾ.'),
        }],
    ],
};

// These opening-letter names require explicit context, including the two
// different nūn sounds in the single QCF slot of 42:2.
// https://quranpedia.net/book-attachment/20821/78803#page=87
// https://quran.com/19/1 · https://quran.com/27/1 · https://quran.com/42/2
const openingLetterQuestions: Readonly<Partial<Record<string, QuestionText>>> = {
    '19:1:1:ayn:ص': {
        prompt: copy('في «كهيعص»، أيُّ حرف يلي النون الساكنة في نطق اسم «عَيْنْ»؟',
            'In Kāf Hā Yā ʿAyn Ṣād, which letter follows the unvowelled nūn in the name ʿayn?'),
        answer: copy('الصاد', 'Ṣād'),
        alternatives: [copy('الياء', 'Yāʾ'), copy('الكاف', 'Kāf')],
        why: copy('ينتهي اسم «عَيْنْ» بنون ساكنة. عند وصل أسماء الحروف تليها الصاد في «صَادْ»، فتُخفى النون مع الغنّة.',
            'The name ʿayn ends in unvowelled nūn. When the names are joined, the opening ṣād of Ṣād follows it, so the nūn takes ikhfāʾ with ghunnah.'),
    },
    '27:1:1:sin-join:ت': {
        prompt: copy('عند وصل «طسٓ» بـ«تِلْكَ»، أيُّ حرف يلي النون الساكنة في نطق اسم «سِينْ»؟',
            'When Ṭā Sīn is joined to تِلْكَ, which letter follows the unvowelled nūn in the name sīn?'),
        answer: copy('التاء في أول «تِلْكَ»', 'The opening tāʾ in تِلْكَ'),
        alternatives: [copy('اللام في «تِلْكَ»', 'The lām in تِلْكَ'), copy('الكاف في آخر «تِلْكَ»', 'The final kāf in تِلْكَ')],
        why: copy('عند الوصل تلي تاء «تِلْكَ» النون الساكنة في آخر نطق «سِينْ»، فتُخفى النون مع الغنّة.',
            'When joining, the tāʾ of تِلْكَ immediately follows the unvowelled nūn at the end of sīn, so the nūn takes ikhfāʾ with ghunnah.'),
    },
    '42:2:1:ayn:س': {
        prompt: copy('في «عسق»، ما الحرف الذي يلي النون الساكنة في نطق اسم «عَيْنْ»؟',
            'In ʿAyn Sīn Qāf, which letter follows the unvowelled nūn in the name ʿayn?'),
        answer: copy('السين', 'Sīn'),
        alternatives: [copy('القاف', 'Qāf'), copy('العين', 'ʿAyn')],
        why: copy('عند وصل «عَيْنْ» بـ«سِينْ» تلي السينُ نونَ «عَيْنْ» الساكنة، فتُخفى هذه النون مع الغنّة.',
            'When ʿAyn and Sīn are joined, sīn comes after the unvowelled nūn at the end of ʿayn. This nūn takes ikhfāʾ with ghunnah.'),
    },
    '42:2:1:sin:ق': {
        prompt: copy('في «عسق»، أيُّ حرف يسبّب إخفاء النون في نطق اسم «سِينْ»؟',
            'In ʿAyn Sīn Qāf, which letter triggers ikhfāʾ on the nūn in the name sīn?'),
        answer: copy('القاف', 'Qāf'),
        alternatives: [copy('السين', 'Sīn'), copy('العين', 'ʿAyn')],
        why: copy('عند وصل «سِينْ» بـ«قَافْ» تلي القافُ نونَ «سِينْ» الساكنة، فتُخفى هذه النون مع الغنّة.',
            'When Sīn and Qāf are joined, qāf comes after the unvowelled nūn at the end of sīn. This nūn takes ikhfāʾ with ghunnah.'),
    },
};

const arabicQuiz = tajweedLearningText('ar').quiz;
const englishQuiz = tajweedLearningText('en').quiz;
type OrdinaryKind = keyof typeof arabicQuiz.reason;
type Trigger = IkhfaPageWitness['trigger'];

function letterName(letter: Trigger) {
    return copy(arabicQuiz.letters[letter], englishQuiz.letters[letter]);
}

function letterAlternatives(trigger: Trigger): readonly [Localized, Localized] {
    const index = ikhfaLetters.indexOf(trigger);
    return [letterName(ikhfaLetters[(index + 3) % ikhfaLetters.length]),
        letterName(ikhfaLetters[(index + 8) % ikhfaLetters.length])];
}

const triggerPrompts = {
    within: copy('أيُّ حرف يلي النون الساكنة مباشرةً داخل الكلمة المحدّدة؟',
        'Which letter immediately follows the unvowelled nūn inside the marked word?'),
    across: copy('أيُّ حرف يلي النون الساكنة في آخر الكلمة المحدّدة عند الوصل؟',
        'Which letter follows the unvowelled nūn at the end of the marked word when joining?'),
    tanwin: copy('أيُّ حرف يأتي بعد تنوين الكلمة المحدّدة عند الوصل؟',
        'Which letter follows the tanwīn of the marked word when joining?'),
} satisfies Record<OrdinaryKind, Localized>;

const sounds = {
    noon: copy('النون الساكنة المكتوبة', 'The written unvowelled nūn'),
    tanwin: copy('صوت نون التنوين', 'The nūn sound of tanwīn'),
    trigger: copy('الحرف الذي يلي النون أو التنوين', 'The letter following the nūn or tanwīn'),
};

// General rules and the contrast between nūn sākinah and tanwīn:
// https://tajweed.quranpedia.net/lessons/show/content/23
function ordinaryQuestion(kind: OrdinaryKind, trigger: Trigger, index: number): QuestionText {
    const letter = letterName(trigger);
    const within = kind === 'within';
    const tanwin = kind === 'tanwin';
    const why = copy(arabicQuiz.reason[kind](letter.ar), englishQuiz.reason[kind](letter.en));
    switch (index) {
        case 1:
            return {
                prompt: within
                    ? copy('ما سبب إخفاء النون داخل الكلمة المحدّدة؟', 'Why does the nūn inside the marked word take ikhfāʾ?')
                    : copy('ما سبب الإخفاء في آخر الكلمة المحدّدة عند الوصل؟',
                        'Why does ikhfāʾ occur at the end of the marked word when joining?'),
                answer: tanwin
                    ? copy(`تنوين يليه حرف ${letter.ar}`, `Tanwīn followed by ${letter.en}`)
                    : copy(`نون ساكنة يليها حرف ${letter.ar}`, `Unvowelled nūn followed by ${letter.en}`),
                alternatives: [
                    copy(`نون مشدّدة يليها حرف ${letter.ar}`, `Doubled nūn followed by ${letter.en}`),
                    copy(`ميم ساكنة يليها حرف ${letter.ar}`, `Unvowelled mīm followed by ${letter.en}`),
                ],
                why,
            };
        case 2:
            return {
                prompt: within
                    ? copy('أيُّ صوت يقع عليه الإخفاء داخل الكلمة المحدّدة؟', 'Which sound takes ikhfāʾ inside the marked word?')
                    : copy('أيُّ صوت يُخفى في آخر الكلمة المحدّدة عند الوصل؟',
                        'Which sound takes ikhfāʾ at the end of the marked word when joining?'),
                answer: tanwin ? sounds.tanwin : sounds.noon,
                alternatives: [tanwin ? sounds.noon : sounds.tanwin, sounds.trigger],
                why,
            };
        case 3:
            return within ? {
                prompt: copy('كيف تُقرأ النون الساكنة قبل الحرف الذي يليها داخل الكلمة المحدّدة؟',
                    'How is the unvowelled nūn read before the letter that follows it inside the marked word?'),
                answer: copy('تُخفى مع الغنّة', 'With ikhfāʾ and ghunnah'),
                alternatives: [copy('تُقرأ ظاهرة', 'With clear pronunciation'), copy('تُدغم في الحرف التالي', 'Merged into the next letter')],
                why,
            } : {
                prompt: copy('في أيّ قراءة يُسمع الإخفاء في نهاية الكلمة المحدّدة؟',
                    'In which reading does ikhfāʾ occur at the end of the marked word?'),
                answer: copy('عند وصلها بالكلمة التالية', 'When joining the marked word to the next word'),
                alternatives: [copy('عند بدء القراءة بالكلمة التالية وحدها', 'When starting with the next word alone'),
                    copy('بعد نطق الكلمة التالية كاملةً', 'After finishing the next word')],
                why,
            };
        case 4:
            return {
                prompt: within
                    ? copy('أين يأتي الحرف المسبّب للإخفاء بالنسبة إلى النون داخل الكلمة؟',
                        'Where is the triggering letter in relation to the nūn inside the marked word?')
                    : copy('أين يأتي الحرف المسبّب للإخفاء عند وصل الكلمة المحدّدة؟',
                        'Where is the triggering letter when the marked word is joined to the next word?'),
                answer: within
                    ? copy('بعد النون داخل الكلمة نفسها', 'After the nūn within the same word')
                    : copy('في أول الكلمة التالية', 'At the beginning of the next word'),
                alternatives: within
                    ? [copy('قبل النون داخل الكلمة نفسها', 'Before the nūn within the same word'),
                        copy('في أول الكلمة التالية', 'At the beginning of the next word')]
                    : [copy('في أول الكلمة المحدّدة', 'At the beginning of the marked word'),
                        copy('في آخر الكلمة التالية', 'At the end of the next word')],
                why,
            };
        default:
            return { prompt: triggerPrompts[kind], answer: letter, alternatives: letterAlternatives(trigger), why };
    }
}

function acrossVersesQuestion(
    witness: IkhfaPageWitness,
    following: NonNullable<IkhfaPageWitness['following']>,
    index: number,
): QuestionText {
    const [surah, first] = witness.passage.verse.split(':').map(Number);
    const surahName = SURAHS[surah - 1].name;
    const next = Number(following.verse.split(':')[1]);
    const firstAr = first.toLocaleString('ar-EG');
    const nextAr = next.toLocaleString('ar-EG');
    const letter = letterName(witness.trigger);
    const tanwin = witness.kind === 'tanwin';
    const soundAr = tanwin ? 'صوت نون التنوين' : 'النون الساكنة';
    const soundEn = tanwin ? 'the nūn sound of the tanwīn' : 'the unvowelled nūn';
    const why = copy(
        `عند وصل الآية ${firstAr} بالآية ${nextAr} يلي حرف ${letter.ar} ${soundAr} في آخر الآية الأولى، فيقع الإخفاء. وعند الوقف على آخر الآية الأولى ينتهي النطق قبل ذلك الحرف.`,
        `When verses ${first} and ${next} are joined, ${letter.en} follows ${soundEn} at the end of the first verse. Ikhfāʾ applies there. A stop at that verse end finishes before the triggering letter.`,
    );
    if (index % 2 === 0) {
        return {
            prompt: copy(`متى يُخفى ${soundAr} بين الآيتين ${firstAr} و${nextAr} من سورة ${surahName}؟`,
                `When does ${soundEn} take ikhfāʾ in the passage from Qur’an ${surah}:${first}–${next}?`),
            answer: verseTiming.join,
            alternatives: [verseTiming.stop, verseTiming.both],
            why,
        };
    }
    return {
        prompt: copy(`أيُّ حرف يلي ${soundAr} عند وصل الآية ${firstAr} بالآية ${nextAr} من سورة ${surahName}؟`,
            `Which letter follows ${soundEn} when joining Qur’an ${surah}:${first} to ${surah}:${next}?`),
        answer: letter,
        alternatives: letterAlternatives(witness.trigger),
        why,
    };
}

const correctPositions = [1, 2, 0, 2, 1] as const;
const focusReference = ({ passage }: IkhfaPageWitness) => `${passage.verse}:${passage.focus[0]}`;
const witnessReference = (witness: IkhfaPageWitness) => `${focusReference(witness)}:${witness.kind}:${witness.trigger}`;

function addOptions(witness: IkhfaPageWitness, { prompt, answer, alternatives: [first, second], why }: QuestionText,
    index: number): IkhfaPagePracticeQuestion {
    const { passage, following } = witness;
    const correct = correctPositions[index];
    const options: LessonQuestion['options'] = correct === 0 ? [answer, first, second]
        : correct === 1 ? [first, answer, second] : [first, second, answer];
    return { passage, prompt, options, correct, why, ...(following ? { following } : {}) };
}

function category(witness: IkhfaPageWitness) {
    if (witness.following) return witness.following.page === witness.passage.page ? 'acrossVerses' : 'acrossPages';
    return Object.hasOwn(openingLetterQuestions, witnessReference(witness)) ? 'openingLetters' : witness.kind;
}

function chooseWitnesses(witnesses: readonly IkhfaPageWitness[]) {
    const chosen = new Set<IkhfaPageWitness>();
    const usedFocus = new Set<string>();
    const categories = ['acrossPages', 'acrossVerses', 'openingLetters', 'within', 'across', 'tanwin'];
    const select = (witness: IkhfaPageWitness) => {
        chosen.add(witness);
        usedFocus.add(focusReference(witness));
    };
    for (const kind of categories) {
        const witness = witnesses.find(witness => category(witness) === kind && !usedFocus.has(focusReference(witness)));
        if (witness) select(witness);
        if (chosen.size === correctPositions.length) return [...chosen];
    }
    for (const witness of witnesses) {
        if (!usedFocus.has(focusReference(witness))) select(witness);
        if (chosen.size === correctPositions.length) return [...chosen];
    }
    // Separate cases sometimes share a QCF slot. Their prompts identify the
    // sound within the slot, including ʿayn and sīn in the same opening.
    for (const witness of witnesses) {
        chosen.add(witness);
        if (chosen.size === correctPositions.length) break;
    }
    return [...chosen];
}

export function buildIkhfaPagePracticeQuestions(
    groups: readonly (readonly IkhfaPageWitness[])[],
    language?: AlternateTajweedLanguage,
): IkhfaPagePracticeQuestion[] {
    const witnesses = groups.flat();
    const page = witnesses[0]?.passage.page;
    if (page === undefined) return [];

    const visible = new Map<string, IkhfaPageWitness>();
    for (const witness of witnesses) {
        if (witness.passage.page === page) visible.set(witnessReference(witness), witness);
    }

    if (language) {
        const practice = tajweedPagePracticeText(language);
        const texts = {
            ar: tajweedLearningText('ar'), en: tajweedLearningText('en'),
            [language]: tajweedLearningText(language),
        };
        const phrase = (read: (text: typeof texts.ar) => string): Localized => ({
            ar: read(texts.ar), en: read(texts.en), [language]: read(texts[language]),
        });
        return chooseWitnesses([...visible.values()]).map((witness, index) => {
            const { trigger, kind, following } = witness;
            const why = phrase(text => ikhfaWitnessExplanation(witness, text));
            if (following || (kind === 'tanwin' && index % 2 === 1)) {
                return addOptions(witness, {
                    prompt: practice.timing,
                    answer: practice.timingOptions[0],
                    alternatives: [practice.timingOptions[1], practice.timingOptions[2]],
                    why,
                }, index);
            }
            if ((kind === 'within' || kind === 'across') && index % 2 === 1) {
                const answer = kind === 'within' ? 0 : 1;
                return addOptions(witness, {
                    prompt: phrase(text => text.quiz.pattern),
                    answer: phrase(text => text.quiz.patternOptions[answer]),
                    alternatives: [
                        phrase(text => text.quiz.patternOptions[1 - answer]), phrase(text => text.quiz.patternOptions[2]),
                    ],
                    why,
                }, index);
            }
            const letterIndex = ikhfaLetters.indexOf(trigger);
            return addOptions(witness, {
                prompt: phrase(text => text.quiz.trigger),
                answer: phrase(text => text.quiz.letters[trigger]),
                alternatives: [
                    phrase(text => text.quiz.letters[ikhfaLetters[(letterIndex + 3) % ikhfaLetters.length]]),
                    phrase(text => text.quiz.letters[ikhfaLetters[(letterIndex + 8) % ikhfaLetters.length]]),
                ],
                why,
            }, index);
        });
    }

    const selected: IkhfaPagePracticeQuestion[] = [];
    const authored = questionsByPage[page];
    if (authored) {
        for (const [reference, text] of authored) {
            const witness = visible.get(reference);
            if (witness) selected.push(addOptions(witness, text, selected.length));
            if (selected.length === correctPositions.length) break;
        }
        return selected;
    }

    for (const witness of chooseWitnesses([...visible.values()])) {
        const index = selected.length;
        const opening = openingLetterQuestions[witnessReference(witness)];
        const { kind, trigger, following } = witness;
        const text = opening ?? (following ? acrossVersesQuestion(witness, following, index)
            : kind === 'within' || kind === 'across' || kind === 'tanwin' ? ordinaryQuestion(kind, trigger, index)
            : undefined);
        if (text) selected.push(addOptions(witness, text, index));
    }
    return selected;
}
