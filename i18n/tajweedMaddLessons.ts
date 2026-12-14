import type { LessonPassage, LessonQuestion, Localized, TajweedRuleLesson } from './tajweedLessonTypes';

// Rule references: Al-Marsafi, Hidayat al-Qari, chapter 11, and the Quran Association's
// Al-Muyassar / Al-Kafi lessons on madd. Passages use Quran Foundation QCF V2 word positions.
const copy = (ar: string, en: string): Localized => ({ ar, en });
type Verse = LessonPassage['verse'];
type MaddLetter = 'alif' | 'waw' | 'ya';
type Position = readonly [Verse, number, number];
type QuestionContent = readonly [Localized, Localized, Localized, Localized, Localized];

const one = (verse: Verse, page: number, word: number): LessonPassage => ({
    verse, page, words: [word], focus: [word],
});
const two = (verse: Verse, page: number, word: number): LessonPassage => ({
    verse, page, words: [word, word + 1], focus: [word],
});

const letters = {
    alif: { label: copy('الألف', 'Alif'), vowel: copy('الفتحة', 'Fatḥah'), sound: copy('صوت الفتحة الطويل', 'ā'), ar: 'الألف', en: 'alif' },
    waw: { label: copy('الواو', 'Wāw'), vowel: copy('الضمة', 'Ḍammah'), sound: copy('صوت الضمّة الطويل', 'ū'), ar: 'الواو', en: 'wāw' },
    ya: { label: copy('الياء', 'Yāʾ'), vowel: copy('الكسرة', 'Kasrah'), sound: copy('صوت الكسرة الطويل', 'ī'), ar: 'الياء', en: 'yāʾ' },
} as const;
const maddLetters: readonly MaddLetter[] = ['alif', 'waw', 'ya'];
const twoCounts = copy('حركتان', 'Two counts');
const fourOrFive = copy('أربع أو خمس حركات', 'Four or five counts');
const sixCounts = copy('ست حركات', 'Six counts');
const longVowels = copy('ألف بعد فتحة، أو واو ساكنة بعد ضمة، أو ياء ساكنة بعد كسرة.', 'Alif after a fatḥah, wāw with no vowel after a ḍammah, or yāʾ with no vowel after a kasrah.');
const twoWords = copy('في أول الكلمة التالية', 'At the start of the next word');
const sameWord = copy('في الكلمة نفسها', 'In the same word');
const beforeMadd = copy('قبل حرف المد', 'Before the madd letter');
const qat = copy('همزة قطع مباشرة بعد حرف المد', 'A pronounced hamzah immediately after the madd letter');
const permanent = copy('سكون أصلي بعد حرف المد', 'A permanent sukūn after the madd letter');
const temporary = copy('سكون ينشأ عند الوقف', 'A sukūn caused by stopping');
const prescribedLength = copy(
    'في حفص من طريق الشاطبية نمدّه أربعًا أو خمسًا عند الوصل، ونلتزم الوجه نفسه في المدّين المتصل والمنفصل خلال التلاوة.',
    'When joining in Ḥafṣ via al-Shāṭibiyyah, use four or five counts. Keep the chosen count consistent for connected and separated madd in the same recitation.',
);

function question(passage: LessonPassage, index: number, [prompt, answer, first, second, why]: QuestionContent): LessonQuestion {
    const correct = ([0, 2, 1, 1, 0, 2, 0] as const)[index % 7];
    const options: LessonQuestion['options'] = correct === 0 ? [answer, first, second]
        : correct === 1 ? [first, answer, second] : [first, second, answer];
    return { passage, prompt, options, correct, why };
}

function otherLetters(letter: MaddLetter) {
    const [first, second] = maddLetters.filter(candidate => candidate !== letter);
    return [letters[first], letters[second]] as const;
}

const naturalCases = [
    ['1:4', 1, 1, 'alif', copy('بعد الميم', 'after the mīm')],
    ['114:5', 604, 4, 'waw', copy('بعد الدال', 'after the dāl')],
    ['97:5', 598, 1, 'alif', copy('بعد اللام', 'after the lām')],
    ['93:3', 596, 5, 'alif', copy('في آخر الكلمة بعد اللام', 'at the end of the word after the lām')],
    ['109:2', 603, 3, 'alif', copy('بعد الميم', 'after the mīm')],
    ['107:5', 602, 4, 'alif', copy('بعد اللام', 'after the lām')],
    ['105:3', 601, 4, 'ya', copy('بعد الباء الثانية', 'after the second bāʾ')],
    ['104:6', 601, 3, 'waw', copy('بعد الميم', 'after the mīm')],
    ['99:7', 599, 3, 'alif', copy('بعد القاف', 'after the qāf')],
    ['100:6', 600, 2, 'alif', copy('بعد السين', 'after the sīn')],
    ['98:6', 599, 11, 'ya', copy('بعد الدال', 'after the dāl')],
    ['95:8', 597, 4, 'alif', copy('بعد الحاء', 'after the ḥāʾ')],
    ['92:19', 596, 1, 'alif', copy('بعد الميم', 'after the mīm')],
    ['90:3', 594, 1, 'alif', copy('بعد الواو الثانية', 'after the second wāw')],
    ['88:8', 592, 1, 'waw', copy('بعد الجيم', 'after the jīm')],
    ['85:2', 590, 2, 'waw', copy('بعد العين عند الوصل', 'after the ʿayn when joining')],
    ['84:8', 589, 4, 'ya', copy('بعد السين', 'after the sīn')],
    ['83:14', 588, 3, 'alif', copy('بعد الراء', 'after the rāʾ')],
    ['81:26', 586, 2, 'waw', copy('بعد الباء عند الوصل', 'after the bāʾ when joining')],
    ['4:122', 98, 21, 'ya', copy('بعد القاف', 'after the qāf')],
] as const satisfies readonly (readonly [...Position, MaddLetter, Localized])[];

