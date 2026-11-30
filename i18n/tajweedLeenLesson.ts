import type { LessonPassage, LessonQuestion, Localized, TajweedRuleLesson } from './tajweedLessonTypes';

const wording = (ar: string, en: string): Localized => ({ ar, en });
const passage = (
    verse: LessonPassage['verse'], page: number, words: readonly number[], focus: readonly number[] = words,
): LessonPassage => ({ verse, page, words, focus });
const quraysh = (ayah: number, words: readonly number[], focus: readonly number[] = words) =>
    passage(`106:${ayah}`, 602, words, focus);
const question = (
    passage: LessonPassage, prompt: Localized, options: LessonQuestion['options'],
    correct: LessonQuestion['correct'], why: Localized,
): LessonQuestion => ({ passage, prompt, options, correct, why });
const letters = (a: string, b: string, c: string): LessonQuestion['options'] =>
    [wording(a, a), wording(b, b), wording(c, c)];

const findLeen = wording('أيّ حرف هو حرف اللين في الكلمة المحدّدة؟', 'Which letter is the līn letter in the marked word?');
const yaLeen = wording('الياء ساكنة وقبلها فتحة، فهي حرف لين.', 'The unvowelled yāʾ follows a fatḥah, so it is a līn letter.');
const wawLeen = wording('الواو ساكنة وقبلها فتحة، فهي حرف لين.', 'The unvowelled wāw follows a fatḥah, so it is a līn letter.');
const fullOptions = wording('حركتان أو أربع أو ستّ', 'Two, four or six counts');
const joinSound = wording('صوت اللين من غير مدّ الوقف', 'The ordinary līn sound without the stop-related lengthening');

