import type { LessonPassage, LessonQuestion, Localized, TajweedRuleLesson } from './tajweedLessonTypes';

const tr = (ar: string, en: string): Localized => ({ ar, en });
const passage = (verse: LessonPassage['verse'], page: number, words: readonly number[], focus: number): LessonPassage =>
    ({ verse, page, words, focus: [focus] });
const question = (
    passage: LessonPassage,
    prompt: Localized,
    options: LessonQuestion['options'],
    correct: LessonQuestion['correct'],
    why: Localized,
): LessonQuestion => ({ passage, prompt, options, correct, why });

const worlds = passage('1:2', 1, [3, 4], 4);
const going = passage('81:26', 586, [1, 2], 2);
const people = passage('114:1', 604, [3, 4], 4);
const kingOfPeople = passage('114:2', 604, [1, 2], 2);
const withdrawer = passage('114:4', 604, [3, 4], 4);
const know = passage('2:22', 4, [22, 23], 23);
const lie = passage('2:10', 3, [11, 12], 12);
const unaware = passage('2:13', 3, [18, 19], 19);
const disbelievers = passage('2:24', 4, [12, 13], 13);
const forever = passage('2:25', 5, [33, 34], 34);
const death = passage('2:19', 4, [15, 16, 17], 16);
const house = passage('106:3', 602, [3, 4], 4);
const fear = passage('106:4', 602, [6, 7], 7);
const one = passage('112:1', 604, [3, 4], 4);
const groups = passage('110:2', 603, [6, 7], 7);

const alif = tr('الألف', 'Alif');
const waw = tr('الواو', 'Wāw');
const ya = tr('الياء', 'Yāʾ');
const nun = tr('النون', 'Nūn');
const sin = tr('السين', 'Sīn');
const natural = tr('مدّ طبيعي', 'Natural madd');
const arid = tr('مدّ عارض للسكون', 'Madd ʿāriḍ li-l-sukūn');
const lin = tr('مدّ اللين', 'Madd al-līn');
const iwad = tr('مدّ العِوَض', 'Madd al-ʿiwaḍ');
const two = tr('حركتان', 'Two counts');

