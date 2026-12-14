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

const earth = passage('2:22', 4, [3, 4, 5], 4);
const sky = passage('2:19', 4, [3, 4, 5], 4);
const theyWere = passage('2:10', 3, [10, 11, 12], 11);
const straightPath = passage('1:6', 1, [1, 2, 3], 2);
const upright = passage('1:6', 1, [1, 2, 3], 3);
const fruit = passage('2:22', 4, [14, 15, 16], 15);
const made = passage('2:22', 4, [18, 19, 20], 19);
const believed = passage('2:13', 3, [3, 4, 5], 4);
const people = passage('2:13', 3, [6, 7, 8], 7);
const said = passage('2:13', 3, [7, 8, 9], 8);
const disbelieved = passage('2:26', 5, [21, 22, 23], 22);
const those = passage('2:27', 5, [17, 18, 19], 18);
const doIt = passage('2:24', 4, [2, 3, 4], 3);
const nameOfAllah = passage('2:26', 5, [1, 2, 3], 2);
const ifNot = passage('2:24', 4, [1, 2, 3], 1);

const death = passage('2:19', 4, [15, 16, 17], 16);
const stones = passage('2:24', 4, [10, 11, 12], 11);
const religion = passage('5:3', 107, [49, 50, 51], 50);
const stature = passage('7:69', 159, [21, 22, 23], 22);
const thus = passage('22:60', 339, [1, 2], 1);
const rivers = passage('2:25', 5, [11, 12, 13], 12);
const before = passage('2:25', 5, [23, 24, 25], 24);
const similar = passage('2:25', 5, [26, 27, 28], 27);
const purified = passage('2:25', 5, [30, 31, 32], 31);
const heavens = passage('2:29', 5, [14, 15, 16], 15);
const forYou = passage('2:30', 6, [21, 22, 23], 22);
const onEarth = passage('2:27', 5, [16, 17, 18], 17);
const diviningArrows = passage('5:3', 107, [27, 28, 29], 28);

const alif = tr('الألف', 'Alif');
const lam = tr('اللام', 'Lām');
const waw = tr('الواو', 'Wāw');
const hamzatWasl = tr('همزة الوصل', 'Hamzat al-waṣl');
const endingAlif = tr('ألف مكتوبة بعد واو الجماعة', 'An alif written after the plural wāw');
const solarLam = tr('لام التعريف الشمسية', 'Solar lām of the definite article');
const fatha = tr('الفتحة', 'Fatḥah');
const damma = tr('الضمة', 'Ḍammah');
const kasra = tr('الكسرة', 'Kasrah');
const sukun = tr('السكون', 'Sukūn');