// Instructional references: https://tajweed.quranpedia.net/lessons/show/content/27
// and https://tajweed.quranpedia.net/term/show/93. The three listening examples
// come from the verse-ending examples in the Madd lesson on that site.
export const tajweedLeenLesson = {
    title: wording('مدّ اللين عند الوقف', 'Madd al-līn at a stop'),
    first: wording('ابحث عن واو أو ياء ساكنة بعد فتحة', 'Find an unvowelled wāw or yāʾ after fatḥah'),
    next: wording('تحقّق أن الحرف الذي يليها هو آخر الكلمة ويسكن عند الوقف', 'Check that the letter immediately after it is word-final and takes sukūn at the stop'),
    symbols: 'ـَوْ · ـَيْ',
    rule: wording('إذا وقفت بالسكون على حرف متحرّك في آخر الكلمة، وكان قبله مباشرةً حرف لين، جاز مدّ حرف اللين حركتين أو أربعًا أو ستًّا.', 'If a vowelled final consonant takes sukūn at a stop and a līn letter comes immediately before it, the līn letter may be prolonged for two, four or six counts.'),
    terms: wording('حرفا اللين هما الواو والياء الساكنتان بعد فتحة. مثل الواو في «خَوْفٍ» والياء في «قُرَيْشٍ». السكون العارض هنا هو سكون الحرف الأخير بسبب الوقف.', 'The two līn letters are unvowelled wāw and yāʾ after fatḥah, as in khawf and Quraysh. The temporary sukūn in this rule belongs to the final consonant when the reader stops.'),
    how: wording('حافظ على الفتحة قبل الواو أو الياء، وانطق صوت اللين ممتدًّا على قدر الوجه الذي تقرأ به عند الوقف. اختم بالحرف الأخير ساكنًا.', 'Keep the fatḥah before the wāw or yāʾ and prolong the līn sound according to the length you choose at the stop. Finish with the final consonant unvowelled.'),
    join: wording('عند الوصل تُقرأ الواو أو الياء بصوت اللين المعتاد وتبقى الحركة الملفوظة على الحرف التالي. فلا تُطبّق أوجه مدّ الوقف، ولا يُلزَم حرف اللين بمدّ حركتين في الوصل.', 'When joining, pronounce the ordinary līn sound and keep the vowel on the following consonant. The lengths used at a stop do not apply, and there is no fixed two-count madd on the līn letter when joining.'),
    stop: wording('عند الوقف بالسكون يصير الحرف الأخير ساكنًا، فيجوز على حرف اللين قبله القصر أو التوسّط أو الإشباع، أي حركتان أو أربع أو ستّ. تطبّق الحكم عند وقف مناسب للمعنى.', 'In a sukūn stop the final consonant becomes unvowelled. This allows the short, middle or long measure on the preceding līn letter, two, four or six counts. Apply the rule where the meaning allows a stop.'),
    examples: [
        {
            passage: quraysh(1, [1, 2], [2]),
            title: wording('ياء اللين قبل الشين · قريش ١', 'Līn yāʾ before shīn · Quraysh 106:1'),
            why: wording('الياء ساكنة وقبلها فتحة. عند الوقف على رأس الآية تُسكَّن الشين، فيجوز مدّ الياء حركتين أو أربعًا أو ستًّا.', 'The unvowelled yāʾ follows fatḥah. The shīn takes sukūn at the verse end, allowing two, four or six counts on the yāʾ.'),
            listen: true,
        },
        {
            passage: quraysh(2, [3, 4], [4]),
            title: wording('ياء اللين قبل الفاء · قريش ٢', 'Līn yāʾ before fāʾ · Quraysh 106:2'),
            why: wording('الياء في «وَالصَّيْفِ» ساكنة بعد فتح. يسكن آخر الكلمة عند الوقف على رأس الآية، فيجوز مدّ الياء.', 'The yāʾ of wa-ṣ-ṣayf follows fatḥah and has no vowel. The final fāʾ takes sukūn at the verse end, allowing lengthening on the yāʾ.'),
            listen: true,
        },
        {
            passage: quraysh(4, [6, 7], [7]),
            title: wording('واو اللين قبل الفاء · قريش ٤', 'Līn wāw before fāʾ · Quraysh 106:4'),
            why: wording('الواو ساكنة وقبلها فتحة. عند الوقف على «خَوْفٍ» يزول تنوين الكسر وتسكن الفاء، فيجوز مدّ الواو.', 'The unvowelled wāw follows fatḥah. At a sukūn stop, the final tanwīn is left off and the fāʾ takes sukūn, allowing lengthening on the wāw.'),
            listen: true,
        },
    ],
    questions: [
        question(quraysh(1, [1, 2], [2]), findLeen, letters('ي', 'ر', 'ش'), 0, yaLeen),
        question(quraysh(4, [6, 7], [7]), findLeen, letters('ف', 'و', 'خ'), 1, wawLeen),
        question(quraysh(2, [3, 4], [4]), wording('ما الحركة قبل ياء اللين؟', 'Which vowel precedes the līn yāʾ?'), [wording('ضمّة', 'Ḍammah'), wording('كسرة', 'Kasrah'), wording('فتحة', 'Fatḥah')], 2, yaLeen),
        question(quraysh(1, [2]), wording('أيّ حرف يسكن بسبب الوقف على رأس هذه الآية؟', 'Which letter takes sukūn because you stop at this verse end?'), letters('ش', 'ر', 'ي'), 0, wording('الشين في آخر الكلمة. الياء التي قبلها ساكنة أصلًا.', 'Shīn ends the word. The yāʾ before it already has sukūn.')),
        question(quraysh(4, [7]), wording('ما أوجه مقدار المدّ عند الوقف بالسكون؟', 'Which lengths can you use at a sukūn stop?'), [wording('حركتان فقط', 'Two counts only'), fullOptions, wording('أربع أو خمس', 'Four or five counts')], 1, wording('يجوز في هذا الوقف بالسكون القصر أو التوسّط أو الإشباع، أي المدّ حركتين أو أربعًا أو ستًّا.', 'A sukūn stop here allows the short, middle or long measure, two, four or six counts.')),
        question(quraysh(2, [4]), wording('ما الحرف الذي تمدّه إذا وقفت بالسكون على الكلمة؟', 'Which letter is prolonged at a sukūn stop on this word?'), letters('ف', 'ص', 'ي'), 2, wording('المدّ على الياء. أما الفاء فتسكن عند الوقف وهي التي سبّبت المدّ.', 'The lengthening is on the yāʾ. The fāʾ takes sukūn at the stop and triggers the lengthening.')),
        question(quraysh(3, [3, 4], [4]), wording('ما الذي يجتمع عند الوقف على آخر الآية؟', 'What comes together when you stop at the end of the verse?'), [wording('ياء لين ثم تاء تسكن', 'A līn yāʾ followed by tāʾ that takes sukūn'), wording('واو مدّ ثم تاء متحرّكة', 'A madd wāw followed by a vowelled tāʾ'), wording('ياء مكسورة ثم تاء مشدّدة', 'A yāʾ with kasrah followed by doubled tāʾ')], 0, wording('الياء بعد فتح، والتاء في آخر «الْبَيْتِ» تسكن عند الوقف.', 'The yāʾ follows fatḥah. The tāʾ at the end of al-bayt takes sukūn when you stop.')),
        question(quraysh(4, [4, 5, 6, 7], [4, 7]), wording('أيّ الكلمتين المحدّدتين فيها واو لين؟', 'Which marked word has a līn wāw?'), [wording('الكلمتان', 'Both words'), wording('خَوْفٍ', 'خَوْفٍ'), wording('جُوعٍ', 'جُوعٍ')], 1, wording('في «خَوْفٍ» قبل الواو فتحة. وفي «جُوعٍ» قبلها ضمّة، فهي واو مدّ.', 'In khawf the wāw follows fatḥah. In jūʿ it follows ḍammah and is a madd letter.')),
        question(passage('90:8', 594, [3, 4], [4]), wording('أيّ الياءين يجوز مدّها عند الوقف على آخر الآية؟', 'Which of the two yāʾs may be prolonged when stopping at the verse end?'), [wording('الياء الأولى بعد العين', 'The first yāʾ, after ʿayn'), wording('الياءان معًا', 'Both yāʾs'), wording('الياء الثانية قبل النون الأخيرة', 'The second yāʾ, before the final nūn')], 2, wording('السكون العارض على النون الأخيرة، لذا يجيز المدّ على الياء الثانية التي تسبقها مباشرةً.', 'The final nūn takes the temporary sukūn. Only the second yāʾ immediately precedes it.')),
        question(passage('90:9', 594, [1, 2], [2]), wording('أيّ حرف يصبح ساكنًا بعد ياء اللين عند الوقف؟', 'Which letter takes sukūn after the līn yāʾ when you stop?'), letters('ن', 'ت', 'ف'), 0, wording('النون الأخيرة في «وَشَفَتَيْنِ» تُسكّن عند الوقف وتسبقها ياء اللين مباشرةً.', 'The final nūn of wa-shafatayni takes sukūn at the stop. The līn yāʾ comes immediately before it.')),
        question(passage('90:10', 594, [1, 2], [2]), wording('إذا قرأت الكلمة موصولة بما بعدها، كيف تؤدّي الياء؟', 'How do you read the yāʾ if you continue beyond the marked word?'), [wording('تمدّها ستّ حركات وجوبًا', 'Hold it for six counts'), joinSound, wording('تحذفها', 'Omit it')], 1, wording('تبقى النون متحرّكة عند الوصل، فلا سكون عارض يسبّب المدّ.', 'The final nūn retains its vowel when joining, so there is no temporary sukūn to trigger the lengthening.')),
        question(passage('55:17', 531, [3, 4], [4]), wording('ما سبب جواز إطالة الياء عند الوقف على آخر الآية؟', 'Why may you prolong the yāʾ when stopping at this verse end?'), [wording('وقوع همزة بعد الياء', 'A hamzah follows the yāʾ'), wording('سكون أصلي على النون', 'The nūn has inherent sukūn'), wording('سكون عارض على النون بعد ياء اللين', 'The final nūn takes temporary sukūn after a līn yāʾ')], 2, wording('النون مكسورة في الوصل وتسكن عند الوقف. قبلها ياء ساكنة بعد فتح.', 'The nūn has kasrah when joining and takes sukūn at a stop. An unvowelled yāʾ after fatḥah precedes it.')),
        question(passage('17:12', 283, [3, 4, 5], [4]), wording('للتعرّف على حرف اللين في الرسم، أيّ ياء تقصد؟', 'For identifying a līn letter in the script, which yāʾ do you look for?'), [wording('الياء الساكنة قبل النون الأخيرة', 'The unvowelled yāʾ before the final nūn'), wording('الياء الأولى المتحرّكة', 'The first, vowelled yāʾ'), wording('كلتا الياءين', 'Both yāʾs')], 0, wording('الياء التي تلي التاء المفتوحة ساكنة. هذه ملاحظة على بنية الكلمة أثناء القراءة.', 'The yāʾ after the tāʾ with fatḥah has sukūn. This question identifies the letter as you read through the word.')),
        question(passage('16:51', 272, [5, 6], [5, 6]), wording('أيّ تركيب يوجد قبل النون الأخيرة في الكلمتين؟', 'What do both words have just before their final nūn?'), [wording('واو ساكنة بعد فتح', 'An unvowelled wāw after fatḥah'), wording('ياء ساكنة بعد فتح', 'An unvowelled yāʾ after fatḥah'), wording('ياء مدّية بعد كسر', 'A madd yāʾ after kasrah')], 1, wording('في كلتا الكلمتين ياء ساكنة وقبلها حرف مفتوح. المقصود تمييز حرف اللين في الرسم.', 'Each word has an unvowelled yāʾ after fatḥah. The question identifies the līn letter in the script.')),
        question(passage('97:3', 598, [3, 4], [3]), wording('كيف تؤدّى ياء «خَيْرٌ» عند وصلها بما بعدها؟', 'How is the yāʾ in khayrun pronounced when joining to the next word?'), [wording('بمدّ طبيعي حركتين', 'With a two-count natural madd'), wording('تمدّ ستًّا بسبب التنوين', 'Prolong it for six counts because of the tanwīn'), joinSound], 2, wording('الياء حرف لين. لا تسكن الراء في الوصل، فيبقى صوت اللين المعتاد.', 'The yāʾ is a līn letter. The rāʾ does not take sukūn when joining, so the yāʾ keeps its ordinary līn sound.')),
        question(passage('92:1', 595, [1, 2], [1]), wording('ما شرط حرف اللين الظاهر في هذه الكلمة؟', 'What makes this yāʾ a līn letter?'), [wording('ساكنة بعد فتحة', 'Sukūn after fatḥah'), wording('متحرّكة بعد فتحة', 'It has a vowel after fatḥah'), wording('ساكنة بعد كسرة', 'Sukūn after kasrah')], 0, yaLeen),
        question(passage('95:1', 597, [1, 2], [2]), wording('لماذا لا يُمدّ حرف اللين في «وَالزَّيْتُونِ» بسبب الوقف على آخرها؟', 'Why does the līn letter in wa-z-zaytūn not take stop-related lengthening at this verse end?'), [wording('لأن الكلمة تخلو من ياء ساكنة', 'The word contains no unvowelled yāʾ'), wording('لأن الياء لا تسبق الحرف الأخير مباشرةً', 'The yāʾ does not immediately precede the final letter'), wording('لأن الياء مضمومة', 'The yāʾ has ḍammah')], 1, wording('الياء بعد فتح حرف لين داخل الكلمة. الواو المدّية هي التي تأتي مباشرةً قبل النون الأخيرة.', 'The yāʾ after fatḥah is a līn letter inside the word. The madd wāw immediately precedes the final nūn.')),
        question(quraysh(2, [3, 4], [3, 4]), wording('ما الفرق بين الشاهدين المحدّدين؟', 'How do the two marked examples differ?'), [wording('كلا المدّين سببه همزة بعد حرف مدّ', 'Both lengthenings are triggered by hamzah after a madd letter'), wording('كلاهما مدّ لين عند الوقف', 'Both are madd al-līn at a stop'), wording('في «الشِّتَاءِ» مدّ متصل، وفي «وَالصَّيْفِ» مدّ لين عند الوقف', 'Ash-shitāʾi has connected madd, and wa-ṣ-ṣayf has madd al-līn at a stop')], 2, wording('في «الشِّتَاءِ» تأتي الهمزة بعد الألف المدّية داخل الكلمة. وفي «وَالصَّيْفِ» تسكن الفاء بعد ياء اللين عند الوقف.', 'In ash-shitāʾi, hamzah follows the madd alif in the same word. In wa-ṣ-ṣayf, the final fāʾ takes sukūn after the līn yāʾ at a stop.')),
        question(quraysh(1, [2]), wording('إذا وصلت رأس الآية بما بعده، فهل تُلزَم بمدّ الياء حركتين؟', 'If you continue through the verse boundary, must you hold the yāʾ for two counts?'), [wording('لا، يُؤدّى صوت اللين المعتاد', 'No, give it the ordinary līn sound'), wording('نعم، لا بد من حركتين', 'Yes, two counts are required'), wording('يلزم مدّها أربعًا', 'Four counts are required')], 0, wording('الياء هنا حرف لين. مدّ الوقف يتعلّق بسكون الشين، والسكون العارض لا يحصل عند الوصل.', 'The yāʾ here is a līn letter. The stop-related lengthening depends on sukūn on the shīn, which is absent when joining.')),
        question(quraysh(4, [6, 7], [7]), wording('أيّ تسلسل يمثّل مدّ اللين عند الوقف في الكلمة؟', 'Which sequence explains madd al-līn when stopping on the marked word?'), [wording('خاء مضمومة ثم واو مدّ ثم فاء متحرّكة', 'A khāʾ with ḍammah, a madd wāw, and a vowelled fāʾ'), wording('خاء مفتوحة ثم واو ساكنة ثم فاء سكنت للوقف', 'Khāʾ with fatḥah, then an unvowelled wāw, then a fāʾ that takes sukūn at the stop'), wording('خاء ساكنة ثم واو متحرّكة ثم فاء مشدّدة', 'An unvowelled khāʾ, a vowelled wāw, and a doubled fāʾ')], 1, wording('الواو بعد فتح حرف لين، والفاء بعدها مباشرة وتسكن عند الوقف، فيتحقّق سبب مدّ اللين.', 'An unvowelled wāw after fatḥah is a līn letter. The following fāʾ takes sukūn at the stop, triggering the lengthening.')),
    ],
} satisfies TajweedRuleLesson;