const naturalQuestions = naturalCases.map(([verse, page, word, letter, location], index) => {
    const target = letters[letter];
    const [first, second] = otherLetters(letter);
    const why = copy(
        `حرف المد هنا هو ${target.ar} ${location.ar}. تسبقه ${target.vowel.ar}، ومقدار المد الطبيعي حركتان.`,
        `The madd letter ${location.en} is ${target.en}, preceded by ${target.vowel.en.toLowerCase()}. Natural madd lasts two counts.`,
    );
    const prompts: readonly QuestionContent[] = [
        [copy(`ما حرف المد ${location.ar}؟`, `Which madd letter is ${location.en}?`), target.label, first.label, second.label, why],
        [copy(`كم حركة نمدّ الصوت ${location.ar}؟`, `How many counts do you lengthen the sound ${location.en}?`), twoCounts, fourOrFive, sixCounts, why],
        [copy(`ما الحركة التي تسبق حرف المد ${location.ar}؟`, `Which short vowel precedes the madd letter ${location.en}?`), target.vowel, first.vowel, second.vowel, why],
        [copy(`ما الصوت الطويل ${location.ar}؟`, `Which long vowel is pronounced ${location.en}?`), target.sound, first.sound, second.sound, why],
    ];
    return question(one(verse, page, word), index, prompts[index % prompts.length]);
});

const separatedCases = [
    ['2:4', 2, 3, 'alif'],
    ['2:13', 3, 13, 'alif'],
    ['2:17', 4, 6, 'alif'],
    ['2:20', 4, 5, 'alif'],
    ['2:33', 6, 12, 'ya'],
    ['2:54', 8, 11, 'waw'],
    ['2:67', 10, 11, 'waw'],
    ['2:76', 11, 12, 'waw'],
    ['2:91', 14, 10, 'alif'],
    ['2:117', 18, 5, 'alif'],
    ['2:125', 19, 12, 'alif'],
    ['3:16', 52, 3, 'alif'],
    ['3:36', 54, 18, 'ya'],
    ['3:52', 56, 8, 'ya'],
    ['3:55', 57, 4, 'alif'],
    ['108:1', 602, 1, 'alif'],
    ['109:2', 603, 1, 'alif'],
    ['66:6', 560, 4, 'waw'],
    ['84:16', 589, 1, 'alif'],
    ['20:14', 313, 1, 'ya'],
] as const satisfies readonly (readonly [...Position, MaddLetter])[];

const separatedQuestions = separatedCases.map(([verse, page, word, letter], index) => {
    const target = letters[letter];
    const [first, second] = otherLetters(letter);
    const why = copy(
        `تأتي ${target.ar} المدية في آخر الكلمة المحدّدة، والهمزة في أول التي تليها. عند الوصل يكون المد منفصلًا.`,
        `The long ${target.en} ends the marked word. A hamzah starts the following word, so joining these words creates separated madd.`,
    );
    const prompts: readonly QuestionContent[] = [
        [copy('أيّ حرف مدّ في آخر الكلمة المحدّدة؟', 'Which madd letter ends the marked word?'), target.label, first.label, second.label, why],
        [copy('أين تقع همزة القطع المسبِّبة لهذا المدّ؟', 'Where is the hamzah that triggers this madd?'), twoWords, sameWord, beforeMadd, why],
        [copy('ما سبب المدّ المنفصل هنا عند الوصل؟', 'What causes separated madd when joining here?'), qat, permanent, temporary, why],
        [copy('متى يجتمع حرف المدّ والهمزة في النطق هنا؟', 'When do the madd letter and the hamzah meet in recitation?'),
            copy('عند وصل الكلمتين', 'When joining the words'), copy('عند الوقف على الأولى', 'When stopping on the first word'), copy('عند البدء بالثانية وحدها', 'When starting on the second word alone'), why],
        [copy('ما مقدار المدّ هنا عند الوصل من طريق الشاطبية؟', 'How long is this madd when joining via al-Shāṭibiyyah?'), fourOrFive, twoCounts, sixCounts,
            copy(`${why.ar} ${prescribedLength.ar}`, `${why.en} ${prescribedLength.en}`)],
    ];
    return question(two(verse, page, word), index, prompts[index % prompts.length]);
});

