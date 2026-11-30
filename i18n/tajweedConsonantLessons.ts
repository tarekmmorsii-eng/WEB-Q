import type { LessonPassage, LessonQuestion, Localized, TajweedRuleLesson } from './tajweedLessonTypes';

const wording = (ar: string, en: string): Localized => ({ ar, en });
const passage = (
    verse: LessonPassage['verse'], page: number, words: readonly number[], focus: readonly number[] = words,
): LessonPassage => ({ verse, page, words, focus });
const pageFour = (ayah: number, words: readonly number[], focus: readonly number[] = words) =>
    passage(`2:${ayah}`, 4, words, focus);
const question = (
    passage: LessonPassage, prompt: Localized, options: LessonQuestion['options'],
    correct: LessonQuestion['correct'], why: Localized,
): LessonQuestion => ({ passage, prompt, options, correct, why });
const letters = (a: string, b: string, c: string): LessonQuestion['options'] =>
    [wording(a, a), wording(b, b), wording(c, c)];

const doubledLetter = wording('أيّ حرف مشدّد تُطيل غنّته في الكلمة المحدّدة؟', 'Which doubled letter has the held ghunnah in the marked word?');
const nunWhy = wording('على النون شدّة. أظهر غنّتها من الخيشوم بمقدار حركتين.', 'The nūn has a shaddah. Hold its nasal resonance for two counts.');
const mimWhy = wording('على الميم شدّة. أطبق الشفتين للميم وأظهر غنّتها من الخيشوم حركتين.', 'The mīm has a shaddah. Close your lips for the mīm and hold its nasal resonance for two counts.');
const nasal = wording('الخيشوم', 'The nasal passage');
const twoCounts = wording('حركتان', 'Two counts');
const shaddah = wording('الشدّة', 'Shaddah');