// Source color key and Quran.com word layout: https://api-docs.quran.com/docs/tutorials/fonts/font-rendering/
// Pronunciation: Hidayat al-Qari, chapter on hamzat al-wasl, and
// https://www.islamweb.net/eschool/tajweed/ShowLesson.php?REF_ID=RES-B897AFD5-2221-EFDA-73FA-DA1EDEAFF815&lang=A
const silentQuestions = [
    question(earth, tr('ما الذي يسقط نطقه في أول «الأرض» عند وصلها بـ«لكم»؟', 'What drops out at the start of الْأَرْضَ when joined to لَكُمُ؟'),
        [hamzatWasl, lam, tr('همزة «أرض»', 'The hamzah of أَرْض')], 0,
        tr('تسقط همزة «أل» الأولى في الوصل. تُنطق بعدها اللام القمرية ثم همزة «أرض».',
            'The first hamzah in al- drops in joined reading. Then pronounce the lunar lām and the hamzah of أَرْض.')),
    question(earth, tr('لو ابتدأت بكلمة «الأرض» في التدريب، كيف تبدأ؟', 'If you begin on الْأَرْضَ in practice, how do you start?'),
        [tr('باللام وحدها', 'With the lām alone'), tr('بهمزة الوصل المفتوحة', 'With hamzat al-waṣl and fatḥah'), tr('بهمزة الوصل المكسورة', 'With hamzat al-waṣl and kasrah')], 1,
        tr('عند الابتداء تُنطق همزة «أل» بفتحة، ثم تُنطق اللام القمرية.', 'When beginning here, pronounce the hamzah of al- with fatḥah, followed by the lunar lām.')),
    question(earth, tr('أيّ همزة تبقى منطوقة عند وصل «لكم الأرض»؟', 'Which hamzah is still pronounced when joining لَكُمُ الْأَرْضَ؟'),
        [tr('الهمزة الأولى', 'The first hamzah'), tr('كلتا الهمزتين', 'Both hamzahs'), tr('همزة «أرض» بعد اللام', 'The hamzah of أَرْض after the lām')], 2,
        tr('همزة «أرض» همزة قطع. الباقية في النطق عند الوصل هي الهمزة التي بعد اللام.', 'The hamzah of أَرْض is hamzat al-qaṭʿ, so the hamzah after the lām remains audible in joined reading.')),
    question(sky, tr('لماذا لا تسمع لام «أل» مستقلة في «السَّماء»؟', 'Why is there no separate lām sound in السَّمَاءِ؟'),
        [tr('لأن السين حرف شمسي مدغمٌ فيه', 'Sīn is a solar letter and the lām merges into it'), tr('لأن اللام قمرية', 'The lām is lunar'), tr('بسبب الهمزة في آخر الكلمة', 'Because of the final hamzah')], 0,
        tr('السين حرف شمسي. تُدغم اللام فيها وتُقرأ السين مشدّدة.', 'Sīn is a solar letter. The lām merges into it and the sīn is pronounced doubled.')),
    question(sky, tr('أيّ حرف تُسمع شدّته في أول «السَّماءِ»؟', 'Which letter is doubled at the start of السَّمَاءِ؟'),
        [lam, tr('السين', 'Sīn'), tr('الميم', 'Mīm')], 1,
        tr('تدل شدّة السين على إدغام لام التعريف فيها.', 'The shaddah on sīn shows the effect of merging the article’s lām into it.')),
    question(sky, tr('ماذا يحدث لهمزة «أل» واللام عند وصل «مِنَ السَّمَاءِ»؟', 'What happens to the hamzah of al- and the lām in joined مِنَ السَّمَاءِ؟'),
        [tr('تُنطقان مستقلتين', 'Both are pronounced separately'), tr('تنطق الهمزة وتسقط اللام', 'The hamzah is heard and the lām drops'), tr('تسقط الهمزة وتُدغم اللام في السين', 'The hamzah drops and the lām merges into sīn')], 2,
        tr('في هذا الموضع يجتمع سقوط همزة الوصل بسبب الوصل وإدغام اللام لأن بعدها سينًا.', 'Hamzat al-waṣl drops because the words are joined, and the lām merges because sīn follows it.')),
    question(straightPath, tr('أي وصف ينطبق على لام «الصِّراط»؟', 'Which description fits the lām of الصِّرَاطَ؟'),
        [solarLam, tr('لام قمرية منطوقة', 'A pronounced lunar lām'), tr('لام في آخر الكلمة', 'A word-final lām')], 0,
        tr('الصاد من الحروف الشمسية. تُقرأ مشدّدة بعد إدغام اللام فيها.', 'Ṣād is a solar letter. It is pronounced doubled after the lām merges into it.')),
    question(upright, tr('كيف تُقرأ لام «المستقيم» عند وصلها بما قبلها؟', 'How is the lām of الْمُسْتَقِيمَ read when joined from the preceding word?'),
        [tr('تُدغم في الميم', 'It merges into mīm'), tr('تُسمع لامًا ساكنة', 'It is heard as lām with sukūn'), tr('تُقرأ ميمًا مشددة', 'It is read as a doubled mīm')], 1,
        tr('الميم حرف قمري، فاللام تُنطق. همزة «أل» هي التي تسقط عند الوصل.', 'Mīm is a lunar letter, so the lām is pronounced. The hamzah of al- drops in joined reading.')),
    question(fruit, tr('أيّ حرف يستقبل إدغام اللام في «الثَّمرات»؟', 'Which letter does the lām merge into in الثَّمَرَاتِ؟'),
        [tr('الراء', 'Rāʾ'), tr('التاء الأخيرة', 'The final tāʾ'), tr('الثاء', 'Thāʾ')], 2,
        tr('الثاء الشمسية تأتي بعد لام التعريف مباشرةً، فتُقرأ الثاء مشدّدة.', 'Solar thāʾ immediately follows the article’s lām and is pronounced doubled.')),
    question(people, tr('في «آمَنَ النَّاسُ»، ما سبب عدم سماع اللام مستقلة؟', 'In آمَنَ النَّاسُ, why is there no separate lām sound?'),
        [tr('إدغامها في النون', 'It merges into nūn'), tr('الضمة في آخر «النَّاسُ»', 'The final ḍammah of النَّاسُ'), tr('الفتحة في «آمَنَ»', 'The fatḥah in آمَنَ')], 0,
        tr('النون حرف شمسي. تُنطق النون المشدّدة بعد إدغام لام التعريف فيها.', 'Nūn is a solar letter. Pronounce the doubled nūn after the article’s lām merges into it.')),
    question(theyWere, tr('ما الحرف المكتوب بعد الواو في «كَانُوا»؟', 'What letter is written after the wāw in كَانُوا؟'),
        [tr('همزة قطع', 'Hamzat al-qaṭʿ'), endingAlif, tr('ياء مدّ', 'A madd yāʾ')], 1,
        tr('هذه ألف التفريق بعد واو الجماعة. تُكتب وتُترك في النطق عند الوصل والوقف.', 'This written alif follows the plural wāw. It is silent in both joined reading and at a stop.')),
    question(theyWere, tr('إذا وقفت على «كَانُوا» للتدريب، إلى أيّ صوت ينتهي اللفظ؟', 'If you stop on كَانُوا in practice, what sound ends the word?'),
        [tr('ألف مد بعد الواو', 'A long ā after the wāw'), tr('همزة بعد الواو', 'A hamzah after the wāw'), tr('واو مدّ دون صوت بعدها', 'A long ū with no sound after it')], 2,
        tr('الصوت الأخير هو الواو المدية. الألف المكتوبة بعدها لا تضيف صوتًا.', 'The final sound is the madd wāw, long ū. The written alif after it adds no sound.')),
    question(made, tr('أيّ حرف من آخر «تجعلوا» يظل مكتوبًا ويسقط صوته؟', 'Which letter at the end of تَجْعَلُوا stays written and has no sound?'),
        [alif, waw, lam], 0,
        tr('المقصود الألف التي بعد واو الجماعة. تُسمع الواو في وصل هذا الشاهد بـ«لله».', 'It is the alif after the plural wāw. The wāw is audible when joining this example to لِلَّهِ.')),
    question(believed, tr('ما سبب عدم نطق الألف الأخيرة في «آمِنُوا»؟', 'Why is the final alif in آمِنُوا silent?'),
        [solarLam, endingAlif, hamzatWasl], 1,
        tr('الألف الأخيرة بعد واو الجماعة تُكتب للفصل. تبقى همزة «آمِنُوا» الأولى منطوقة.', 'The word-final alif follows the plural wāw and marks it in writing. The first hamzah of آمِنُوا is pronounced.')),
    question(said, tr('عند وصل «قالوا أنؤمن»، أيّ ألف تُترك في النطق؟', 'When joining قَالُوا أَنُؤْمِنُ, which alif is silent?'),
        [tr('ألف المدّ بعد القاف', 'The madd alif after qāf'), tr('همزة «أنؤمن»', 'The hamzah of أَنُؤْمِنُ'), tr('الألف بعد واو «قالوا»', 'The alif after the wāw in قَالُوا')], 2,
        tr('الألف الأخيرة في «قالوا» ألف التفريق، وتُلفظ همزة القطع في «أنؤمن».', 'The last written alif of قَالُوا follows the plural wāw. The hamzat al-qaṭʿ of أَنُؤْمِنُ remains audible.')),
    question(disbelieved, tr('متى تُترك الألف بعد الواو في «كَفَرُوا»؟', 'When is the alif after wāw in كَفَرُوا silent?'),
        [tr('في الوصل والوقف', 'In both joined reading and at a stop'), tr('عند الوقف فقط', 'Only at a stop'), tr('عند الوصل فقط', 'Only when joining')], 0,
        tr('هذه ألف التفريق بعد واو الجماعة. وجودها في الرسم ثابت في الحالين.', 'It is the written alif following the plural wāw, present in the script for both kinds of reading.')),
    question(those, tr('أيّ حرف مكتوب بعد الهمزة في «أُولَٰئِكَ» لا يُسمع واوًا؟', 'Which letter written after the first hamzah of أُولَٰئِكَ is silent?'),
        [lam, waw, tr('الكاف', 'Kāf')], 1,
        tr('الواو بعد الهمزة من الرسم، والنطق يبدأ بهمزة ذات ضمة قصيرة.', 'The wāw after the first hamzah belongs to the written form. The pronunciation starts with a hamzah bearing a short ḍammah.')),
    question(doIt, tr('ما الحرف الذي ينتهي به النطق عند الوقف على «تفعلوا» للتدريب؟', 'What letter ends the pronunciation if you stop on تَفْعَلُوا in practice?'),
        [alif, lam, waw], 2,
        tr('ينتهي اللفظ بالواو المدية. الألف بعد الواو مكتوبة ولا تُنطق.', 'The pronunciation ends in the madd wāw. The written alif after it is silent.')),
    question(nameOfAllah, tr('في «إِنَّ اللَّهَ»، ما حال همزة أول اسم الجلالة؟', 'In إِنَّ اللَّهَ, what happens to the opening hamzah of Allah?'),
        [tr('تسقط عند وصل الكلمتين', 'It drops when the two words are joined'), tr('تُنطق بكسرة عند الوصل', 'It takes a kasrah when joined'), tr('تُمد حركتين عند الوصل', 'It is lengthened for two counts when joined')], 0,
        tr('همزة الوصل في أول اسم الجلالة تسقط حين نصل «إنَّ» باسم الجلالة.', 'The hamzat al-waṣl at the start of Allah drops when إِنَّ is joined to it.')),
    question(ifNot, tr('ما سبب عدم سماع نون «فإنْ» مستقلة عند وصلها بـ«لم»؟', 'Why is the nūn of فَإِنْ not heard separately when joined to لَمْ؟'),
        [endingAlif, tr('إدغام النون الساكنة في اللام', 'Nūn with sukūn merges into lām'), hamzatWasl], 1,
        tr('عند الوصل تأتي اللام بعد النون الساكنة، فتُدغم النون في اللام بغير غنّة.', 'When the words are joined, lām follows nūn sākinah. The nūn merges into lām without ghunnah.')),
] satisfies readonly LessonQuestion[];