const connectedCases = [
    ['2:19', 4, 4, 'alif'],
    ['2:22', 4, 11, 'alif'],
    ['2:34', 6, 3, 'alif'],
    ['2:87', 13, 18, 'alif'],
    ['2:91', 14, 24, 'alif'],
    ['2:143', 22, 6, 'alif'],
    ['2:145', 22, 22, 'alif'],
    ['30:10', 405, 6, 'waw'],
    ['2:228', 36, 5, 'waw'],
    ['12:24', 238, 14, 'waw'],
    ['16:59', 273, 5, 'waw'],
    ['7:188', 175, 21, 'waw'],
    ['4:123', 98, 9, 'waw'],
    ['67:27', 564, 4, 'ya'],
    ['49:9', 516, 17, 'ya'],
    ['11:77', 230, 5, 'ya'],
    ['29:33', 400, 6, 'ya'],
    ['39:69', 466, 7, 'ya'],
    ['93:10', 596, 2, 'alif'],
    ['78:14', 582, 4, 'alif'],
] as const satisfies readonly (readonly [...Position, MaddLetter])[];

const connectedQuestions = connectedCases.map(([verse, page, word, letter], index) => {
    const target = letters[letter];
    const [first, second] = otherLetters(letter);
    const why = copy(
        `حرف المد هو ${target.ar}، وبعده همزة في الكلمة نفسها. اجتماعُهما بهذا الترتيب هو سبب المد المتصل.`,
        `The long ${target.en} is immediately followed by a hamzah in the same word. That sequence makes it connected madd.`,
    );
    const prompts: readonly QuestionContent[] = [
        [copy('ما حرف المدّ الذي يسبق الهمزة في الكلمة؟', 'Which madd letter comes immediately before the hamzah?'), target.label, first.label, second.label, why],
        [copy('أين اجتمع حرف المدّ والهمزة؟', 'Where do the madd letter and the hamzah meet?'), sameWord, twoWords, beforeMadd, why],
        [copy('ما سبب زيادة زمن المدّ في الكلمة المحدَّدة؟', 'What makes the marked word’s madd longer?'), qat, permanent, temporary, why],
        [copy('ما مقدار المدّ هنا عند الوصل من طريق الشاطبية؟', 'How long is this madd when joining via al-Shāṭibiyyah?'), fourOrFive, twoCounts, sixCounts,
            copy(`${why.ar} ${prescribedLength.ar}`, `${why.en} ${prescribedLength.en}`)],
    ];
    return question(one(verse, page, word), index, prompts[index % prompts.length]);
});

const necessaryCases = [
    ['2:258', 43, 5, 'ج', copy('الجيم المشدَّدة بعد الألف', 'an alif followed by a doubled jīm')],
    ['6:80', 137, 1, 'ج', copy('الجيم المشدَّدة بعد الألف', 'an alif followed by a doubled jīm')],
    ['8:13', 178, 3, 'ق', copy('القاف المشدَّدة بعد الألف', 'an alif followed by a doubled qāf')],
    ['2:102', 16, 45, 'ر', copy('الراء المشدَّدة بعد الألف', 'an alif followed by a doubled rāʾ')],
    ['39:64', 465, 4, 'ن', copy('النون المشدَّدة بعد الواو', 'a wāw followed by a doubled nūn')],
    ['59:4', 546, 3, 'ق', copy('القاف المشدَّدة بعد الألف', 'an alif followed by a doubled qāf')],
    ['79:34', 584, 3, 'م', copy('الميم المشدَّدة بعد الألف', 'an alif followed by a doubled mīm')],
    ['80:33', 585, 3, 'خ', copy('الخاء المشدَّدة بعد الألف', 'an alif followed by a doubled khāʾ')],
    ['69:1', 566, 1, 'ق', copy('القاف المشدَّدة بعد الألف', 'an alif followed by a doubled qāf')],
] as const satisfies readonly (readonly [...Position, string, Localized])[];

const initials = [
    ['7:1', 151, 1, 'صَادْ', 'د'],
    ['10:1', 208, 1, 'لَامْ', 'م'],
    ['13:1', 249, 1, 'مِيمْ', 'م'],
    ['19:1', 305, 1, 'كَافْ', 'ف'],
    ['26:1', 367, 1, 'سِينْ', 'ن'],
    ['28:1', 385, 1, 'مِيمْ', 'م'],
    ['36:1', 440, 1, 'سِينْ', 'ن'],
    ['38:1', 453, 1, 'صَادْ', 'د'],
    ['40:1', 467, 1, 'مِيمْ', 'م'],
    ['42:2', 483, 1, 'قَافْ', 'ف'],
    ['68:1', 564, 1, 'نُونْ', 'ن'],
] as const satisfies readonly (readonly [...Position, string, string])[];
const character = (value: string) => copy(value, value);
const finalLetters = ['ج', 'ق', 'ل', 'ن', 'م', 'خ', 'د', 'ف'] as const;
const foilLetters = (correct: string) => finalLetters.filter(letter => letter !== correct).map(character);
const nameOfLetter = copy('في هجاء حرفٍ من فواتح السور', 'In the name of a letter at the start of a sūrah');
const insideWord = copy('داخل كلمة منطوقة', 'Inside an ordinary word');