// Instructional references: https://tajweed.quranpedia.net/lessons/show/content/24
// and https://tajweed.quranpedia.net/lessons/show/content/19.
const ghunnah = {
    title: wording('غنّة النون والميم المشدّدتين', 'Ghunnah on doubled nūn and mīm'),
    first: wording('ابحث عن نون أو ميم', 'Look for a nūn or mīm'),
    next: wording('تحقّق من وجود شدّة عليها', 'Check whether it has a shaddah'),
    symbols: 'نّ · مّ',
    rule: wording('إذا قرأت نونًا أو ميمًا مشدّدة، أظهر غنّتها بمقدار حركتين.', 'Hold the nasal resonance of a doubled nūn or mīm for two counts.'),
    terms: wording('الغنّة صوتٌ يخرج من الخيشوم ويلازم النون والميم. والشدّة تدلّ على أن الحرف مضاعف. في هذا الحكم تُسمع الغنّة بوضوح ويطول زمنها.', 'Ghunnah is the nasal resonance associated with nūn and mīm. A shaddah doubles the consonant. This lesson focuses on the clearly held resonance when either letter is doubled.'),
    how: wording('انطق النون من موضعها عند طرف اللسان، والميم بإطباق الشفتين. دَع الغنّة تخرج من الخيشوم حركتين، ثم انتقل إلى ما بعد الحرف بسلاسة.', 'Articulate nūn with the tip of the tongue and mīm with both lips closed. Let the nasal resonance last for two counts, then move smoothly onward.'),
    join: wording('عند الوصل أبقِ الغنّة على الحرف المشدّد وأكمل القراءة. لا تُحسب الحركتان من زمن الحركة التي قبل الحرف.', 'When joining, hold the resonance on the doubled consonant itself and then continue. Give the preceding vowel its ordinary length.'),
    stop: wording('إذا وقفت على كلمة فيها نون أو ميم مشدّدة بقيت غنّتها. وعند الوقف بالسكون على حرف مشدّد في آخر الكلمة يبقى التشديد وتُترك حركة الآخر أو تنوينه في مثل «صُمٌّ».', 'Keep the ghunnah when stopping on a word that contains a doubled nūn or mīm. In an ordinary sukūn stop on a final doubled consonant, retain the doubling and leave off the final vowel or tanwīn, as in Ṣummun.'),
    examples: [
        { passage: pageFour(20, [20, 21], [20]), title: wording('نون مشدّدة · البقرة ٢٠', 'Doubled nūn · Al-Baqarah 2:20'), why: nunWhy, listen: true },
        { passage: pageFour(17, [6, 7], [6]), title: wording('ميم مشدّدة · البقرة ١٧', 'Doubled mīm · Al-Baqarah 2:17'), why: mimWhy, listen: true },
        { passage: pageFour(18, [1, 2], [1]), title: wording('ميم مشدّدة في آخر الكلمة · البقرة ١٨', 'Doubled mīm at a word ending · Al-Baqarah 2:18'), why: wording('الغنّة على الميم المشدّدة. تنوين الضمّ فوقها علامة أخرى يُراعى حكمها عند الوصل.', 'The held ghunnah belongs to the doubled mīm. The tanwīn above it is a separate mark with its own rule when joining.'), listen: true },
    ],
    questions: [
        question(pageFour(20, [20, 21], [20]), doubledLetter, letters('ن', 'م', 'ل'), 0, nunWhy),
        question(pageFour(17, [6, 7], [6]), doubledLetter, letters('ل', 'م', 'ن'), 1, mimWhy),
        question(pageFour(18, [1, 2], [1]), wording('أيّ علامة تدلّ على أن الميم مضاعفة؟', 'Which mark tells you that the mīm is doubled?'), [wording('الضمّة', 'Ḍammah'), wording('التنوين', 'Tanwīn'), shaddah], 2, wording('الشدّة هي علامة التضعيف. التنوين المكتوب فوقها له حكمه عند الوصل.', 'The shaddah marks doubling. The tanwīn written above it has its own rule when joining.')),
        question(pageFour(21, [1, 2], [2]), wording('أين يخرج صوت الغنّة في النون المشدّدة؟', 'Where does the nasal resonance of the doubled nūn come from?'), [nasal, wording('الشفتان', 'The lips'), wording('أقصى الحلق', 'Deep in the throat')], 0, wording('صوت الغنّة من الخيشوم. طرف اللسان يشارك في نطق النون نفسها.', 'The resonance comes from the nasal passage. The tongue tip helps form the nūn itself.')),
        question(pageFour(23, [5, 6], [5]), wording('كيف يكون وضع الشفتين عند نطق الميم المشدّدة؟', 'What do the lips do for the doubled mīm?'), [wording('تنفرجان', 'Stay open'), wording('تنطبقان', 'Close together'), wording('تُعضّ الشفة السفلى', 'The lower lip touches the teeth')], 1, mimWhy),
        question(pageFour(24, [7, 8], [7]), wording('كم تستمرّ غنّة النون المشدّدة؟', 'How long do you hold the ghunnah on the doubled nūn?'), [wording('حركة واحدة', 'One count'), wording('ستّ حركات', 'Six counts'), twoCounts], 2, nunWhy),
        question(pageFour(24, [10, 11], [10]), doubledLetter, letters('س', 'ن', 'و'), 1, nunWhy),
        question(passage('114:4', 604, [3, 4], [4]), wording('أيّ صوت تحافظ عليه قبل الانتقال من النون إلى الألف؟', 'Which sound do you keep before moving from the nūn to the alif?'), [wording('صوت الغنّة', 'The nasal resonance'), wording('صوت القلقلة', 'The qalqalah release'), wording('صوت الراء', 'The rāʾ sound')], 0, nunWhy),
        question(passage('113:4', 604, [3, 4], [3]), wording('في الكلمة نون وفاء مشدّدتان. على أيّهما الغنّة؟', 'The word has a doubled nūn and fāʾ. Which one has ghunnah?'), letters('ف', 'ت', 'ن'), 2, wording('هذه الغنّة للنون المشدّدة. شدّة الفاء لا تجعلها حرف غنّة.', 'This ghunnah belongs to the doubled nūn. Doubling the fāʾ does not make it a ghunnah letter.')),
        question(passage('114:6', 604, [1, 2], [2]), wording('ما الذي يوجب إطالة الغنّة هنا؟', 'What tells you to hold the ghunnah here?'), [wording('النون الساكنة قبل الجيم', 'An unvowelled nūn before jīm'), wording('الشدّة على النون', 'The shaddah on the nūn'), wording('الكسرة على الجيم', 'The kasrah on the jīm')], 1, nunWhy),
        question(passage('108:1', 602, [1, 2], [1]), wording('أين تضع الحركتين في الكلمة المحدّدة؟', 'Which part of the marked word carries the two counts of ghunnah?'), [wording('غنّة النون المشدّدة', 'The resonance of the doubled nūn'), wording('كسرة الهمزة في أولها', 'The kasrah of the initial hamzah'), wording('فتحة النون', 'The fatḥah of the nūn')], 0, wording('الحركتان هنا زمن الغنّة في النون نفسها. وللألف بعدها زمن المدّ الخاص بها.', 'These two counts belong to the resonance on the nūn itself. The alif that follows has its own madd timing.')),
        question(passage('111:4', 603, [2, 3], [2]), doubledLetter, letters('ح', 'ل', 'م'), 2, mimWhy),
        question(pageFour(18, [1], [1]), wording('عند الوقف بالسكون، ماذا يبقى على الميم؟', 'At an ordinary sukūn stop, what remains on the mīm?'), [wording('تنوين الضمّ فقط', 'Only the final tanwīn'), wording('التشديد والغنّة', 'The doubling and ghunnah'), wording('ضمّة واحدة بدل الغنّة', 'A single ḍammah replacing the ghunnah')], 1, wording('عند الوقف بالسكون تترك تنوين الضمّ وتحافظ على الميم مشدّدة مع الغنّة.', 'At a sukūn stop, leave off the final tanwīn and retain the doubled mīm with its ghunnah.')),
        question(passage('108:3', 602, [1, 2], [1]), wording('هل تبقى غنّة النون عند وصل الكلمة بما بعدها؟', 'Does the doubled nūn retain its ghunnah when you continue to the next word?'), [wording('نعم، تبقى على النون المشدّدة', 'Yes, it remains on the doubled nūn'), wording('تزول بسبب الشين', 'It disappears because of the shīn'), wording('تنتقل إلى الشين', 'It moves to the shīn')], 0, wording('الشين في الكلمة التالية لا تغيّر غنّة النون المشدّدة في هذا الشاهد.', 'The shīn in the next word does not change the ghunnah of the doubled nūn here.')),
        question(passage('110:2', 603, [2, 3], [2]), wording('بأيّ علامة تميّز النون المطلوبة في الكلمة؟', 'Which mark identifies the nūn being studied?'), [wording('الكسرة', 'Kasrah'), wording('السكون', 'Sukūn'), shaddah], 2, nunWhy),
        question(passage('110:3', 603, [5, 6], [5]), doubledLetter, letters('ه', 'ن', 'ك'), 1, nunWhy),
        question(passage('86:3', 591, [1, 2], [1]), wording('أيّ خطأ يجب تجنّبه عند قراءة النون المشدّدة؟', 'Which mistake should you avoid on the doubled nūn?'), [wording('إسقاط غنّتها', 'Dropping its nasal resonance'), wording('إظهار شدّتها', 'Pronouncing the doubling'), wording('إخراج غنّتها من الخيشوم', 'Letting the resonance come through the nose')], 0, nunWhy),
        question(passage('89:14', 593, [1, 2], [1]), wording('ما الفرق بين الحرف المشدّد في الكلمتين؟', 'How do the doubled letters in these two words differ?'), [wording('الباء وحدها لها غنّة', 'Only the bāʾ has ghunnah'), wording('كلاهما له غنّة حركتين', 'Both have two counts of ghunnah'), wording('النون لها الغنّة المطلوبة والباء لا', 'The nūn has the held ghunnah and the bāʾ does not')], 2, wording('الغنّة صفة للنون والميم. شدّة الباء هنا لا تدلّ على غنّة.', 'Ghunnah belongs to nūn and mīm. The shaddah on the bāʾ does not indicate ghunnah.')),
        question(passage('114:3', 604, [1, 2], [2]), wording('أيّ وصف يجمع العلامة وطريقة القراءة؟', 'Which choice identifies both the mark and how to read it?'), [wording('نون ساكنة مع قلقلة', 'An unvowelled nūn with qalqalah'), wording('نون مشدّدة بغنّة حركتين', 'A doubled nūn with two counts of ghunnah'), wording('ميم مشدّدة بغنّة حركتين', 'A doubled mīm with two counts of ghunnah')], 1, nunWhy),
        question(pageFour(23, [4, 5, 6], [5]), wording('ما الذي تحدّده قبل تطبيق الحكم؟', 'What do you identify before applying the rule?'), [wording('الميم التي فوقها شدّة', 'The mīm that carries the shaddah'), wording('أول حرف في الكلمة التالية', 'The first letter of the next word'), wording('حركة الكلمة السابقة', 'The vowel on the preceding word')], 0, mimWhy),
    ],
} satisfies TajweedRuleLesson;