// Positions and orange paint checked against Quran Foundation's QCF page-font files.
// Pronunciation: Quran Academy (https://alphabet.quranacademy.org/en/lesson/tajweed/madd-rules/madd-arid-lisukun)
// and Hidayat al-Qari, «فصل في بيان الأوجه الجائزة وقفا في المد العارض للسكون».
const questions = [
    question(going, tr('أين يقع المدّ عند الوقف على «تذهبونَ»؟', 'Where do you lengthen the sound when stopping on تَذْهَبُونَ؟'),
        [waw, nun, tr('الباء', 'Bāʾ')], 0,
        tr('الواو ساكنة قبلها ضمّة، فهي حرف المدّ. النون التي بعدها تسكن عند الوقف.',
            'Wāw has no vowel and follows a ḍammah, so it is the madd letter. The nūn that follows takes sukūn at a stop.')),
    question(going, tr('أيّ حرف يطرأ عليه السكون عند الوقف؟', 'Which letter takes temporary sukūn when you stop?'),
        [waw, nun, tr('الذال', 'Dhāl')], 1,
        tr('النون آخر الكلمة. فتحتها مسموعة عند الوصل، وعند الوقف بالسكون تسكن.',
            'Nūn is the last letter. Its fatḥah is heard in joined recitation, and it takes sukūn at this stop.')),
    question(going, tr('ما المقادير الجائزة للمدّ في هذا الموضع عند الوقف بالسكون؟', 'Which lengths are allowed here at a stop with sukūn?'),
        [tr('حركة واحدة أو ثلاث', 'One or three counts'), tr('أربع أو خمس فقط', 'Only four or five counts'), tr('حركتان أو أربع أو ستّ', 'Two, four, or six counts')], 2,
        tr('عند الوقف بالسكون على النون بعد الواو المدّيّة يجوز القصر والتوسّط والطول، بمقادير حركتين أو أربع أو ستّ.',
            'The sukūn on nūn after the long ū allows the short, middle, and long lengths of two, four, or six counts.')),
    question(going, tr('إذا واصلت القراءة بعد «تذهبونَ»، فكم تمدّ الواو في هذا الموضع؟', 'If you carry on after تَذْهَبُونَ, how long is its wāw here?'),
        [two, tr('أربع حركات', 'Four counts'), tr('ستّ حركات', 'Six counts')], 0,
        tr('عند الوصل تُنطق النون مفتوحة ويبقى مدّ الواو طبيعيًّا بمقدار حركتين.',
            'In joined recitation, nūn has fatḥah and the wāw is a natural madd of two counts.')),
    question(worlds, tr('أيّ حرف مدّ يلي الميم في «العالَمينَ»؟', 'Which madd letter comes right after mīm in الْعَالَمِينَ؟'),
        [alif, ya, waw], 1,
        tr('الياء ساكنة وقبلها كسرة الميم. بعدها النون التي تسكن عند الوقف.',
            'Yāʾ has no vowel and follows mīm with kasrah. It is followed by nūn, which takes sukūn at a stop.')),
    question(worlds, tr('ما الذي يُحدث المدّ العارض آخر «العالمين»؟', 'What causes the temporary madd at the end of الْعَالَمِينَ؟'),
        [tr('همزة في أول الكلمة', 'A hamzah at the start'), tr('سكون الميم في الوصل', 'Sukūn on mīm in joined reading'), tr('سكون النون عند الوقف', 'Sukūn on nūn at a stop')], 2,
        tr('السكون يعرض لنون آخر الكلمة عند الوقف، ويأتي مباشرة بعد الياء المدّيّة.',
            'The final nūn takes temporary sukūn at the stop, immediately after the madd yāʾ.')),
    question(worlds, tr('أيّ حرف مدّ في «العالمين» يبقى طبيعيًّا عند الوقف على آخر الكلمة؟', 'Which madd letter in الْعَالَمِينَ remains natural when stopping at the end?'),
        [tr('الألف بعد العين', 'The alif after ʿayn'), tr('الياء قبل النون', 'The yāʾ before nūn'), tr('كلاهما يصير عارضًا', 'Both become temporary madd')], 0,
        tr('الألف بعد العين يبقى بعدها لام متحرّكة. الذي يتأثّر بسكون النون هو الياء المجاورة لها.',
            'The alif after ʿayn is still followed by a vowelled lām. It is the neighboring yāʾ that is affected by the sukūn on the final nūn.')),
    question(people, tr('أيّ صوت مدّ يسبق السين في «النَّاسِ»؟', 'Which long vowel immediately precedes sīn in النَّاسِ؟'),
        [tr('ياء مدّ', 'Long ī'), tr('ألف مدّ', 'Long ā'), tr('واو مدّ', 'Long ū')], 1,
        tr('الألف بعد النون المفتوحة تعطي صوت المدّ بالألف ويليها حرف السين.',
            'The alif after nūn with fatḥah gives the long ā sound, and sīn comes next.')),
    question(kingOfPeople, tr('أيّ حرف تسقط حركته الأخيرة عند الوقف على «النَّاسِ»؟', 'Which letter loses its final vowel when stopping on النَّاسِ؟'),
        [nun, alif, sin], 2,
        tr('تُحذف كسرة السين عند الوقف بالسكون. شدّة النون في أول الكلمة باقية.',
            'The kasrah of the final sīn is omitted at a stop with sukūn. The earlier nūn remains doubled.')),
    question(withdrawer, tr('ما حرف المدّ المجاور للسين الأخيرة في «الخنَّاسِ»؟', 'Which madd letter is right next to the final sīn in الْخَنَّاسِ؟'),
        [alif, waw, ya], 0,
        tr('الألف قبل السين مباشرة، فتصير السين ساكنة عند الوقف بعد الألف المدّيّة.',
            'Alif comes immediately before sīn, which takes sukūn at a stop after the long ā.')),
    question(know, tr('ما حركة اللام قبل واو المدّ في «تعلمونَ»؟', 'What is the vowel of lām before the madd wāw in تَعْلَمُونَ؟'),
        [tr('الكسرة', 'Kasrah'), tr('الضمة', 'Ḍammah'), tr('الفتحة', 'Fatḥah')], 1,
        tr('اللام مضمومة قبل الواو الساكنة. هذا هو تركيب الواو المدّيّة.',
            'Lām has ḍammah before the unvowelled wāw. This is the pattern of a madd wāw.')),
    question(lie, tr('ما نوع المدّ على الواو في «يكذبونَ» عند متابعة القراءة؟', 'What kind of madd occurs on the wāw of يَكْذِبُونَ in joined reading?'),
        [lin, arid, natural], 2,
        tr('النون مفتوحة في الوصل. تمدّ الواو حركتين مدًّا طبيعيًّا.',
            'Nūn has fatḥah in joined recitation. The wāw is a natural madd of two counts.')),
    question(unaware, tr('كيف تتأكد من أن الواو الملوّنة هنا فيها مدّ عارض؟', 'How do you confirm that the colored wāw here has a temporary madd?'),
        [tr('أجد حرف مدّ بعده نون تسكن عند الوقف', 'A madd letter is followed by nūn that takes sukūn at a stop'),
            tr('أجد سكونًا لازمًا في الوصل والوقف', 'A permanent sukūn remains in joining and stopping'),
            tr('أجد تنوين فتح بعد الواو', 'A fatḥ tanwīn follows the wāw')], 0,
        tr('الواو المدّيّة تسبق النون المتحرّكة في الوصل. تسكن النون عند الوقف، فيظهر سبب المدّ العارض.',
            'A madd wāw comes before the nūn, which has a vowel in joining. The temporary sukūn at a stop supplies the cause of the madd.')),
    question(disbelievers, tr('أيّ جزء يطول عند الوقف على «للكافرينَ»؟', 'Which part can lengthen when stopping on لِلْكَافِرِينَ؟'),
        [tr('الألف قبل الفاء', 'The alif before fāʾ'), tr('الياء قبل النون', 'The yāʾ before nūn'), tr('النون نفسها', 'The nūn itself')], 1,
        tr('المدّ يقع على صوت الياء. النون بعدها تسكن بسبب الوقف.',
            'Lengthen the long ī. The following nūn takes sukūn because of the stop.')),
    question(forever, tr('في «خالدونَ» يوجد ألف وواو. أيّهما يقع عليه المدّ العارض عند الوقف على آخر الكلمة؟', 'خَالِدُونَ contains alif and wāw. Which gets the temporary madd at a stop?'),
        [alif, tr('كلاهما', 'Both'), waw], 2,
        tr('الواو قبل النون الساكنة عند الوقف. الألف أبعد عن موضع السكون، فتظل على مدّها الطبيعي.',
            'The wāw is immediately before the nūn with sukūn at the stop. The earlier alif keeps its natural length.')),
    question(death, tr('مصدر التجويد يلوّن الواو في «الموتِ». ما الوصف الأدقّ للمدّ عند الوقف هنا؟', 'The source colors the wāw in الْمَوْتِ. Which name fits this lengthening at a stop?'),
        [lin, natural, iwad], 0,
        tr('الواو ساكنة قبلها فتحة الميم، فهي حرف لين. إذا وقفت بالسكون على التاء فهذا مدّ اللين.',
            'Unvowelled wāw follows mīm with fatḥah, so it is a letter of līn. A stop with sukūn on tāʾ gives madd al-līn.')),
    question(house, tr('ما الذي يجعل الياء في «البيتِ» حرفَ لين؟', 'What makes the yāʾ of الْبَيْتِ a letter of līn?'),
        [tr('قبلها كسرة', 'It follows a kasrah'), tr('هي ساكنة وقبلها فتحة', 'It has no vowel and follows fatḥah'), tr('هي متحركة بالضمة', 'It carries ḍammah')], 1,
        tr('الباء مفتوحة والياء بعدها ساكنة. عند الوقف بالسكون على التاء يُقرأ مدّ اللين.',
            'Bāʾ has fatḥah and yāʾ has no vowel. A stop with sukūn on tāʾ produces madd al-līn.')),
    question(fear, tr('كلمة «خوفٍ» فيها واو قبل الفاء. أيُّ حركة قبل الواو تحدّد أنه مدّ لين عند الوقف؟', 'خَوْفٍ has wāw before fāʾ. Which preceding vowel makes it a līn example at a stop?'),
        [tr('الكسرة', 'Kasrah'), tr('الضمة', 'Ḍammah'), tr('الفتحة', 'Fatḥah')], 2,
        tr('الخاء مفتوحة، والواو ساكنة، فتكون الواو حرف لين. تسكن الفاء عند الوقف.',
            'Khāʾ has fatḥah and wāw has no vowel, making wāw a letter of līn. Fāʾ takes sukūn at a stop.')),
    question(one, tr('لماذا لا يوجد مدّ عارض عند الوقف على «أحدٌ»؟', 'Why is there no madd ʿāriḍ when stopping on أَحَدٌ؟'),
        [tr('قبل الدال حرف متحرّك بلا حرف مدّ', 'The final dāl is preceded by a vowelled consonant, with no madd letter'),
            tr('لأن السكون يقع على الألف', 'The sukūn is on the alif'), tr('لأن الدال آخرها تنوين فتح', 'The dāl carries fatḥ tanwīn')], 0,
        tr('تسكن الدال عند الوقف وتُقلقل. الحاء قبل الدال متحرّكة بفتحة، فشرط وجود حرف مدّ قبل السكون غير متحقّق.',
            'Dāl takes sukūn at a stop and has qalqalah. The preceding ḥāʾ carries a short fatḥah, so the required madd letter is absent.')),
    question(groups, tr('عند الوقف على «أفواجًا»، ما اسم المدّ الذي يأتي في النهاية بسبب تنوين الفتح؟', 'When stopping on أَفْوَاجًا, what is the name of the final lengthening that comes from fatḥ tanwīn?'),
        [arid, iwad, lin], 1,
        tr('يُبدل تنوين الفتح ألفًا عند الوقف. هذا مدّ العوض في نهاية الكلمة.',
            'The fatḥ tanwīn is replaced with a long ā when stopping. That final lengthening is madd al-ʿiwaḍ.')),
] satisfies readonly LessonQuestion[];