const necessaryQuestions = [
    ...necessaryCases.map(([verse, page, word, consonant, reason], index) => {
        const [first, second] = foilLetters(consonant);
        const why = copy(
            `سبب المد هنا ${reason.ar}. هذا السكون من أصل النطق، ولذلك يُمدّ ست حركات.`,
            `The example has ${reason.en}. The sukūn is part of its pronunciation, so this madd lasts six counts.`,
        );
        const prompts: readonly QuestionContent[] = [
            [copy('ما الحرف الذي يلي حرف المد اللازم في الكلمة؟', 'Which letter follows the necessary madd in the word?'), character(consonant), first, second, why],
            [copy('ما سبب المد اللازم هنا؟', 'What causes necessary madd here?'), permanent, temporary, qat, why],
            [copy('كم حركة يستغرق المد اللازم في هذه الكلمة؟', 'How long is the necessary madd in this word?'), sixCounts, twoCounts, fourOrFive, why],
        ];
        return question(one(verse, page, word), index, prompts[index % prompts.length]);
    }),
    ...initials.map(([verse, page, word, spelling, final], index) => {
        const [first, second] = foilLetters(final);
        const why = copy(
            `نقرأ اسم الحرف «${spelling}». في هجائه حرف مدّ ثم حرفٌ ساكنٌ في الأصل، فيُمدّ ست حركات.`,
            `Read the letter name ⁧${spelling}⁩. Its long vowel is followed by a consonant with a permanent sukūn, so it lasts six counts.`,
        );
        const prompts: readonly QuestionContent[] = [
            [copy(`أيّ حرف ساكن يأتي بعد المدّ في هجاء «${spelling}»؟`, `Which consonant with sukūn follows the long vowel in ⁧${spelling}⁩?`), character(final), first, second, why],
            [copy(`كم حركة نمدّ حرف المدّ في هجاء «${spelling}»؟`, `How long is the madd in the letter name ⁧${spelling}⁩?`), sixCounts, twoCounts, fourOrFive, why],
            [copy(`أين يقع المدّ في «${spelling}» هنا؟`, `Where is the madd in ⁧${spelling}⁩ here?`), nameOfLetter, insideWord, copy('بين كلمتين', 'Across two words'), why],
            [copy(`لماذا وجب المدّ في «${spelling}»؟`, `Why is madd necessary in ⁧${spelling}⁩?`), permanent, temporary, qat, why],
        ];
        return question(one(verse, page, word), index + necessaryCases.length, prompts[index % prompts.length]);
    }),
];

type SilahLetter = 'waw' | 'ya';
const silahCases = [
    ['53:50', 528, 1, 'waw'],
    ['26:170', 374, 2, 'waw'],
    ['38:58', 456, 3, 'ya'],
    ['56:79', 537, 2, 'waw'],
    ['37:124', 450, 3, 'ya'],
    ['69:37', 568, 2, 'waw'],
    ['37:144', 451, 3, 'ya'],
    ['89:26', 594, 3, 'waw'],
    ['52:34', 525, 3, 'ya'],
    ['11:104', 233, 2, 'waw'],
    ['12:7', 236, 5, 'ya'],
    ['51:27', 521, 1, 'waw'],
    ['26:31', 368, 3, 'ya'],
    ['54:10', 529, 2, 'waw'],
    ['72:26', 573, 6, 'ya'],
    ['90:7', 594, 4, 'waw'],
    ['83:12', 588, 3, 'ya'],
    ['9:22', 190, 6, 'waw'],
    ['15:56', 265, 6, 'ya'],
    ['36:23', 441, 3, 'ya'],
] as const satisfies readonly (readonly [...Position, SilahLetter])[];

const pronounStop = copy('تسكن الهاء وتحذف الصلة', 'The hāʾ takes a sukūn and the connecting vowel is omitted');
const silahQuestions = silahCases.map(([verse, page, word, letter], index) => {
    const target = letters[letter];
    const other = letters[letter === 'waw' ? 'ya' : 'waw'];
    const why = copy(
        `هاء الضمير هنا عليها ${target.vowel.ar}، وتليها همزة قطع في أول الكلمة التالية. عند الوصل نصلها بصوت ${target.ar} المدّية.`,
        `The pronoun hāʾ has a ${target.vowel.en.toLowerCase()} and the next word begins with a pronounced hamzah. When joining, connect the hāʾ with a long ${target.en} sound.`,
    );
    const prompts: readonly QuestionContent[] = [
        [copy('بأيّ حرف مدّ تُوصَل هاء الضمير في هذا الشاهد؟', 'Which long vowel connects the pronoun hāʾ here?'), target.label, other.label, letters.alif.label, why],
        [copy('أين تقع الهمزة التي جعلت الصلة كبرى؟', 'Where is the hamzah that makes this a major connection?'), twoWords, sameWord, beforeMadd, why],
        [copy('ما الحركة على هاء الضمير قبل حرف الصلة؟', 'Which short vowel is on the pronoun hāʾ before the connecting vowel?'), target.vowel, other.vowel, letters.alif.vowel, why],
        [copy('ما مقدار الصلة الكبرى عند الوصل من طريق الشاطبية؟', 'How long is major connection madd when joining via al-Shāṭibiyyah?'), fourOrFive, twoCounts, sixCounts,
            copy(`${why.ar} ويكون مقدار الصلة هنا كمقدار المد المنفصل في التلاوة نفسها.`, `${why.en} Use the same count as separated madd in that recitation.`)],
        [copy('ماذا يحدث للصلة من حيث الأداء إذا وقفت على الكلمة المحدّدة؟', 'What happens to the connecting vowel if you stop on the marked word?'), pronounStop,
            copy('تبقى الصلة على مقدارها', 'The connecting vowel keeps its full length'), copy('تمدّ الصلة حركتين', 'The connecting vowel lasts two counts'),
            copy('الصلة من أحكام الوصل. عند الوقف على هذه الكلمة نقف على الهاء بالسكون، وتسقط الواو أو الياء اللفظية.', 'This connecting vowel is pronounced when joining. When stopping on this word, give the hāʾ a sukūn and omit the extra wāw or yāʾ sound.')],
    ];
    return question(two(verse, page, word), index, prompts[index % prompts.length]);
});