const heavy = wording('التفخيم', 'Tafkhīm (heavy)');
const light = wording('الترقيق', 'Tarqīq (light)');
const ghunnahSound = wording('الغنّة', 'Ghunnah');
const heavyOrLight = wording('كيف تُقرأ الراء في الكلمة المحدّدة عند الوصل؟', 'How do you pronounce the rāʾ in the marked word when joining?');
const heavyLetterWhy = (arLetter: string, enLetter: string): Localized =>
    wording(`حرف ${arLetter} من حروف الاستعلاء، فيبقى مفخّمًا.`, `${enLetter} is one of the istiʿlāʾ letters, so it stays heavy.`);
const raFathah = wording('الراء مفتوحة هنا، وفتح الراء من أحوال التفخيم.', 'The rāʾ has fatḥah here, which makes it heavy.');
const raDammah = wording('الراء مضمومة هنا، وضمّ الراء من أحوال التفخيم.', 'The rāʾ has ḍammah here, which makes it heavy.');
const raKasrah = wording('الراء مكسورة هنا، والكسر من أحوال ترقيقها.', 'The rāʾ has kasrah here, which makes it light.');
const raSakinFathah = wording('الراء ساكنة ويسبقها حرف مفتوح في الكلمة نفسها، فتُفخّم.', 'The rāʾ has sukūn after a fatḥah in the same word, so it is heavy.');