// Frame examples were checked against the Quran Foundation QCF V4 overlays and QCF V2 word positions.
// Stop pronunciation: https://alphabet.quranacademy.org/en/lesson/tajweed/al-waqf
const stopFrameQuestions = [
    question(death, tr('أيّ حركة يحيط بها الإطار في «الموتِ»؟', 'Which vowel does the frame surround in الْمَوْتِ؟'),
        [kasra, fatha, damma], 0,
        tr('يحيط الإطار بكسرة التاء الأخيرة. الكسرة مسموعة عند الوصل، وتُترك عند الوقف بالسكون.', 'The frame surrounds the final tāʾ’s kasrah. It is heard when joining and omitted at a stop made with sukūn.')),
    question(death, tr('إذا وقفت على «الموتِ»، ما الحرف الذي ينتهي به النطق؟', 'If you stop on الْمَوْتِ, which letter ends the pronunciation?'),
        [tr('واو ساكنة', 'Wāw with sukūn'), tr('تاء ساكنة', 'Tāʾ with sukūn'), tr('هاء ساكنة', 'Hāʾ with sukūn')], 1,
        tr('التاء المفتوحة رسمًا تبقى تاءً. الذي يسقط عند الوقف بالسكون هو الكسرة.', 'The written open tāʾ remains a tāʾ. The kasrah drops at this stop.')),
    question(death, tr('أيّ علامة منفصلة عن إطار الكسرة تدلّ هنا على جواز الوقف؟', 'Which mark, separate from the kasrah frame, allows a stop here?'),
        [tr('شدّة التاء', 'A shaddah on tāʾ'), tr('دائرة رقم الآية', 'The numbered āyah marker'), tr('علامة «ج» الصغيرة بعد الكلمة', 'The small jīm following the word')], 2,
        tr('«ج» بعد الكلمة علامة موضع الوقف الجائز. الإطار حول الكسرة يبيّن ما يتغيّر في النطق.', 'The small jīm after the word marks a place where stopping is allowed. The frame around the vowel shows what changes in pronunciation.')),
    question(stones, tr('كيف تُنطق نهاية «والحجارةُ» عند الوقف؟', 'How does وَالْحِجَارَةُ end at a stop?'),
        [tr('هاء ساكنة', 'Hāʾ with sukūn'), tr('تاء مضمومة', 'Tāʾ with ḍammah'), tr('ألف مدّ', 'A long ā')], 0,
        tr('آخر الكلمة تاء مربوطة تُنطق هاءً ساكنة عند الوقف.', 'The word ends in tāʾ marbūṭah, pronounced as hāʾ with sukūn at a stop.')),
    question(stones, tr('في وصل «والحجارةُ أُعِدَّتْ»، كيف تُقرأ التاء المربوطة؟', 'When joining وَالْحِجَارَةُ to أُعِدَّتْ, how is the tāʾ marbūṭah read?'),
        [tr('هاء ساكنة', 'Hāʾ with sukūn'), tr('تاء تُسمع معها الضمة', 'Tāʾ followed by its ḍammah'), tr('تاء تُسمع معها الكسرة', 'Tāʾ followed by a kasrah')], 1,
        tr('في الوصل تُلفظ التاء المربوطة تاءً. ضبط هذه الكلمة في هذا الموضع بالضمة.', 'In joined reading, the tāʾ marbūṭah is pronounced as tāʾ. Its written vowel here is ḍammah.')),
    question(stones, tr('لماذا يوجد إطاران عند نهاية «الحجارة» في الخط المرجعي؟', 'Why are there two frames at the end of الْحِجَارَةُ in the reference font?'),
        [tr('لأن الآية تنتهي هنا', 'The āyah ends here'), tr('لأن على التاء شدتين', 'The tāʾ carries two shaddahs'), tr('لإبراز الضمة ونقطتي التاء المربوطة', 'They highlight the ḍammah and the tāʾ marbūṭah’s two dots')], 2,
        tr('في هذا الرسم، إطار حول الضمة وآخر حول النقطتين. عند الوقف تُنطق النهاية هاءً ساكنة.', 'The font frames the ḍammah and the two dots separately. At a stop the ending is pronounced as hāʾ with sukūn.')),
    question(religion, tr('كيف ينتهي «دينًا» عند الوقف؟', 'How does دِينًا end at a stop?'),
        [tr('بألف مدّ عِوَض', 'With a long ā from madd al-ʿiwaḍ'), tr('بصوت نون التنوين', 'With the tanwīn’s nūn sound'), tr('بهاء ساكنة', 'With hāʾ and sukūn')], 0,
        tr('يُبدل تنوين الفتح ألفًا عند الوقف على «دينًا». هذا هو مدّ العِوَض.', 'The fatḥ tanwīn of دِينًا is replaced with a long ā at a stop. This is madd al-ʿiwaḍ.')),
    question(religion, tr('أي حكم يقع عند وصل «دينًا» بـ«فمن»؟', 'Which rule applies when دِينًا is joined to فَمَنِ؟'),
        [tr('مدّ العِوَض عند الوقف', 'Madd al-ʿiwaḍ at a stop'), tr('إخفاء التنوين قبل الفاء', 'Ikhfāʾ of tanwīn before fāʾ'), tr('إظهار تنوين النون', 'A clearly pronounced tanwīn nūn')], 1,
        tr('الفاء من حروف الإخفاء. عند وصل الكلمتين يقع الإخفاء على التنوين قبلها.', 'Fāʾ is an ikhfāʾ letter. In joined reading, apply ikhfāʾ to the preceding tanwīn.')),
    question(stature, tr('مع وجود تنوين فتح، كيف تُقرأ نهاية الكلمة المحددة عند الوقف؟', 'The marked word has fatḥ tanwīn. How do you pronounce its ending at a stop?'),
        [tr('تاء مع تنوين', 'Tāʾ with tanwīn'), tr('ألف عِوَض بعد التاء', 'A compensating long ā after tāʾ'), tr('هاء ساكنة', 'Hāʾ with sukūn')], 2,
        tr('التنوين هنا على تاء مربوطة. عند الوقف تُنطق التاء المربوطة هاءً ساكنة.', 'Here the tanwīn is on a tāʾ marbūṭah. At a stop, pronounce that letter as hāʾ with sukūn.')),
    question(stature, tr('ما الحرف الذي يتلو التنوين عند وصل الكلمة المحددة بـ«فاذكروا»؟', 'Which letter immediately follows the tanwīn when the marked word is joined to فَاذْكُرُوا؟'),
        [tr('الفاء', 'Fāʾ'), tr('الذال', 'Dhāl'), hamzatWasl], 0,
        tr('الفاء في أول «فاذكروا» هي التي تتلو التنوين وتسبّب الإخفاء.', 'Fāʾ at the start of فَاذْكُرُوا is the letter immediately after the tanwīn and triggers ikhfāʾ.')),
    question(thus, tr('عند الوقف على «ذلكَ»، ماذا يحدث لصوت الفتحة الأخيرة؟', 'What happens to the final fatḥah when stopping on ذَٰلِكَ؟'),
        [tr('تصبح ألف مدّ', 'It becomes a long ā'), tr('تسكن الكاف وتسقط الفتحة', 'Kāf takes sukūn and the fatḥah drops'), tr('تتحول إلى ضمة', 'It becomes ḍammah')], 1,
        tr('الإطار حول فتحة الكاف. تُسمع الفتحة عند الوصل، وعند الوقف بالسكون ينتهي اللفظ بالكاف.', 'The frame surrounds the kāf’s fatḥah. The vowel is heard in joined reading, and the word ends with kāf at a stop with sukūn.')),
    question(thus, tr('ما الذي يساعد الإطار على تمييزه في «ذلكَ»؟', 'What does the frame help identify in ذَٰلِكَ؟'),
        [tr('الكلمة التالية', 'The following word'), tr('الألف الصغيرة بعد الذال', 'The small alif after dhāl'), tr('حركة الكاف التي تسقط عند الوقف', 'The kāf vowel omitted at a stop')], 2,
        tr('الموضع المؤطّر هو الفتحة الأخيرة. تُقرأ ذال الكلمة وألفها ولامها وكافها حتى عند الوقف.',
            'The frame surrounds the last fatḥah. The word’s dhāl, long ā, lām and kāf are still pronounced at a stop.')),
    question(rivers, tr('عند وصل «الأنهارُ» بـ«كلَّما»، ما حركة الراء الأخيرة؟', 'Which vowel follows the final rāʾ when joining الْأَنْهَارُ to كُلَّمَا؟'),
        [damma, kasra, sukun], 0,
        tr('تبقى الضمة في قراءة الوصل. عند الوقف بالسكون تُترك هذه الحركة.', 'The ḍammah remains in joined reading. At a stop made with sukūn the vowel drops.')),
    question(before, tr('ما الحرف الساكن عند الوقف على آخر «قبلُ»؟', 'Which final letter has sukūn when stopping on قَبْلُ؟'),
        [tr('الباء', 'Bāʾ'), lam, tr('القاف', 'Qāf')], 1,
        tr('اللام آخر الكلمة. تسقط ضمتها عند الوقف بالسكون.', 'Lām is the last letter. Its ḍammah drops with a sukūn stop.')),
    question(similar, tr('أيّ صوت نسمع في نهاية «متشابهًا» عند الوقف؟', 'What ending do you hear when you stop on مُتَشَابِهًا؟'),
        [tr('هاء ساكنة بلا مدّ', 'Hāʾ with sukūn and no lengthening'), tr('نون ساكنة', 'Nūn with sukūn'), tr('هاء بعدها ألف مدّ', 'Hāʾ followed by a long ā')], 2,
        tr('الهاء من أصل الكلمة. يُبدل تنوين الفتح بعدها ألفًا عند الوقف.', 'Hāʾ belongs to the word itself. The following fatḥ tanwīn becomes a long ā at a stop.')),
    question(purified, tr('عند الوقف على التاء المربوطة في «مطهَّرةٌ»، ما الصوت الأخير؟', 'What is the last sound when stopping on the tāʾ marbūṭah of مُطَهَّرَةٌ؟'),
        [tr('هاء ساكنة', 'Hāʾ with sukūn'), tr('تاء مضمومة', 'Tāʾ with ḍammah'), tr('نون التنوين', 'The tanwīn’s nūn')], 0,
        tr('يسقط تنوين الضم عند الوقف هنا وتُقرأ التاء المربوطة هاءً ساكنة.', 'At a stop, the ḍamm tanwīn drops and tāʾ marbūṭah is read as hāʾ with sukūn.')),
    question(heavens, tr('أيّ حرف يُنطق عند الوقف على «سماواتٍ»؟', 'Which letter is still pronounced at the end of سَمَاوَاتٍ if you stop?'),
        [tr('هاء ساكنة', 'Hāʾ with sukūn'), tr('تاء ساكنة', 'Tāʾ with sukūn'), tr('نون ساكنة', 'Nūn with sukūn')], 1,
        tr('آخر «سماوات» تاء مفتوحة في الرسم، فتبقى تاءً ويزول تنوين الكسر عند الوقف.', 'The final written letter is an open tāʾ. It remains tāʾ, and the kasr tanwīn drops when stopping.')),
    question(forYou, tr('ما الذي تنطقه على كاف «لكَ» عند وصلها بـ«قال»؟', 'What do you pronounce after the kāf of لَكَ when joining to قَالَ؟'),
        [kasra, damma, fatha], 2,
        tr('الكاف مفتوحة عند الوصل، وتُقرأ ساكنة عند الوقف بالسكون.', 'Kāf has fatḥah when joined and sukūn in a stop made with sukūn.')),
    question(onEarth, tr('إذا انتهيت عند «الأرضِ»، فما الضبط المسموع على الضاد في الوقف بالسكون؟', 'What is heard on the final ḍād in الْأَرْضِ at a stop made with sukūn?'),
        [sukun, kasra, fatha], 0,
        tr('يُترك صوت الكسرة على الضاد عند الوقف بالسكون، وتبقى الضاد منطوقة.', 'At a stop with sukūn, the final kasrah drops and ḍād remains pronounced.')),
    question(diviningArrows, tr('ما الذي يتغيّر عند ترك الوصل والوقف على «بالأزلامِ»؟', 'What changes when you stop on بِالْأَزْلَامِ instead of joining?'),
        [tr('تُحذف الميم من النطق', 'The mīm is dropped from pronunciation'), tr('تُترك الكسرة وتُسمع الميم ساكنة', 'The kasrah drops and mīm is pronounced with sukūn'), tr('تتحول الميم إلى نون', 'Mīm becomes nūn')], 1,
        tr('علامة الكسرة هي التي تُترك عند الوقف بالسكون. يبقى الحرف الأخير منطوقًا.', 'The kasrah is omitted at a stop with sukūn. The last consonant remains pronounced.')),
] satisfies readonly LessonQuestion[];