export const tajweedMaddLessons = {
    natural: {
        title: copy('المدّ الطبيعي', 'Natural madd'),
        first: copy('حدّد الحركة القصيرة وحرف المدّ الموافق لها', 'Find the short vowel and its matching madd letter'),
        next: copy('تحقق مما يلي حرف المدّ', 'Check what follows the madd letter'),
        symbols: 'ـَ ا    ـُ وْ    ـِ يْ',
        rule: copy(
            'المد الطبيعي هو الزمن الذي يحتاجه صوت الألف أو الواو أو الياء المدّية. نمدّ الصوت حركتين إذا وقع في الموضع المعتاد ولم يتبعه همز أو سكون يغيّر حكمه.',
            'Natural madd is the time needed to pronounce a long alif, wāw or yāʾ. Give it two counts when no neighbouring hamzah or sukūn changes its rule.',
        ),
        terms: longVowels,
        how: copy(
            'أَطِل صوت الحركة المناسبة بمقدار حركتين: الفتحة مع الألف، والضمة مع الواو المدّية، والكسرة مع الياء المدّية. اجعل الحركتين متناسبتين مع سرعة تلاوتك.',
            'Lengthen the matching vowel for two counts: ā with alif, ū with long wāw and ī with long yāʾ. Keep the count in proportion to your recitation pace.',
        ),
        join: copy(
            'عند الوصل يظهر المدّ الطبيعي حركتين ما دام حرف المد منطوقًا والموضع على حكمه. إذا سقطت همزة الوصل بعد حرف المد فانتبه إلى حذف حرف المد عند التقاء الساكنين.',
            'When joining, natural madd lasts two counts where the madd letter is pronounced and the rule still applies. If hamzat al-waṣl drops and leaves two consecutive consonants without vowels, the preceding madd letter is dropped in recitation.',
        ),
        stop: copy(
            'عند الوقف يبقى المد طبيعيًا في موضع مثل الألف المقصورة في «قَلَىٰ». وإذا صار الحرف الذي يلي المد ساكنًا بسبب الوقف، فقد يتغيّر الحكم إلى مدّ عارض للسكون.',
            'Natural madd stays the same at a stop in a place like the final alif of ⁧قَلَىٰ⁩. If stopping puts a sukūn on the consonant immediately after the madd letter, the rule can become madd caused by stopping.',
        ),
        examples: [
            { passage: one('1:6', 1, 2), title: copy('ألف المد بعد الراء', 'Long alif after rāʾ'),
                why: copy('في «ٱلصِّرَٰطَ» تأتي ألف المد الصغيرة بعد الراء المفتوحة وقبل الطاء المتحركة. نطيل صوت الراء المفتوحة بالألف حركتين.', 'In ⁧ٱلصِّرَٰطَ⁩, the small alif is after rāʾ with fatḥah and before ṭāʾ with a vowel. Give the ā sound two counts.'), listen: true },
            { passage: one('112:3', 604, 4), title: copy('واو المد بعد الياء المضمومة', 'Long wāw after yāʾ with ḍammah'),
                why: copy('في «يُولَدْ» الواو بعد الياء المضمومة وقبل اللام المفتوحة. المد يقع على صوت «يُو» حركتين.', 'In ⁧يُولَدْ⁩, wāw follows yāʾ with ḍammah and precedes lām with fatḥah. The ū sound lasts two counts.'), listen: true },
            { passage: two('17:9', 283, 4), title: copy('ياء المد بعد الدال المكسورة', 'Long yāʾ after dāl with kasrah'),
                why: copy('في «يَهۡدِي» تأتي الياء في آخر الكلمة بعد الدال المكسورة. عند وصلها بـ«لِلَّتِي» يلي الياء لام متحركة، فتمد حركتين.', 'In ⁧يَهۡدِي⁩, yāʾ comes after dāl with kasrah. When joining to ⁧لِلَّتِي⁩, a lām with a vowel follows, so the ī sound lasts two counts.'), listen: true },
        ],
        questions: naturalQuestions,
    },
    separated: {
        title: copy('المدّ الجائز المنفصل', 'Separated madd'),
        first: copy('حرف مدّ في آخر الكلمة الأولى', 'A madd letter at the end of the first word'),
        next: copy('همزة قطع في أول الكلمة التالية', 'A pronounced hamzah at the start of the next word'),
        rule: copy(
            'إذا ختمنا الكلمة الأولى بحرف مدّ ووصلناها بكلمة تبدأ بهمزة قطع، نمدّ حرف المد في الكلمة الأولى. سُمّي منفصلًا لأن حرف المد والهمزة في كلمتين.',
            'When one word ends in a madd letter and the next begins with a pronounced hamzah, lengthen the madd letter in the first word. It is called separated because the two sounds are in separate words.',
        ),
        terms: copy(
            'همزة القطع تُنطق عند الوصل والابتداء. وموضع الإطالة هو آخر الكلمة الأولى، قبل أن تنطق الهمزة.',
            'Hamzat al-qaṭʿ is pronounced when joining or starting. Lengthen the end of the first word, then pronounce the hamzah.',
        ),
        how: prescribedLength,
        join: copy('عند وصل الكلمتين يُسمع المدّ ثم الهمزة. ابحث عنهما بالترتيب في الشاهد.', 'When joining the words, you hear the long vowel and then the hamzah. Find them in that order in the example.'),
        stop: copy(
            'إذا وُقف على الكلمة الأولى من هذه الأمثلة، تنتهي القراءة قبل همزة الكلمة التالية. يبقى حرف المد فيها على المد الطبيعي، أي حركتين.',
            'If you stop on the first word in these examples, the hamzah in the following word is no longer reached. The remaining long vowel is natural madd, two counts.',
        ),
        examples: [
            { passage: two('97:1', 598, 1), title: copy('الألف في نهاية الكلمة الأولى', 'Alif at the end of the first word'),
                why: copy('ألف المد في آخر «إِنَّآ»، والهمزة في أول «أَنزَلۡنَٰهُ». نطيل الألف عند وصل الكلمتين ثم ننطق الهمزة.', 'The long alif ends ⁧إِنَّآ⁩, and the hamzah starts ⁧أَنزَلۡنَٰهُ⁩. Lengthen the alif then pronounce the hamzah when joining.'), listen: true },
            { passage: two('2:14', 3, 5), title: copy('الواو قبل همزة الكلمة التالية', 'Long wāw before the next word’s hamzah'),
                why: copy('في «قَالُوٓاْ» ننطق الواو المدّية في آخر الكلمة. الألف المكتوبة بعدها صامتة، ثم ننطق همزة «ءَامَنَّا» عند الوصل.', 'The last pronounced sound of ⁧قَالُوٓاْ⁩ is long wāw. The alif written after it is silent. When joining, the next sound is the opening hamzah of ⁧ءَامَنَّا⁩.'), listen: true },
            { passage: two('20:12', 312, 1), title: copy('الياء قبل همزة الكلمة التالية', 'Long yāʾ before the next word’s hamzah'),
                why: copy('ياء المد في آخر «إِنِّيٓ» وبعدها همزة القطع في أول «أَنَا۠». المد عند الوصل على الياء.', 'The last sound in ⁧إِنِّيٓ⁩ is long yāʾ, immediately followed by the pronounced hamzah in ⁧أَنَا۠⁩. Lengthen the yāʾ when joining.'), listen: true },
        ],
        questions: separatedQuestions,
    },
    connected: {
        title: copy('المدّ الواجب المتصل', 'Connected madd'),
        first: copy('حدّد حرف المدّ', 'Find the madd letter'),
        next: copy('همزة تليه مباشرة في الكلمة نفسها', 'A hamzah immediately after it in the same word'),
        rule: copy(
            'إذا جاء بعد حرف المدّ همزٌ في الكلمة نفسها، نزيد مدّ ذلك الحرف عن القدر الطبيعي. سمّي متصلًا لاجتماع حرف المدّ والهمزة في كلمة واحدة.',
            'If a hamzah follows a madd letter in the same word, lengthen that madd letter beyond its natural length. It is called connected because both sounds are in one word.',
        ),
        terms: copy(
            'قد تظهر الهمزة مفردة مثل «جَآءَ»، أو على كرسي مثل «ٱلسَّآئِلَ». ابحث عن صوت الهمزة بعد المدّ، بصرف النظر عن شكل كتابتها.',
            'The hamzah may stand alone, as in ⁧جَآءَ⁩, or sit on a carrier, as in ⁧ٱلسَّآئِلَ⁩. Find the hamzah after the long vowel in either spelling.',
        ),
        how: prescribedLength,
        join: copy('عند الوصل يبقى حرف المد والهمزة في الكلمة نفسها. أَطِل حرف المدّ ثم انطق الهمزة بحركتها.', 'When joining, the madd letter and the hamzah remain in one word. Lengthen the vowel, then pronounce the hamzah with its vowel.'),
        stop: copy(
            'يبقى اتصال حرف المدّ والهمزة عند الوقف. وإذا كانت الهمزة آخر الكلمة ووُقف عليها بالسكون المحض، جاز أيضًا مدّه ست حركات من طريق الشاطبية.',
            'Stopping does not separate the madd letter from the hamzah. If the hamzah is at the word’s end and you stop with a full sukūn, six counts are also allowed via al-Shāṭibiyyah.',
        ),
        examples: [
            { passage: one('110:1', 603, 2), title: copy('ألف قبل همزة في كلمة واحدة', 'Long alif before a hamzah in one word'),
                why: copy('في «جَآءَ» تقع الألف المدّية بين الجيم المفتوحة والهمزة. المد على الألف.', 'In ⁧جَآءَ⁩, the long alif comes between jīm with fatḥah and hamzah. Lengthen that alif.'), listen: true },
            { passage: one('12:53', 242, 7), title: copy('واو قبل همزة في كلمة واحدة', 'Long wāw before a hamzah in one word'),
                why: copy('في «بِٱلسُّوٓءِ» تأتي الواو المدّية بعد السين المضمومة، ثم تأتي الهمزة في الكلمة نفسها.', 'In ⁧بِٱلسُّوٓءِ⁩, long wāw follows sīn with ḍammah, and the hamzah comes immediately after it in the same word.'), listen: true },
            { passage: one('89:23', 594, 1), title: copy('ياء قبل همزة في كلمة واحدة', 'Long yāʾ before a hamzah in one word'),
                why: copy('في «وَجِاْيٓءَ» المدّ على الياء بعد كسرة الجيم. تأتي الهمزة بعدها مباشرة، والألف المكتوبة قبل الياء صامتة.', 'In ⁧وَجِاْيٓءَ⁩, the long sound is yāʾ after the kasrah on jīm, immediately followed by hamzah. The alif written before the yāʾ is silent.'), listen: true },
        ],
        questions: connectedQuestions,
    },
    necessary: {
        title: copy('المدّ اللازم', 'Necessary madd'),
        first: copy('حدّد حرف المدّ في كلمة أو في اسم حرف من فواتح السور', 'Find a madd letter in a word or in an opening letter’s name'),
        next: copy('سكون أصلي يأتي بعد حرف المدّ', 'A permanent sukūn immediately after it'),
        rule: copy(
            'إذا جاء بعد حرف المدّ سكون أصلي، فالمد لازم. مقدار المدّ اللازم في الشواهد هنا ست حركات. من أمثلته ألف يتلوها حرف مشدّد، لأن أول الحرف المشدّد ساكن.',
            'When a madd letter is followed by a permanent sukūn, it is necessary madd. Use six counts at the positions taught here. One example is an alif followed by a doubled consonant, whose first part has a sukūn.',
        ),
        terms: copy(
            'إذا وقع في كلمة فهو كَلِمي، وإذا وقع في هجاء حرف من فواتح السور فهو حرفي. يكون مثقّلًا إذا أُدغم الساكن فيما بعده، ومخفّفًا إذا بقي ساكنًا من غير إدغام. عين الفواتح لها تفصيل، إذ يجوز فيها أربع أو ست حركات.',
            'It is word-based within a word and letter-based within an opening letter’s name. The heavy form merges the consonant with the following one. In the light form the consonant stays separate. The opening letter ʿayn has its own treatment, with four or six counts.',
        ),
        how: copy(
            'أطل صوت حرف المدّ ست حركات. بعده أعطِ الحرف المشدّد حقّه، أو انطق الحرف الساكن في نهاية اسم الحرف كما في «قَافْ».',
            'Hold the long vowel for six counts. Then give the doubled consonant its full articulation, or pronounce the final consonant with sukūn in a name such as ⁧قَافْ⁩.',
        ),
        join: copy('عند الوصل يكون سبب المدّ قائمًا في الأمثلة المعروضة، لأن السكون جزءٌ من بنية الكلمة أو اسم الحرف.', 'The cause remains when joining in the examples here because the sukūn is part of the word or letter name.'),
        stop: copy('عند الوقف يبقى مقدار المدّ في المواضع التي نوضّحها ست حركات، لأن السكون نفسه ثابت قبل الوقف وبعده.', 'At a stop, the positions taught here still take six counts because the permanent sukūn remains.'),
        examples: [
            { passage: one('1:7', 1, 9), title: copy('داخل كلمة · ألف قبل لام مشدّدة', 'Inside a word · alif before a doubled lām'),
                why: copy('في «ٱلضَّآلِّينَ» تأتي ألف المد قبل اللام المشدّدة. نمد الألف ست حركات، ثم ننطق اللام المشدّدة.', 'In ⁧ٱلضَّآلِّينَ⁩, the alif precedes a doubled lām. Hold the alif for six counts, then pronounce the doubled lām.'), listen: true },
            { passage: one('2:1', 2, 1), title: copy('في اسم حرف · اللام من «الم»', 'In a letter name · lām in ⁧الم⁩'),
                why: copy('نقرأ اسم اللام «لَامْ». بعد الألف ميم ساكنة تُدغم في أول «مِيمْ» عند وصل الاسمين. تُمد ألف «لَامْ» ست حركات.', 'Say the letter name ⁧لَامْ⁩. Its alif is followed by a mīm with sukūn that merges with the next mīm when joined. The alif lasts six counts.'), listen: true },
            { passage: one('50:1', 518, 1), title: copy('في اسم حرف · القاف من أول السورة', 'In a letter name · qāf at the start of the sūrah'),
                why: copy('نقرأ الحرف باسم «قَافْ». الألف يتلوها فاء ساكنة في هجاء الاسم، فتمد الألف ست حركات.', 'Read the letter name ⁧قَافْ⁩. A fāʾ with a permanent sukūn follows the alif in the name, so the alif lasts six counts.'), listen: true },
        ],
        questions: necessaryQuestions,
    },
    'silah-kubra': {
        title: copy('مدّ الصلة الكبرى', 'Major connection madd'),
        first: copy('هاء ضمير الغائب بين حرفين متحرّكين', 'A third-person singular pronoun hāʾ between two vowelled letters'),
        next: copy('همزة قطع في أول الكلمة التالية', 'A pronounced hamzah at the start of the next word'),
        symbols: 'هُۥٓ    هِۦٓ',
        rule: copy(
            'عند الوصل تُوصَل هاء الضمير المضمومة بواو مدّية، والمكسورة بياء مدّية، إذا وقعت الهاء بين متحرّكين وبدأت الكلمة التالية بهمزة قطع. تقع الإطالة على صوت الواو أو الياء بعد الهاء.',
            'When joining, a pronoun hāʾ between two vowelled letters takes an extra long wāw if it has a ḍammah, or a long yāʾ if it has a kasrah. When the next word starts with a pronounced hamzah, lengthen that connecting vowel.',
        ),
        terms: copy(
            'هاء الضمير هي الهاء في آخر الكلمة التي تشير إلى المفرد المذكر الغائب، مثل الهاء في «مَالَهُۥٓ». وتظهر علامة الصلة في هذه الشواهد على صورة واو صغيرة أو ياء صغيرة بعد الهاء.',
            'The pronoun hāʾ is a word-ending that refers to a single masculine third person, as in ⁧مَالَهُۥٓ⁩. The examples show the connecting vowel as a small wāw or yāʾ after the hāʾ.',
        ),
        how: copy(
            'انطق الهاء بحركتها، ثم أطل الصوت الموافق لها قبل الهمزة. في حفص من طريق الشاطبية تُمدّ الصلة أربعًا أو خمس حركات، على مقدار المد المنفصل في التلاوة نفسها.',
            'Pronounce the hāʾ with its vowel, then lengthen the matching sound before the hamzah. In Ḥafṣ via al-Shāṭibiyyah, use four or five counts, matching separated madd in the same recitation.',
        ),
        join: copy('عند الوصل يُسمع صوت المد بعد الهاء ثم تُنطق همزة الكلمة التالية.', 'When joining, you hear the long vowel after the hāʾ, followed by the next word’s hamzah.'),
        stop: copy('عند الوقف على هاء الضمير في هذه الأمثلة تُسكَّن الهاء وتسقط الصلة.', 'When stopping on the pronoun hāʾ in these examples, give the hāʾ a sukūn and omit the connecting vowel.'),
        examples: [
            { passage: two('104:3', 601, 3), title: copy('هاء مضمومة قبل همزة مفتوحة', 'Hāʾ with ḍammah before a hamzah with fatḥah'),
                why: copy('الهاء المضمومة في «مَالَهُۥٓ» تلي لامًا مفتوحة. عند وصلها بـ«أَخۡلَدَهُۥ» تقع الواو الصغيرة قبل همزة القطع، فيُمدّ صوت الواو.', 'The hāʾ with ḍammah in ⁧مَالَهُۥٓ⁩ follows a lām with fatḥah. When joining to ⁧أَخۡلَدَهُۥ⁩, lengthen the small wāw before the sounded hamzah.'), listen: true },
            { passage: two('20:31', 313, 2), title: copy('هاء مكسورة قبل همزة مفتوحة', 'Hāʾ with kasrah before a hamzah with fatḥah'),
                why: copy('الهاء في «بِهِۦٓ» مكسورة وقبلها باء مكسورة. عند وصلها بـ«أَزۡرِي» تكون الإطالة على صوت الياء الصغيرة بعد الهاء.', 'The hāʾ in ⁧بِهِۦٓ⁩ has kasrah and follows a bāʾ with kasrah. When joining to ⁧أَزۡرِي⁩, lengthen the small yāʾ sound after the hāʾ.'), listen: true },
            { passage: two('36:82', 445, 2), title: copy('هاء مضمومة قبل همزة مكسورة', 'Hāʾ with ḍammah before a hamzah with kasrah'),
                why: copy('آخر «أَمۡرُهُۥٓ» هاء مضمومة بعد راء مضمومة. أول «إِذَآ» همزة قطع مكسورة. الصلة هنا على الواو الصغيرة بعد هاء «أَمۡرُهُۥٓ».', 'In ⁧أَمۡرُهُۥٓ⁩, hāʾ and the rāʾ before it both have ḍammah. The next word, ⁧إِذَآ⁩, starts with a pronounced hamzah with kasrah. Lengthen the small wāw after the pronoun hāʾ.'), listen: true },
        ],
        questions: silahQuestions,
    },
} satisfies Record<string, TajweedRuleLesson>;