// Instructional references: https://tajweed.quranpedia.net/lessons/show/content/20
// and https://tajweed.quranpedia.net/lessons/show/content/29.
const tafkhim = {
    title: wording('التفخيم', 'Tafkhīm'),
    first: wording('ميّز حرف الاستعلاء من الراء', 'Distinguish an istiʿlāʾ letter from rāʾ'),
    next: wording('في الراء انظر إلى حركتها وسياقها', 'For rāʾ, check its vowel and context'),
    symbols: 'خ · ص · ض · غ · ط · ق · ظ',
    rule: wording('تُفخَّم حروف «خُصَّ ضَغْطٍ قِظْ» في جميع أحوالها، وتختلف درجة التفخيم. أمّا الراء فتُفخَّم أو تُرقَّق بحسب حركتها وما يحيط بها.', 'The seven letters gathered in khuṣṣa ḍaghṭin qiẓ remain heavy, though the degree varies. Rāʾ alternates between heavy and light depending on its vowel and context.'),
    terms: wording('التفخيم تغليظ صوت الحرف، والترقيق تخفيفه. حروف الاستعلاء السبعة هي الخاء والصاد والضاد والغين والطاء والقاف والظاء. يتناول الدرس بعض أمثلة الراء، والتلوين في المصحف دليل على مواضع مختارة.', 'Tafkhīm means making a consonant sound heavy. Tarqīq means making it light. The seven istiʿlāʾ letters are khāʾ, ṣād, ḍād, ghayn, ṭāʾ, qāf and ẓāʾ. The lesson includes common examples of rāʾ. The muṣḥaf marks selected examples with colour.'),
    how: wording('انطق الحرف من مخرجه مع تغليظ صوته. في حروف الاستعلاء يرتفع أقصى اللسان. حافظ على حركة الحرف كما هي، ومن صور الراء السهلة أن المفتوحة والمضمومة مفخّمتان والمكسورة مرقّقة.', 'Keep the letter’s own point of articulation while giving it a heavy sound. The back of the tongue rises on an istiʿlāʾ letter. Keep its original vowel. A rāʾ with fatḥah or ḍammah is heavy, while a rāʾ with kasrah is light.'),
    join: wording('عند الوصل اعتمد الحركة المنطوقة. من الحالات الشائعة تفخيم الراء الساكنة إذا سبقها فتح أو ضم، وترقيقها بعد كسر أصلي في الكلمة نفسها إذا لم يلها حرف استعلاء في الكلمة.', 'When joining, use the vowel that is actually pronounced. An unvowelled rāʾ is heavy after fatḥah or ḍammah. One common light case is an unvowelled rāʾ after an original kasrah in the same word, with no following istiʿlāʾ letter in that word.'),
    stop: wording('إذا سكنت الراء في آخر الكلمة بسبب الوقف فأعد النظر في حكمها. في «قَدِيرٌ» تُفخَّم الراء في الوصل لضمّها، وتُرقَّق عند الوقف بالسكون لوقوعها بعد ياء ساكنة.', 'For a final rāʾ that takes sukūn when you stop, check its context again. In qadīr, the rāʾ is heavy when joining because of the ḍammah, and light at a sukūn stop because a still yāʾ precedes it.'),
    examples: [
        { passage: pageFour(17, [3, 4, 5], [4]), title: wording('تفخيم القاف · البقرة ١٧', 'Heavy qāf · Al-Baqarah 2:17'), why: heavyLetterWhy('القاف', 'Qāf'), listen: true },
        { passage: pageFour(22, [3, 4, 5], [4]), title: wording('راء ساكنة بعد فتح · البقرة ٢٢', 'Rāʾ with sukūn after fatḥah · Al-Baqarah 2:22'), why: raSakinFathah, listen: true },
        { passage: pageFour(20, [24, 25], [25]), title: wording('الراء عند الوصل والوقف · البقرة ٢٠', 'Rāʾ when joining and stopping · Al-Baqarah 2:20'), why: wording('في «قَدِيرٌ» تُفخَّم الراء في الوصل وتُرقَّق عند الوقف بالسكون. التسجيل الكامل ينتهي عند رأس الآية.', 'The rāʾ in qadīr is heavy when joining and light when stopping with sukūn. The full recording ends at the verse boundary.'), listen: true },
    ],
    questions: [
        question(pageFour(17, [3, 4], [4]), wording('أيّ حرف من حروف الاستعلاء في الكلمة؟', 'Which letter in the marked word belongs to the istiʿlāʾ group?'), letters('ق', 'س', 'د'), 0, heavyLetterWhy('القاف', 'Qāf')),
        question(pageFour(18, [1, 2], [1]), wording('أيّ حرف يبقى مفخّمًا في هذه الكلمة؟', 'Which letter remains heavy in the marked word?'), letters('م', 'ص', 'ن'), 1, heavyLetterWhy('الصاد', 'Ṣād')),
        question(pageFour(20, [10, 11], [11]), wording('أيّ حرف ساكن هنا من حروف الاستعلاء؟', 'Which letter here has sukūn and belongs to the istiʿlāʾ group?'), letters('ل', 'م', 'ظ'), 2, heavyLetterWhy('الظاء', 'Ẓāʾ')),
        question(passage('1:6', 1, [1, 2], [2]), wording('أيّ حرفين في الكلمة من حروف الاستعلاء؟', 'Which pair in the marked word belongs to the istiʿlāʾ group?'), letters('ص · ط', 'ص · ر', 'ر · ط'), 0, wording('الصاد والطاء من حروف الاستعلاء. الراء هنا مفتوحة فتُفخّم بحكم حركتها.', 'Ṣād and ṭāʾ are istiʿlāʾ letters. The rāʾ is also heavy here because it has fatḥah.')),
        question(pageFour(19, [13, 14], [14]), wording('هل تغيّر كسرة القاف حكم تفخيمها؟', 'Does the kasrah make this qāf light?'), [wording('نعم، تزيل التفخيم', 'Yes, it makes the qāf light'), wording('تبقى مفخّمة لأنها من حروف الاستعلاء', 'It stays heavy because it is an istiʿlāʾ letter'), wording('تجعلها حرف قلقلة ساكنًا', 'It makes it an unvowelled qalqalah letter')], 1, heavyLetterWhy('القاف', 'Qāf')),
        question(pageFour(17, [12, 13], [13]), heavyOrLight, [light, ghunnahSound, heavy], 2, raFathah),
        question(pageFour(17, [12, 13], [12]), heavyOrLight, [light, heavy, ghunnahSound], 0, raKasrah),
        question(pageFour(21, [3, 4], [4]), wording('لماذا تُفخَّم الراء في الكلمة المحدّدة؟', 'Why is the rāʾ in the marked word heavy?'), [wording('لأن عليها كسرة', 'It has kasrah'), wording('لأن عليها فتحة', 'It has fatḥah'), wording('لأن عليها سكونًا بعد الكسرة', 'It has sukūn after kasrah')], 1, raFathah),
        question(passage('97:4', 598, [2, 3], [3]), wording('ما سبب تفخيم الراء المشدّدة هنا؟', 'What makes this doubled rāʾ heavy?'), [wording('الكسرة على الراء', 'Its kasrah'), wording('الشدة وحدها', 'Its shaddah alone'), wording('الضمّة على الراء', 'Its ḍammah')], 2, raDammah),
        question(pageFour(22, [3, 4], [4]), wording('لماذا تُفخَّم الراء الساكنة هنا؟', 'Why is the unvowelled rāʾ heavy here?'), [wording('لأن قبلها فتحًا في الكلمة', 'It follows a fatḥah in this word'), wording('لأن بعدها ضمّة', 'It is followed by a ḍammah'), wording('لأن كل راء ساكنة مفخّمة', 'Every unvowelled rāʾ is heavy')], 0, raSakinFathah),
        question(pageFour(22, [15, 16], [16]), wording('أيّ وصف صحيح للراء والقاف في هذه الكلمة؟', 'Which description fits the rāʾ and qāf in this word?'), [wording('كلاهما مرقّق', 'Both are light'), wording('الراء مرقّقة والقاف مفخّمة', 'The rāʾ is light and the qāf is heavy'), wording('الراء مفخّمة والقاف مرقّقة', 'The rāʾ is heavy and the qāf is light')], 1, wording('الراء مكسورة فتُرقّق. والقاف من حروف الاستعلاء فتُفخّم.', 'The rāʾ has a kasrah, so it is light. Qāf is an istiʿlāʾ letter, so it is heavy.')),
        question(passage('6:7', 128, [5, 6], [6]), wording('الراء ساكنة بعد كسر. ما الذي يفسّر تفخيمها هنا؟', 'The rāʾ has sukūn after a kasrah. Why is it heavy here?'), [wording('قبلها همزة وصل', 'A hamzat al-waṣl precedes it'), wording('عليها ضمّة عند الوصل', 'It takes ḍammah when joining'), wording('بعدها طاء في الكلمة نفسها', 'A ṭāʾ follows it in the same word')], 2, wording('بعد الراء الساكنة طاء مفتوحة من حروف الاستعلاء في الكلمة نفسها، فتُفخّم الراء في هذا الشاهد.', 'The unvowelled rāʾ is followed in the same word by an open ṭāʾ, an istiʿlāʾ letter. The rāʾ is heavy in this example.')),
        question(pageFour(24, [12, 13], [13]), heavyOrLight, [light, heavy, ghunnahSound], 0, raKasrah),
        question(pageFour(20, [24, 25], [25]), wording('إذا وصلت هذه الكلمة بما بعدها، كيف تُقرأ الراء؟', 'If you continue past this word, how is the rāʾ read?'), [light, heavy, ghunnahSound], 1, wording('عند الوصل تظهر ضمّة الراء، فتُفخَّم.', 'In connected recitation, the rāʾ has ḍammah, so it is heavy.')),
        question(pageFour(20, [24, 25], [25]), wording('ما سبب ترقيق الراء إذا وقفت على الكلمة بالسكون؟', 'What makes the rāʾ light when you stop on the word with sukūn?'), [wording('قبلها ألف مدّيّة', 'Alif madd precedes it'), wording('تظلّ مضمومة', 'It keeps its ḍammah'), wording('تصير ساكنة بعد ياء مدّيّة', 'It takes sukūn after a yāʾ madd')], 2, wording('عند الوقف بالسكون تسكن الراء. ياء المدّ ساكنة قبلها فتُرقّق الراء في هذا الموضع.', 'At a sukūn stop the rāʾ loses its vowel. The still yāʾ madd before it makes the rāʾ light here.')),
        question(passage('108:2', 602, [2, 3], [3]), wording('كيف تُقرأ الراء في آخر هذه الآية عند الوقف بالسكون؟', 'How is the rāʾ at the end of this verse read at a sukūn stop?'), [heavy, light, ghunnahSound], 0, raSakinFathah),
        question(passage('1:7', 1, [5, 6], [5]), wording('ما حكم الراء في الكلمة المحدّدة عند الوصل والوقف بالسكون؟', 'What happens to the rāʾ here when joining and at a sukūn stop?'), [wording('مفخّمة في الحالتين', 'Heavy in both cases'), wording('مرقّقة في الحالتين', 'Light in both cases'), wording('مرقّقة وصلًا ومفخّمة وقفًا', 'Light when joining and heavy at a stop')], 1, wording('هي مكسورة وصلًا وساكنة بعد ياء ساكنة وقفًا، فتُرقَّق في الحالتين.', 'It has kasrah when joining and takes sukūn after a still yāʾ at a stop. It is light in both cases.')),
        question(passage('1:7', 1, [8, 9], [9]), wording('أيّ حرف في أول الكلمة بعد لام التعريف من حروف الاستعلاء؟', 'Which letter after the definite article belongs to the istiʿlāʾ group?'), letters('د', 'ل', 'ض'), 2, heavyLetterWhy('الضاد', 'Ḍād')),
        question(pageFour(19, [17, 18], [18]), wording('هل يبقى حرف الطاء مفخّمًا إذا وقف القارئ عليه بالسكون؟', 'Does the ṭāʾ remain heavy if the reader stops on it with sukūn?'), [wording('نعم، لأنه من حروف الاستعلاء', 'Yes, it is an istiʿlāʾ letter'), wording('لا، لأن الوقف يرقّق كل حرف ساكن', 'No, a stop makes every unvowelled letter light'), wording('لا، لأنه حرف قلقلة', 'No, it is a qalqalah letter')], 0, wording('الطاء حرف استعلاء في الوصل والوقف. وعند الوقف بالسكون يظهر أيضًا أثر القلقلة.', 'Ṭāʾ stays heavy when joining or stopping. At a sukūn stop it also takes qalqalah.')),
        question(passage('89:14', 593, [2, 3], [3]), wording('أيّ حرف بعد الراء الساكنة يؤثّر في حكمها هنا؟', 'Which letter after the unvowelled rāʾ affects its pronunciation here?'), letters('د', 'ص', 'م'), 1, wording('الصاد المفتوحة بعد الراء من حروف الاستعلاء، فتُفخّم الراء في هذا الموضع.', 'The following ṣād with fatḥah is an istiʿlāʾ letter, making the rāʾ heavy here.')),
    ],
} satisfies TajweedRuleLesson;