export const tajweedReadingMarkLessons = {
    silent: {
        title: tr('الرمادي · ما لا يُنطق في موضعه', 'Gray · sounds omitted in context'),
        first: tr('حدّد الحرف أو العلامة الرمادية', 'Find the gray letter or mark'),
        next: tr('انظر إلى مكانه وما قبله وما بعده', 'Check its place and the surrounding letters'),
        rule: tr('الرمادي ينبه إلى جزء مكتوب لا يُؤدّى بصوته المعتاد في هذا السياق. قد يكون همزة وصل عند وصل الكلام، أو لامًا مدغمة، أو حرفًا ثابتًا في الرسم دون النطق.',
            'Gray points to a written part whose usual sound is omitted in context. It can mark hamzat al-waṣl in joined reading, a consonant that merges into the next, or a letter present only in the written form.'),
        terms: tr('الوصل متابعة القراءة من كلمة إلى التالية. والابتداء بدء القراءة من موضع صالح. ألف التفريق هي الألف المكتوبة بعد واو الجماعة في مثل «كانوا».',
            'Waṣl means joining one word to the next. Ibtidāʾ means beginning at a suitable point. The separating alif is written after the plural wāw in words such as كَانُوا.'),
        how: tr('اقرأ بقية الكلمة على ضبطها. في «أل» القمرية تُسمع اللام، وفي الشمسية تُسمع شدّة الحرف التالي. وإذا رأيت ألف التفريق، فاتبع صوت الواو وما بعده في سياق القراءة.',
            'Read the rest of the word as marked. A lunar lām is audible, while a solar letter after al- is pronounced doubled. A written separating alif adds no sound after the plural wāw.'),
        join: tr('تسقط همزة الوصل حين تصلها بما قبلها. وتُدغم اللام الشمسية في الحرف الذي يليها.',
            'In joined reading, hamzat al-waṣl drops when the preceding sound leads into it. A solar lām merges into the letter that follows.'),
        stop: tr('عند ابتداء «أل» بعد الوقف تُنطق همزتها مفتوحة. أما الألف المكتوبة بعد واو الجماعة فتبقى بلا صوت عند الوقف عليها.',
            'When beginning on al- after a stop, pronounce its hamzah with fatḥah. The written alif following a plural wāw is silent at a stop.'),
        examples: [
            { passage: earth, listen: true, title: tr('همزة الوصل مع اللام القمرية', 'Hamzat al-waṣl with a lunar lām'),
                why: tr('في «لكم الأرض»، تسقط همزة «أل» الأولى عند الوصل. تُنطق اللام وهمزة «أرض» التي بعدها. عند الابتداء بـ«الأرض» تُنطق همزة «أل» مفتوحة.',
                    'When joining لَكُمُ الْأَرْضَ, the first hamzah of al- drops. The lām and the hamzah of أَرْض are heard. When beginning on الْأَرْضَ, pronounce the hamzah of al- with fatḥah.') },
            { passage: sky, listen: true, title: tr('لام شمسية مع السين', 'Solar lām before sīn'),
                why: tr('في «من السماء» تسقط همزة الوصل وتُدغم اللام في السين. إذا ابتدأت بـ«السماء» نطقت همزة «أل» مفتوحة، وبقيت السين مشدّدة.',
                    'When joining مِنَ السَّمَاءِ, hamzat al-waṣl drops and the lām merges into sīn. If you begin on السَّمَاءِ, pronounce the opening hamzah with fatḥah and keep the sīn doubled.') },
            { passage: theyWere, listen: true, title: tr('الألف بعد واو الجماعة', 'Alif after the plural wāw'),
                why: tr('في «كانوا يكذبون» يُسمع صوت الواو، والألف المكتوبة بعدها بلا صوت. ولو توقفت على «كانوا» في التدريب لانتهى صوت الكلمة بالواو المدية.',
                    'In كَانُوا يَكْذِبُونَ the wāw is audible and the alif written after it is silent. A practice stop on كَانُوا also ends with the long ū sound.') },
        ],
        questions: silentQuestions,
    },
    'stop-frame': {
        title: tr('الإطار · كيف يتغيّر النطق عند الوقف؟', 'Frame · how the ending changes at a stop'),
        first: tr('حدّد ما حوله الإطار في آخر الكلمة', 'Find the framed part at the end of the word'),
        next: tr('قارن آخر الكلمة في الوصل والوقف', 'Compare the word ending when joining and stopping'),
        rule: tr('في الشواهد هنا، يحيط الإطار بحركة أو علامة يتغيّر أداؤها عند الوقف. يُقرأ أصل الكلمة، ويُطبّق حكم الوقف على آخرها.',
            'In these examples, the frame surrounds a vowel or mark whose pronunciation changes at a stop. Read the word and apply the relevant stopping rule to its ending.'),
        terms: tr('الوقف قطع الصوت للتنفّس مع قصد متابعة القراءة. علامات مثل «ج» و«صلى» تتعلّق بموضع الوقف. الإطار في هذه الشواهد يلفت النظر إلى كيفية أداء آخر الكلمة.',
            'Waqf is pausing for breath with the intention of continuing. Signs such as jīm and ṣilā guide where to pause. In these examples, the frame draws attention to how the word ending is read.'),
        how: tr('ابدأ بتحديد آخر حرف. عند الوقف بالسكون تسقط الحركة القصيرة. وتُقرأ التاء المربوطة هاءً ساكنة. وفي مثل «دينًا»، يُبدل تنوين الفتح ألفًا.',
            'Identify the last letter first. At a stop with sukūn, omit the short vowel. Pronounce tāʾ marbūṭah as hāʾ with sukūn. In a word like دِينًا, replace the fatḥ tanwīn with a long ā.'),
        join: tr('عند الوصل تُراعى الحركة أو التنوين كما يقتضيه السياق، وتُنطق التاء المربوطة تاءً.',
            'When joining, follow the written vowel or the tanwīn rule for the context, and pronounce tāʾ marbūṭah as tāʾ.'),
        stop: tr('عندما تقف في موضع مناسب، أدِّ نهاية الكلمة بحسب ضبطها. حدّد موضع الوقف من علامة المصحف ومعنى الكلام.',
            'When pausing at a suitable place, apply the stopping rule for that ending. Use the muṣḥaf’s stop signs and the meaning of the passage to identify where to pause.'),
        examples: [
            { passage: death, listen: true, title: tr('كسرة التاء في «الموتِ»', 'The final kasrah of الْمَوْتِ'),
                why: tr('عند وصل «الموتِ» بـ«والله»، تُسمع كسرة التاء. إذا وقفت عند علامة الجيم بعد الكلمة، تُقرأ التاء ساكنة. الإطار حول الكسرة، والجيم بعد الكلمة.',
                    'When الْمَوْتِ is joined to وَاللَّهُ, the tāʾ’s kasrah is audible. If you pause at the small jīm following the word, pronounce the tāʾ with sukūn. The frame surrounds the kasrah and the jīm follows the word.') },
            { passage: stones, listen: true, title: tr('التاء المربوطة في «الحجارةُ»', 'The tāʾ marbūṭah of الْحِجَارَةُ'),
                why: tr('في خط التجويد المرجعي إطار للضمة وآخر للنقطتين. في الوصل بـ«أُعِدَّتْ» تُنطق تاءً مضمومة، وعند الوقف على «والحجارةُ» تُنطق هاءً ساكنة.',
                    'The reference font frames the ḍammah and the two dots separately. When joined to أُعِدَّتْ, the ending is a tāʾ with ḍammah. At a stop on وَالْحِجَارَةُ, it is hāʾ with sukūn.') },
            { passage: religion, listen: true, title: tr('تنوين الفتح في «دينًا»', 'Fatḥ tanwīn in دِينًا'),
                why: tr('عند وصل «دينًا فمَن» يقع إخفاء للتنوين قبل الفاء. عند الوقف على «دينًا» يُبدل التنوين ألفًا بمدّ العِوَض.',
                    'When joining دِينًا to فَمَنِ, apply ikhfāʾ to the tanwīn before fāʾ. At a stop on دِينًا, replace the tanwīn with a long ā through madd al-ʿiwaḍ.') },
        ],
        questions: stopFrameQuestions,
    },
} satisfies Record<string, TajweedRuleLesson>;