export const tajweedAridLesson = {
    title: tr('المدّ العارض للسكون', 'Madd ʿāriḍ li-l-sukūn'),
    first: tr('حدّد حرف المدّ قبل الحرف الأخير', 'Find the madd letter just before the last letter'),
    next: tr('انظر هل يسكن الحرف الأخير بسبب الوقف', 'Check whether the last letter takes sukūn because of the stop'),
    symbols: 'ـَا · ـُو · ـِي',
    rule: tr('إذا جاء حرف مدّ قبل حرف متحرّك في آخر الكلمة، ثم وقفت عليه بالسكون، كان المدّ عارضًا للسكون. وفي شواهد هذا الدرس يرجع إلى المدّ الطبيعي عند الوصل.',
        'When a madd letter comes right before a vowelled final consonant and a stop gives that consonant sukūn, the lengthening is madd ʿāriḍ li-l-sukūn. In these examples it returns to natural madd in joined recitation.'),
    terms: tr('«عارض» أي مؤقّت بسبب الوقف. حروف المدّ هي الألف وقبلها فتحة، والواو الساكنة وقبلها ضمّة، والياء الساكنة وقبلها كسرة. وقد يشارك هذا المدَّ في لون المصدر مدُّ اللين، حيث تسبق الواوَ أو الياءَ الساكنةَ فتحةٌ.',
        'ʿĀriḍ means temporary, because the sukūn is caused by the stop. The madd letters are alif after fatḥah, unvowelled wāw after ḍammah, and unvowelled yāʾ after kasrah. The source color can also mark madd al-līn, where unvowelled wāw or yāʾ follows fatḥah.'),
    how: tr('مدّ صوت حرف المدّ ثم انطق الحرف الأخير ساكنًا. في الوقف بالسكون المحض على هذه الشواهد يجوز حركتان أو أربع أو ستّ. الحركات تُقاس بحسب سرعة القراءة، فحافظ على المقدار الذي اخترته في المواضع المماثلة.',
        'Lengthen the madd letter and then pronounce the last consonant with sukūn. In these examples, a stop with full sukūn allows two, four, or six counts. Match the counts to your recitation pace and keep the chosen length consistent in comparable places.'),
    join: tr('عند وصل هذه الشواهد بما بعدها تظهر حركة الحرف الأخير، فيكون المدّ طبيعيًّا بمقدار حركتين.',
        'When these examples are joined to what follows, pronounce the final consonant’s vowel and give the natural madd its two counts.'),
    stop: tr('عند الوقف بالسكون يسكن آخر الكلمة ويبقى حرف المدّ قبله. اختر مقدار حركتين أو أربع أو ستّ في هذه الشواهد.',
        'Stopping with sukūn removes the final consonant’s vowel and leaves the madd letter before it. Use two, four, or six counts in these examples.'),
    examples: [
        { passage: going, listen: true, title: tr('واو المدّ في «تذهبونَ»', 'Long ū in تَذْهَبُونَ'),
            why: tr('الواو بعد ضمّة الباء. عند الوقف يسكن آخر الكلمة، فتطول الواو قبل نون ساكنة. عند الوصل تبقى فتحة النون ومدّ الواو حركتين.',
                'The wāw follows the bāʾ’s ḍammah. At a stop, nūn takes sukūn and the preceding long ū can lengthen. Joining keeps the final fatḥah and gives wāw two counts.') },
        { passage: worlds, listen: true, title: tr('ياء المدّ في «العالَمينَ»', 'Long ī in الْعَالَمِينَ'),
            why: tr('الياء بعد كسرة الميم. عند الوقف على رأس الآية تسكن النون بعد الياء المدّيّة. عند متابعة القراءة تُلفظ فتحة النون ويبقى مدّ الياء حركتين.',
                'Yāʾ follows the mīm’s kasrah. At a stop on the āyah ending, nūn takes sukūn after the long ī. Joining preserves the nūn’s fatḥah and gives yāʾ two counts.') },
        { passage: people, listen: true, title: tr('ألف المدّ في «النَّاسِ»', 'Long ā in النَّاسِ'),
            why: tr('الألف بعد فتحة النون المشدّدة. عند الوقف تسكن السين بعد الألف. عند الوصل تبقى كسرة السين ومدّ الألف حركتين.',
                'Alif follows the fatḥah on doubled nūn. Sīn takes sukūn at a stop after the long ā. In joined reading, sīn keeps its kasrah and alif has two counts.') },
    ],
    questions,
} satisfies TajweedRuleLesson;