const bouncingLetter = wording('أيّ حرف تُظهر قلقَلته في الكلمة المحدّدة؟', 'Which letter takes qalqalah in the marked word?');
const atStop = wording('عند الوقف بالسكون', 'At a sukūn stop');
const inBoth = wording('عند الوصل والوقف', 'When joining and when stopping');
const onlyInFlow = wording('عند الوصل فقط', 'Only when joining');
const stationary = wording('حرف قلقلة ساكن', 'An unvowelled qalqalah letter');
const qalqalahReason = (arLetter: string, enLetter: string): Localized =>
    wording(`حرف ${arLetter} ساكن هنا، وهو من حروف «قُطْبُ جَدٍّ».`, `${enLetter} has no vowel here and is one of the five qalqalah letters.`);
const qalqalahStopReason = (arLetter: string, enLetter: string): Localized =>
    wording(`عند الوقف بالسكون تسكّن حرف ${arLetter} في آخر الكلمة وتؤدي قلقَلته.`, `An ordinary stop gives the final ${enLetter} sukūn, so release it with qalqalah.`);

// Instructional reference: https://tajweed.quranpedia.net/lessons/show/content/19.
const qalqalah = {
    title: wording('القلقلة', 'Qalqalah'),
    first: wording('ابحث عن حرف من «قُطْبُ جَدٍّ»', 'Find one of the five qalqalah letters'),
    next: wording('تحقّق من سكونه في القراءة', 'Check that it has no vowel in the recitation'),
    symbols: 'ق · ط · ب · ج · د',
    rule: wording('تظهر القلقلة على أحد حروف «قُطْبُ جَدٍّ» إذا كان ساكنًا في القراءة، سواء أكان السكون أصليًّا أم عارضًا بسبب الوقف.', 'Qalqalah is the audible release of one of the five letters when it has sukūn, inherent or introduced by stopping.'),
    terms: wording('القاف والطاء والباء والجيم والدال هي حروف القلقلة. تجمعها عبارة «قُطْبُ جَدٍّ». والمراد بالسكون هنا خلوّ الحرف من الحركة في النطق.', 'The five letters are qāf, ṭāʾ, bāʾ, jīm and dāl. The mnemonic quṭbu jaddin gathers them. Sukūn means that no vowel follows the consonant in pronunciation.'),
    how: wording('أغلق مخرج الحرف ثم حرّره لتُسمع نبرته القصيرة. احذر توليد فتحة أو ضمّة أو كسرة بعد الحرف.', 'Close the point of articulation and then release it to make the short bounce audible. Keep the release free of an added vowel.'),
    join: wording('في الوصل تظهر القلقلة على الحرف الساكن، مثل الجيم في «تَجْعَلُوا». أمّا حرف القلقلة المتحرّك فيُقرأ بحركته.', 'In connected recitation, apply qalqalah to a letter that already has sukūn, such as the jīm in tajʿalū. Read a vowelled qalqalah letter with its vowel.'),
    stop: wording('يؤدي الوقف بالسكون على آخر الكلمة إلى قلقلة حرفها الأخير إن كان من الحروف الخمسة. ويكون أثرها أوضح إذا وقفت على حرف مشدّد مثل الباء في «وَتَبَّ».', 'At a sukūn stop, a final letter from this group takes qalqalah. The release is especially clear when the final letter is doubled, as with the bāʾ in wa-tabb.'),
    examples: [
        { passage: pageFour(22, [18, 19, 20], [19]), title: wording('سكون في وسط الكلمة · البقرة ٢٢', 'Sukūn within a word · Al-Baqarah 2:22'), why: qalqalahReason('الجيم', 'Jīm'), listen: true },
        { passage: passage('86:1', 591, [1, 2], [2]), title: wording('قاف عند الوقف · الطارق ١', 'Qāf at a stop · Aṭ-Ṭāriq 86:1'), why: qalqalahStopReason('القاف', 'qāf'), listen: true },
        { passage: passage('111:1', 603, [4, 5], [5]), title: wording('باء مشدّدة عند الوقف · المسد ١', 'Doubled bāʾ at a stop · Al-Masad 111:1'), why: wording('في آخر الآية باء مشدّدة. عند الوقف عليها تبقى شدّتها وتسمع القلقلة من غير حركة بعدها.', 'The verse ends on a doubled bāʾ. When stopping, keep the doubling and hear the release without adding a vowel.'), listen: true },
    ],
    questions: [
        question(pageFour(22, [18, 19], [19]), bouncingLetter, letters('ج', 'ع', 'ل'), 0, qalqalahReason('الجيم', 'Jīm')),
        question(pageFour(17, [16, 17], [17]), bouncingLetter, letters('ص', 'ب', 'ر'), 1, qalqalahReason('الباء', 'Bāʾ')),
        question(pageFour(19, [8, 9], [9]), wording('لماذا تظهر القلقلة على الجيم؟', 'Why does the jīm take qalqalah?'), [wording('الجيم مشدّدة', 'It has a shaddah'), wording('الجيم في آخر الكلمة', 'It ends the word'), stationary], 2, qalqalahReason('الجيم', 'Jīm')),
        question(pageFour(20, [3, 4], [4]), bouncingLetter, letters('ب', 'ص', 'ط'), 0, qalqalahReason('الباء', 'Bāʾ')),
        question(pageFour(21, [8, 9], [9]), wording('أيّ حرف من الكلمة يجمع السكون وكونه من حروف القلقلة؟', 'Which letter in the word has sukūn and belongs to the qalqalah set?'), letters('ق', 'ب', 'ك'), 1, qalqalahReason('الباء', 'Bāʾ')),
        question(pageFour(23, [7, 8], [8]), bouncingLetter, letters('د', 'ع', 'ب'), 2, qalqalahReason('الباء', 'Bāʾ')),
        question(pageFour(23, [12, 13, 14], [13]), wording('أين تقع القلقلة في الكلمة المحدّدة؟', 'Where is the qalqalah in the marked word?'), [wording('على الدال الساكنة قبل العين', 'On the unvowelled dāl before ʿayn'), wording('على العين بعد الدال', 'On the ʿayn after dāl'), wording('على الواو في آخر الكلمة', 'On the final wāw')], 0, qalqalahReason('الدال', 'Dāl')),
        question(passage('105:2', 601, [1, 2], [2]), wording('أيّ حرف ساكن هنا يحتاج إلى القلقلة؟', 'Which unvowelled letter here takes qalqalah?'), letters('ي', 'ل', 'ج'), 2, qalqalahReason('الجيم', 'Jīm')),
        question(passage('110:2', 603, [2, 3], [3]), bouncingLetter, letters('خ', 'د', 'ل'), 1, qalqalahReason('الدال', 'Dāl')),
        question(passage('112:3', 604, [1, 2, 3, 4], [2]), wording('متى تُقلقل الدال المحدّدة؟', 'When does the marked dāl take qalqalah?'), [inBoth, atStop, onlyInFlow], 0, wording('الدال في «يَلِدْ» ساكنة في الوصل. وتبقى ساكنة إذا وقف القارئ على الكلمة.', 'The dāl in yalid already has sukūn in connected recitation. It keeps it if the reader stops on this word.')),
        question(passage('112:3', 604, [2, 3, 4], [2, 4]), wording('أيّ حرف مشترك بين الموضعين له قلقلة؟', 'Which letter in both marked words takes qalqalah?'), letters('ل', 'ي', 'د'), 2, wording('الدال ساكنة في آخر «يَلِدْ» وآخر «يُولَدْ».', 'The dāl has sukūn at the end of both yalid and yūlad.')),
        question(passage('86:1', 591, [1, 2], [2]), wording('متى تظهر قلقلة القاف في هذه الكلمة؟', 'When does the qāf in this word take qalqalah?'), [inBoth, atStop, onlyInFlow], 1, qalqalahStopReason('القاف', 'qāf')),
        question(passage('85:20', 590, [3, 4], [4]), wording('عند الوقف على الكلمة، أيّ حرف تسمع قلقَلته؟', 'When stopping on the marked word, which letter takes qalqalah?'), letters('ط', 'ح', 'م'), 0, qalqalahStopReason('الطاء', 'ṭāʾ')),
        question(passage('111:1', 603, [4, 5], [5]), wording('ماذا يميّز القلقلة في آخر هذه الآية عند الوقف؟', 'What makes the qalqalah at the end of this verse more pronounced when stopping?'), [wording('وقوع تنوين بعد الباء', 'Tanwīn after the bāʾ'), wording('كون الباء مكسورة', 'A kasrah on the bāʾ'), wording('الوقف على الباء المشدّدة', 'Stopping on a doubled bāʾ')], 2, wording('الباء في «وَتَبَّ» مشدّدة. عند الوقف عليها لا تُقرأ الفتحة وتبقى الشدّة.', 'The final bāʾ in wa-tabb has a shaddah. At a stop, retain the doubling and leave off the fatḥah.')),
        question(passage('111:4', 603, [2, 3], [3]), wording('ماذا يحدث للباء عند الوقف بالسكون على الآية؟', 'What happens to the bāʾ when stopping on the verse with sukūn?'), [wording('تبقى مكسورة', 'It keeps its kasrah'), wording('تصير ساكنة فتُقلقل', 'It takes sukūn and qalqalah'), wording('تسقط من النطق', 'It is omitted from recitation')], 1, qalqalahStopReason('الباء', 'bāʾ')),
        question(pageFour(19, [8, 9], [8]), wording('ما حكم القاف عند وصل الكلمة بما بعدها؟', 'How do you read the qāf when joining the marked word to the next one?'), [wording('تُقرأ بحركتها من دون قلقلة سكون', 'It retains its vowel, so there is no sukūn release'), wording('تُسكّن وتُقلقل', 'Give it sukūn and qalqalah'), wording('تُحذف من النطق', 'Omit it')], 0, wording('القاف في «وَبَرْقٌ» متحرّكة عند الوصل. الوقف بالسكون هو الذي يجعلها ساكنة.', 'The qāf in wa-barqun is vowelled when joining. An ordinary stop gives it sukūn.')),
        question(pageFour(17, [4, 5], [4]), wording('هل تُقلقل القاف المفتوحة عند الوصل؟', 'Does this vowelled qāf take qalqalah when joining?'), [wording('نعم، لأن القاف مفخّمة', 'Yes, because qāf is heavy'), wording('نعم، لأن بعدها دالًا', 'Yes, because dāl follows it'), wording('لا، لأن القاف متحرّكة هنا', 'No, the qāf is vowelled here')], 2, wording('يتطلّب هذا الأداء سكون حرف القلقلة. القاف مفتوحة في هذا الموضع.', 'Qalqalah needs an unvowelled letter. The qāf here has a fatḥah.')),
        question(pageFour(22, [19], [19]), wording('أيّ أداء صحيح للجيم الساكنة؟', 'How should you release the unvowelled jīm?'), [wording('أضف فتحة قصيرة', 'Add a short fatḥah'), wording('حرّر المخرج من غير إضافة حركة', 'Release it without adding a vowel'), wording('حوّلها إلى غنّة', 'Replace it with nasal resonance')], 1, wording('القلقلة نبرة قصيرة للحرف الساكن، ويُحافظ فيها على سكون الحرف.', 'Qalqalah is a short release on the consonant, with its sukūn retained.')),
        question(pageFour(23, [4], [4]), wording('إذا وقفت اضطرارًا على هذه الكلمة بالسكون، فأين القلقلة؟', 'If you have to stop on this word with sukūn, which letter takes qalqalah?'), letters('ب', 'ر', 'ي'), 0, qalqalahStopReason('الباء', 'bāʾ')),
        question(passage('113:5', 604, [4, 5], [5]), wording('ما الشرطان اللذان تحقّقا في الدال عند الوقف؟', 'Which two conditions apply to the dāl when you stop here?'), [wording('يليها حرف مدّ وهي مشدّدة', 'Doubling and a following madd'), wording('تسبقها حركة وهي مضمومة', 'A preceding vowel and its own ḍammah'), wording('هي حرف قلقلة وصارت ساكنة', 'It is a qalqalah letter and takes sukūn')], 2, qalqalahStopReason('الدال', 'dāl')),
    ],
} satisfies TajweedRuleLesson;

export const tajweedConsonantLessons = { ghunnah, qalqalah, tafkhim } satisfies Record<string, TajweedRuleLesson>;
