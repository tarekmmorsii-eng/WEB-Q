import type { Localized } from '../i18n/tajweedLessonTypes';
import type { PageWitness } from './tajweedPageWitnesses';
import {
    bilingual as b, makePagePracticeQuestion, type PagePracticeDraft, type PagePracticeQuestion,
} from './tajweedPagePracticeQuestion';

export type ConsonantMarkPracticeRule = 'ghunnah' | 'qalqalah' | 'tafkhim' | 'silent' | 'stop-frame';

function question(prompt: Localized, answer: Localized, first: Localized, second: Localized): PagePracticeDraft {
    return { prompt, answer, alternatives: [first, second] };
}

const letters: Readonly<Record<string, Localized>> = {
    'ب': b('الباء', 'bāʾ'), 'ت': b('التاء', 'tāʾ'), 'ج': b('الجيم', 'jīm'),
    'د': b('الدال', 'dāl'), 'ذ': b('الذال', 'dhāl'), 'ر': b('الراء', 'rāʾ'),
    'ص': b('الصاد', 'ṣād'), 'ض': b('الضاد', 'ḍād'), 'ط': b('الطاء', 'ṭāʾ'),
    'ظ': b('الظاء', 'ẓāʾ'), 'غ': b('الغين', 'ghayn'), 'خ': b('الخاء', 'khāʾ'),
    'ق': b('القاف', 'qāf'), 'ك': b('الكاف', 'kāf'), 'ل': b('اللام', 'lām'),
    'م': b('الميم', 'mīm'), 'ن': b('النون', 'nūn'),
};
const joinOnly = b('عند الوصل فقط', 'Only when joining');
const stopOnly = b('عند الوقف بالسكون فقط', 'Only at a sukūn stop');
const both = b('في الوصل وعند الوقف بالسكون', 'When joining and at a sukūn stop');
const extraVowel = b('إضافة حركة قصيرة بعد الحرف', 'Add a short vowel after the consonant');
const omitLetter = b('حذف صوت الحرف', 'Omit the consonant sound');

function ghunnahQuestion(witness: PageWitness, index: number): PagePracticeDraft {
    if (witness.caseId === 'ishmamYusuf') {
        return question(
            b('ما أثر الإدغام في وجه الإشمام في هذا الشاهد؟', 'How does merging affect the nūn in the ishmām reading here?'),
            b('تُقرأ نون واحدة مشدّدة مع غنّة', 'Read one doubled nūn with ghunnah'),
            b('تُقرأ النونان منفصلتين في وجه الإشمام', 'Read two separate nūns in the ishmām reading'),
            b('تنقلب النون ميمًا مخفاة', 'Change the nūn to a concealed mīm'),
        );
    }
    const isMim = witness.caseId === 'mim';
    const { ar, en } = isMim ? letters['م'] : letters['ن'];
    if (index % 3 === 0) {
        return question(
            b(`ما مقدار غنّة ${ar} المشدّدة هنا؟`, `How long is the ghunnah on the doubled ${en} here?`),
            b('حركتان', 'Two counts'), b('أربع حركات', 'Four counts'), b('ست حركات', 'Six counts'),
        );
    }
    if (index % 3 === 1) {
        return question(
            b(`ما العلامة على ${ar} التي تدلّ على أنها مشدّدة؟`, `Which mark shows that ${en} is doubled in this word?`),
            b('الشدّة', 'Shaddah'), b('التنوين', 'Tanwīn'), b('علامة المدّ', 'The madd mark'),
        );
    }
    return isMim
        ? question(
            b('كيف تؤدّي غنّة الميم المشدّدة في الكلمة المحدّدة؟', 'How do you produce ghunnah on the doubled mīm in the marked word?'),
            b('أطبق الشفتين وأجرِ الغنّة من الخيشوم', 'Close the lips and let the ghunnah resonate through the nose'),
            b('اترك الشفتين مفتوحتين وحوّل الميم واوًا', 'Keep the lips open and change mīm to wāw'),
            b('اضمم الشفتين وأطل حركة ما قبل الميم فقط', 'Round the lips and lengthen only the vowel before mīm'),
        )
        : question(
            b('من أين يخرج صوت غنّة النون المشدّدة في هذا الموضع؟', 'Where does the nasal resonance of this doubled nūn come from?'),
            b('الخيشوم', 'The nasal passage'), b('وسط الحلق', 'The middle of the throat'), b('الشفتان وحدهما', 'The lips alone'),
        );
}

const qalqalahEndDetails: Readonly<Record<string, PagePracticeDraft>> = {
    doubledEnd: question(
        b('ما الذي يبقى على الحرف الأخير عند الوقف بالسكون هنا؟', 'What does the final consonant retain at a sukūn stop here?'),
        b('تبقى شدّته ويُقلقل', 'It keeps its doubling and takes qalqalah'),
        b('تبقى حركته وتزول شدّته', 'It keeps its vowel and loses its doubling'),
        b('تبقى شدّته وحركته كما في الوصل', 'It keeps both its doubling and vowel as in joined reading'),
    ),
    pairedStop: question(
        b('إذا وقفت على علامة التعانق هذه بالسكون، ماذا تفعل عند العلامة المقابلة؟',
            'If you take a sukūn stop at this paired pause mark, how do you read through the other mark?'),
        b('أصل القراءة عند العلامة الأخرى', 'Continue without stopping at the other mark'),
        b('أقف عند العلامتين معًا', 'Stop at both marks in the same reading'),
        b('أقف عند العلامة الأخرى ثم أستأنف من هذا الموضع', 'Stop at the other mark and then restart from here'),
    ),
    basmalaStop: question(
        b('كيف تُقرأ الباء الأخيرة إذا وصلتَها مباشرةً بباء البسملة؟',
            'How is the final bāʾ read if you join it directly to the opening bāʾ of the basmalah?'),
        b('تُدغم في باء البسملة', 'It merges into the opening bāʾ of the basmalah'),
        b('تُقلقل قلقلة مستقلّة قبل باء البسملة', 'It takes a separate qalqalah before the basmalah'),
        b('تُقرأ مكسورة قبل باء البسملة', 'It takes kasrah before the opening bāʾ'),
    ),
    sadName: question(
        b('أيُّ حرف في آخر اسم «صَادْ» يُقلقل؟', 'Which sound at the end of the letter name ṣād takes qalqalah?'),
        b('الدال الساكنة', 'The unvowelled dāl'), b('الصاد في أول الاسم', 'The opening ṣād'), b('ألف المدّ في الاسم', 'The long alif in the name'),
    ),
};

function qalqalahQuestion(witness: PageWitness, index: number): PagePracticeDraft {
    const detail = qalqalahEndDetails[witness.caseId];
    if (detail) return detail;
    if (witness.caseId === 'doubledMark') return qalqalahEndDetails.doubledEnd;
    const { ar, en } = letters[witness.letter ?? ''] ?? b('الحرف المحدّد', 'the marked consonant');
    const joins = witness.reason.mode === 'join-and-stop';
    if (index % 3 === 0 || witness.caseId === 'linkedEnd') {
        return question(
            b(`متى تُسمَع القلقلة على ${ar} في هذا الشاهد؟`, `When does ${en} take qalqalah in this example?`),
            joins ? both : stopOnly, joinOnly, joins ? stopOnly : both,
        );
    }
    if (index % 3 === 1) {
        return question(
            b(`ما نوع السكون الذي تظهر معه قلقلة ${ar} هنا؟`, `What kind of sukūn gives ${en} its qalqalah here?`),
            joins ? b('سكون أصليّ في الكلمة', 'Inherent sukūn in the word') : b('سكون عارض بسبب الوقف', 'Sukūn introduced by stopping'),
            joins ? b('سكون عارض بسبب الوقف', 'Sukūn introduced by stopping') : b('سكون أصليّ في الكلمة', 'Inherent sukūn in the word'),
            b('سكون الحرف التالي وحده', 'Only the following letter’s sukūn'),
        );
    }
    return {
        ...question(
            b(`كيف تؤدّي القلقلة حين تكون ${ar} ساكنة هنا؟`, `How do you produce qalqalah when ${en} has sukūn here?`),
            b('أحرّر مخرج الحرف من غير إضافة حركة', 'Release the consonant without adding a vowel'), extraVowel, omitLetter,
        ),
        why: b(`${witness.reason.ar} لا تضف فتحةً أو ضمّةً أو كسرةً إلى نبرة القلقلة.`,
            `${witness.reason.en} Keep the qalqalah release free of any added short vowel.`),
    };
}

const heavy = b('التفخيم', 'Heavy pronunciation');
const light = b('الترقيق', 'Light pronunciation');
const eitherWeight = b('يجوز التفخيم والترقيق', 'Both heavy and light are allowed');
const fatḥah = b('فتحة', 'Fatḥah');
const ḍammah = b('ضمّة', 'Ḍammah');
const kasrah = b('كسرة', 'Kasrah');
const istiʿlāʾ = b('لأنه من حروف الاستعلاء', 'It belongs to the istiʿlāʾ letters');

function tafkhimQuestion(witness: PageWitness, index: number): PagePracticeDraft {
    const id = witness.caseId;
    if (id === 'istila') {
        const { ar, en } = letters[witness.letter ?? ''] ?? b('الحرف المحدّد', 'the marked consonant');
        return index % 2 === 0
            ? question(
                b(`لماذا تُفخَّم ${ar} في الكلمة المحدّدة؟`, `Why is ${en} heavy in the marked word?`),
                istiʿlāʾ, b('لأنه حرف ساكن دائمًا', 'It always has sukūn'), b('لأنه حرف مدّ', 'It is a madd letter'),
            )
            : question(
                b(`ما أثر حركة ${ar} على تفخيمها هنا؟`, `How does the vowel on ${en} affect its heaviness here?`),
                b('تؤثّر في درجة التفخيم', 'It affects the degree of heaviness'),
                b('تجعل الحرف مرقّقًا كلّما كُسر', 'It makes the consonant light whenever it has kasrah'),
                b('تحوّل التفخيم إلى غنّة', 'It turns heaviness into ghunnah'),
            );
    }
    if (id === 'sadChoice') {
        return question(
            b('أيُّ وصف يجمع وجهي الصاد والسين في هذه الكلمة؟', 'How do the ṣād and sīn readings of this word differ?'),
            b('الصاد مفخّمة وهي المقدَّمة، والسين مرقَّقة', 'The preferred ṣād is heavy, and sīn is light'),
            b('الصاد مرقّقة والسين مفخّمة', 'Ṣād is light, and sīn is heavy'),
            b('الصاد والسين مفخّمتان', 'Both ṣād and sīn are heavy'),
        );
    }
    if (id === 'taMerged') {
        return question(
            b('ما الذي يبقى من صفة الطاء عند إدغامها في التاء هنا؟', 'What remains of ṭāʾ when it merges into tāʾ here?'),
            b('تبقى صفة الإطباق', 'Its iṭbāq remains'),
            b('تبقى قلقلة مستقلّة للطاء', 'The ṭāʾ keeps a separate qalqalah'),
            b('تبقى الطاء بحركتها بدل الإدغام', 'The ṭāʾ keeps its own vowel instead of merging'),
        );
    }
    if (id === 'raFirq') {
        return question(b('ما وجها الراء في «فِرْقٍ»؟', 'What readings are allowed for the rāʾ in firq?'),
            eitherWeight, b('التفخيم وحده', 'Only heavy is allowed'), b('الترقيق وحده', 'Only light is allowed'));
    }
    if (id === 'raMisr' || id === 'raQitr' || id === 'raRemovedYa') {
        const preferred = id === 'raMisr' ? heavy : light;
        return question(
            b('أيُّ وجهي الراء مقدَّم أداءً إذا وقع الوقف بالسكون هنا؟', 'Which of the two rāʾ readings is preferred at a sukūn stop here?'),
            preferred, preferred === heavy ? light : heavy, b('الوجهان متساويان في التقديم', 'Neither is preferred'),
        );
    }
    if (id === 'raName' || id === 'raFatha' || id === 'raDamma' || id === 'raIwad') {
        return question(
            id === 'raName'
                ? b('بأيّ حركة يبدأ اسم الحرف «رَا»؟', 'Which vowel opens the letter name rā?')
                : b('ما حركة الراء المحدّدة التي تفسّر تفخيمها في الوصل؟', 'Which vowel accounts for heaviness on this rāʾ when joining?'),
            id === 'raDamma' ? ḍammah : fatḥah, id === 'raDamma' ? fatḥah : ḍammah, kasrah,
        );
    }
    if (id === 'raStill' || id === 'raStillStart' || id === 'raBeforeIstila') {
        const beforeVowel = b('سبقها فتح أو ضمّ', 'It follows fatḥah or ḍammah');
        const wasla = b('سبقها همز وصل', 'It follows hamzat al-waṣl');
        const nextHeavy = b('يليها حرف استعلاء غير مكسور في كلمتها', 'A non-kasrah istiʿlāʾ letter follows in the same word');
        const answer = id === 'raStill' ? beforeVowel : id === 'raStillStart' ? wasla : nextHeavy;
        return question(
            b('أيُّ وصف يبيّن سبب تفخيم الراء الساكنة في هذا الشاهد؟', 'Which condition accounts for the heavy unvowelled rāʾ in this example?'),
            answer, answer === beforeVowel ? wasla : beforeVowel, answer === nextHeavy ? wasla : nextHeavy,
        );
    }
    if (id === 'raJoinStopLight' || id === 'raBoth' || id === 'raStop') {
        const heavyBoth = b('مفخّمة في الوصل والوقف', 'Heavy in both cases');
        const heavyJoin = b('مفخّمة وصلًا ومرقّقة عند الوقف بالسكون', 'Heavy when joining and light at a sukūn stop');
        const heavyStop = b('مرقّقة وصلًا ومفخّمة عند الوقف بالسكون', 'Light when joining and heavy at a sukūn stop');
        return question(
            b('كيف تُقرأ الراء المحدّدة في الوصل، وإذا وقع الوقف بالسكون؟', 'How is the marked rāʾ read when joining and if you stop with sukūn?'),
            id === 'raBoth' ? heavyBoth : id === 'raStop' ? heavyStop : heavyJoin,
            id === 'raBoth' ? heavyJoin : heavyBoth, id === 'raStop' ? heavyJoin : heavyStop,
        );
    }
    return question(
        id === 'raRequiredStop'
            ? b('كيف تُقرأ الراء عند الوقف اللازم بالسكون في هذا الشاهد؟', 'How is the rāʾ read at this required stop with sukūn?')
            : b('كيف تُقرأ الراء المحدّدة إذا وصلت الكلمة بما بعدها؟', 'How is the marked rāʾ read if you continue into the next word?'),
        heavy, light, omitLetter,
    );
}

const pronounced = b('يُسمع لها صوت مستقلّ', 'It has a separate audible sound');
const writtenOnly = b('تبقى مكتوبةً من غير صوت مستقلّ', 'It remains written with no separate sound');
const afterPrefix = b('تُقرأ البادئة ويسقط صوت همزة الوصل', 'Read the prefix and drop the waṣl hamzah');
const solarLām = b('تُدغم في الحرف الشمسي المشدّد', 'It merges into the doubled solar letter');
const hamzahOnly = b('تُنطق الهمزة، والشكل الرمادي كرسيّها', 'Pronounce the hamzah, for which the gray shape is a seat');
const retainedTanwin = b('يبقى التنوين كما في الوصل', 'The tanwīn stays as in joined reading');
const droppedTanwin = b('يسقط التنوين', 'The tanwīn drops');
const longA = b('ألف مدّ بمقدار حركتين', 'A long ā of two counts');
const lastAlif = b('الألف الأخيرة', 'the final alif');
const omittedWhenJoining = b('تسقط في الوصل', 'It is omitted when joining');
const keptBoth = b('تُنطق في الوصل والوقف', 'It is pronounced when joining and stopping');

const assimilatedInto: Readonly<Record<string, string>> = {
    'lam-idgham': 'ر', 'dal-into-ta-within': 'ت', 'qaf-into-kaf-within': 'ك',
    'dal-into-ta-between': 'ت', 'ta-into-ta-heavy': 'ط', 'ta-into-dal-between': 'د', 'dhal-into-zha': 'ظ',
};

function assimilationQuestion(witness: PageWitness, to: string): PagePracticeDraft {
    const from = letters[witness.letter ?? ''] ?? b('الحرف المحدّد', 'the marked consonant');
    const target = letters[to];
    return question(
        b(`ما الذي يحدث لصوت ${from.ar} في أداء هذا الموضع؟`, `What happens to the sound of ${from.en} in this reading?`),
        b(`يُدغم في ${target.ar} فتُقرأ مشدّدة`, `It merges into ${target.en}, which is doubled`),
        b(`يُنطق مستقلًّا قبل ${target.ar}`, `It is pronounced separately before ${target.en}`),
        b('ينقلب ميمًا مخفاة مع غنّة', 'It changes to a concealed mīm with ghunnah'),
    );
}

function writtenLetterQuestion(letter: Localized, index: number): PagePracticeDraft {
    return index % 2 === 0
        ? question(
            b(`كيف تُقرأ ${letter.ar} في هذا الرسم في الوصل والوقف؟`, `How is ${letter.en} read when joining and stopping here?`),
            writtenOnly, pronounced, b('تُترك في الوصل وتُنطق دائمًا في الوقف', 'It is silent when joining and always audible when stopping'),
        )
        : question(
            b(`ما الفرق بين الرسم والنطق في ${letter.ar} هنا؟`, `How do the spelling and pronunciation of ${letter.en} differ here?`),
            writtenOnly, b('تُحذف من الرسم وتبقى في النطق', 'It is omitted from the spelling but remains audible'),
            b('تؤدّى صوتًا طويلًا مستقلًّا', 'It is pronounced as a separate long sound'),
        );
}

const silentLetters: Readonly<Record<string, Localized>> = {
    'alif-after-waw': b('الألف المكتوبة بعد الواو', 'the alif written after wāw'),
    'extra-waw': b('الواو الزائدة في الرسم', 'the additional written wāw'),
    'extra-alif-miah': b('الألف المكتوبة بعد الميم', 'the alif written after mīm'),
    'extra-ya': b('الياء المكتوبة بعد الهمزة', 'the yāʾ written after hamzah'),
    'extra-alif': b('الألف ذات العلامة المستديرة', 'the alif with the round mark'),
    'extra-alif-jia': b('الألف المكتوبة قبل الياء', 'the alif written before yāʾ'),
    'extra-alif-after-hamza': b('الألف المكتوبة بعد الهمزة', 'the alif written after hamzah'),
    'extra-alif-and-hamza-seat': lastAlif,
    'extra-ya-byayyikum': b('الياء الزائدة في الرسم', 'the additional written yāʾ'),
};

const silentDetails: Readonly<Record<string, PagePracticeDraft>> = {
    wasla: question(
        b('ماذا يحدث لهمزة الوصل عند وصل الكلمة بما قبلها؟', 'What happens to hamzat al-waṣl when the word is joined to the preceding word?'),
        b('يسقط صوتها', 'Its sound drops'), pronounced, b('تُطوّل بمقدار حركتين', 'It lengthens for two counts'),
    ),
    'wasla-after-prefix': question(
        b('كيف يُقرأ الحرف المتصل قبل همزة الوصل؟', 'How is the prefix before hamzat al-waṣl read?'),
        afterPrefix, b('تسقط البادئة وتُنطق الهمزة', 'Drop the prefix and pronounce the hamzah'),
        b('تُنطق البادئة والهمزة بصوتين منفصلين', 'Pronounce the prefix and hamzah as separate sounds'),
    ),
    solar: question(
        b('كيف تُقرأ لام التعريف هنا؟', 'How is the lām of the definite article read here?'),
        solarLām, pronounced, b('تنقلب ميمًا مخفاة', 'It changes to a concealed mīm'),
    ),
    'noon-idgham': question(
        b('كيف تُقرأ النون الساكنة عند وصل الكلمتين؟', 'How is the unvowelled nūn read when the two words are joined?'),
        b('تُدغم في أوّل اللفظ التالي', 'It merges into the opening consonant of the next word'),
        b('تظل منطوقة مستقلة عن الحرف التالي', 'It stays independent of the next consonant'),
        b('تتحوّل إلى ألف مدّ', 'It changes to a long alif'),
    ),
    'tanwin-idgham': question(
        b('ماذا يحدث لصوت نون التنوين عند وصل الكلمتين؟', 'What happens to the nūn sound of tanwīn when the two words are joined?'),
        b('يُدغم في الحرف الذي يبدأ به اللفظ التالي', 'It merges into the opening consonant of the next word'),
        b('يُظهر نونًا مستقلة', 'It stays a distinct nūn'), b('يُعوّض بألف مدّ في الوصل', 'It is replaced by a long alif when joining'),
    ),
    'madd-before-wasla': question(
        b('لماذا يُحذف صوت حرف المدّ عند وصل هذا الموضع؟', 'Why is the long vowel omitted at this junction?'),
        b('للتخلّص من التقاء الساكنين بعد سقوط همزة الوصل', 'To avoid two successive sākin sounds after the waṣl hamzah drops'),
        b('لأن كل مدّ يحذف في الوصل', 'Every long vowel is omitted when joining'),
        b('لأن حرف المدّ يصبح حرفًا مشدّدًا', 'The madd letter becomes a doubled consonant'),
    ),
    'sad-read-sin': question(
        b('أيّ صوت تدلّ عليه السين الصغيرة في هذا الشاهد؟', 'Which sound does the small sīn indicate in this example?'),
        b('السين', 'Sīn'), b('الصاد', 'Ṣād'), b('الزاي', 'Zāy'),
    ),
    'two-wasla-alifs': question(
        b('ما حكم همزتَي الوصل عند وصل «بِئْسَ» بـ«الِاسْمُ»؟', 'What happens to both helping hamzahs when biʾsa is joined to al-ismu?'),
        b('تسقطان وتُقرأ اللام مكسورةً', 'Both drop and the lām takes kasrah'),
        b('تبقيان وتُقرأ اللام ساكنةً', 'Both stay and the lām has sukūn'),
        b('تسقط الثانية وتبقى الأولى منطوقةً', 'The second drops and the first stays audible'),
    ),
    'qawarira-first': question(
        b('كيف تؤدّى الألف الأخيرة في موضع «قَوَارِيرَا» الأول؟', 'How do you read the final alif in the first qawārīrā?'),
        b('تسقط في الوصل وتثبت في الوقف', 'Omit it when joining and pronounce it at a stop'),
        b('تثبت في الوصل وتسقط في الوقف', 'Pronounce it when joining and omit it at a stop'), keptBoth,
    ),
    'salasila-final-alif': question(
        b('ما الوجهان الجائزان للألف الأخيرة إذا وقع الوقف على «سَلَاسِلَا»؟', 'What are the two allowed forms of the final alif at a stop on salāsilā?'),
        b('الإثبات والحذف', 'Keep it or omit it'), b('الإثبات وحده', 'Only keep it'), b('الحذف وحده', 'Only omit it'),
    ),
    'gray-tanwin-closed-ta': question(
        b('كيف تُقرأ التاء المربوطة والتنوين عند وصل هذا الشاهد بالهمزة التالية؟',
            'How are the tāʾ marbūṭah and tanwīn read when joined to the following hamzah?'),
        b('تُقرأ تاءً ويُظهر صوت نون التنوين', 'Read tāʾ and pronounce the tanwīn’s nūn sound clearly'),
        b('تُقرأ هاءً ويسقط التنوين', 'Read hāʾ and omit the tanwīn'),
        b('تُقرأ تاءً ويُقلب صوت نون التنوين ميمًا', 'Read tāʾ and change the tanwīn’s nūn to mīm'),
    ),
};

function silentQuestion(witness: PageWitness, index: number): PagePracticeDraft {
    const id = witness.caseId;
    if (id === 'wasla' && index % 3 === 1) {
        return question(
            b('متى تُنطق همزة الوصل في هذه الكلمة؟', 'When do you pronounce this word’s hamzat al-waṣl?'),
            b('عند الابتداء بالكلمة ابتداءً جائزًا', 'When beginning from this word at a permissible starting point'),
            b('عند وصل الكلمة بما قبلها فقط', 'Only when joining from the preceding word'),
            b('كلما وقفت في آخر الكلمة', 'Whenever stopping at the end of the word'),
        );
    }
    if (id === 'wasla' && index % 3 === 2) {
        return question(
            b('إذا سقط صوت همزة الوصل هنا، ماذا يحدث لرسمها؟', 'When the waṣl hamzah drops in pronunciation here, what happens to its written form?'),
            b('يبقى رسمها في المصحف', 'It stays written in the muṣḥaf'),
            b('تُحذف من رسم الكلمة', 'It is removed from the spelling'),
            b('تُكتب مدّة جديدة بدلًا منها', 'It is replaced in writing by a new madd mark'),
        );
    }
    if (id === 'wasla-solar' || id === 'wasla-solar-after-prefix') {
        if (index % 3 === 2) {
            return question(
                b('أيُّ حرف يحمل الشدّة بعد «أل» في هذه الكلمة؟', 'Which letter carries shaddah after al- in this word?'),
                b('الحرف الشمسي الذي يلي اللام', 'The solar letter following lām'),
                b('لام التعريف نفسها', 'The lām of the article itself'), b('همزة الوصل', 'Hamzat al-waṣl'),
            );
        }
        return index % 3 === 0
            ? question(
                b('ما حكم لام التعريف عند قراءة الكلمة المحدّدة؟', 'How do you read the lām of the definite article in the marked word?'),
                solarLām, pronounced, b('تُقرأ لامًا مشدّدة وحدها', 'Double the lām itself'),
            )
            : question(
                b('ما الذي يحدث لهمزة «أل» في الوصل هنا؟', 'What happens to the hamzah of al- in connected reading here?'),
                b('يسقط صوتها مع استمرار القراءة', 'Its sound drops in connected reading'),
                b('تُنطق منفصلة بعد الحرف السابق', 'It has a separate sound after the preceding consonant'),
                b('تتحوّل إلى ألف مدّ', 'It changes to a long alif'),
            );
    }
    if (id === 'wasla-alif-after-waw' || id === 'wasla-prefix-alif-after-waw') {
        return index % 2 === 0
            ? writtenLetterQuestion(silentLetters['alif-after-waw'], index)
            : id === 'wasla-alif-after-waw' ? silentDetails.wasla : silentDetails['wasla-after-prefix'];
    }
    if (id === 'noon-iqlab' || id === 'noon-iqlab-within-word') {
        return question(
            id === 'noon-iqlab'
                ? b('كيف تُقرأ النون الساكنة عند وصلها بالباء في الكلمة التالية؟', 'How is the unvowelled nūn read when joined to the following word’s bāʾ?')
                : b('كيف تُقرأ النون الساكنة قبل الباء داخل الكلمة؟', 'How is the unvowelled nūn read before bāʾ within this word?'),
            b('تُقلب ميمًا مخفاة مع غنّة', 'It changes to a concealed mīm with ghunnah'),
            b('تُدغم في الباء وتُقرأ باءً مشدّدة', 'It merges into a doubled bāʾ'), b('تبقى نونًا مظهرة', 'It stays a clearly pronounced nūn'),
        );
    }
    const target = assimilatedInto[id];
    if (target) return assimilationQuestion(witness, target);
    if (id === 'alif-in-ya-shape' || id === 'alif-in-waw-shape') {
        return question(
            b('ما الصوت الذي تدلّ عليه الألف الصغيرة فوق هذا الرسم؟', 'Which sound does the small alif above this shape indicate?'),
            b('صوت ألف المدّ', 'A long ā'), b('صوت واو المدّ', 'A long ū'), b('صوت ياء المدّ', 'A long ī'),
        );
    }
    if (id === 'hamza-on-alif' || id === 'hamza-on-ya' || (id === 'extra-alif-and-hamza-seat' && index % 2 === 1)) {
        return question(
            b('ما وظيفة الكرسيّ المرسوم تحت الهمزة في هذا الشاهد؟', 'What is the function of the written seat beneath the hamzah here?'),
            hamzahOnly, b('يُقرأ حرف مدّ مستقلّ مع الهمزة', 'It adds a separate long vowel alongside hamzah'),
            b('يُقرأ بدل الهمزة، وتسقط الهمزة من النطق', 'It is read in place of the hamzah, which drops'),
        );
    }
    if (id === 'salasila-final-alif' && index % 2 === 1) {
        return question(
            b('ما حكم الألف الأخيرة عند وصل «سَلَاسِلَا» بما بعدها؟', 'What happens to the final alif when salāsilā is joined to the next word?'),
            omittedWhenJoining, keptBoth, b('تثبت وجهًا في الوصل ويجوز حذفها فيه', 'It may be kept or omitted when joining'),
        );
    }
    const specific = silentDetails[id];
    if (specific) return specific;
    const letter = silentLetters[id];
    if (letter) return writtenLetterQuestion(letter, index);
    return question(
        b('ما دلالة الرمادي في هذا الموضع من خط التجويد؟', 'What does gray indicate at this spot in the tajweed font?'),
        b('يُترك صوت أو يُدمج بحسب الحرف وسياق القراءة', 'A sound is omitted or merged according to the letter and reading context'),
        b('يُلزم القارئ بوقفٍ على الكلمة', 'It requires a stop on the word'),
        b('يضيف حرف مدّ إلى الرسم والنطق', 'It adds a madd letter to the script and pronunciation'),
    );
}

const atStopHāʾ = b('تُقرأ هاءً ساكنة', 'Read it as hāʾ with sukūn');
const atJoinTāʾ = b('تُقرأ تاءً مع حركتها', 'Read it as tāʾ with its vowel');
const dropSilah = b('تسقط الصلة وتُقرأ الهاء ساكنةً', 'Drop ṣilah and read hāʾ with sukūn');
const joinTanwin = b('يتحدّد حكم التنوين بالحرف التالي', 'The next letter determines the tanwīn rule');
const ikhfāʾTanwin = b('إخفاء صوت نون التنوين', 'Ikhfāʾ of the tanwīn’s nūn sound');
const mergeTanwin = b('إدغام صوت نون التنوين في الواو مع الغنّة', 'Merge the tanwīn’s nūn sound into wāw with ghunnah');
const iqlabTanwin = b('قلب صوت نون التنوين ميمًا مخفاة مع الغنّة', 'Change the tanwīn’s nūn sound to a concealed mīm with ghunnah');

const frameDetails: Readonly<Record<string, PagePracticeDraft>> = {
    'frame-separated-madd': question(
        b('لماذا يُعدّ المدّ المحدّد منفصلًا عند وصل الكلمتين؟', 'Why is the marked madd separated when these words are joined?'),
        b('تأتي الهمزة في أول الكلمة التالية', 'The hamzah is at the start of the next word'),
        b('تقع الهمزة بعد المدّ في الكلمة نفسها', 'The hamzah follows the madd in the same word'),
        b('يصير الحرف بعد حرف المدّ ساكنًا عند الوقف', 'The next consonant takes sukūn at a stop'),
    ),
    'frame-silah-kubra': question(
        b('ما الذي يجعل صلة الهاء كبرى في هذا الوصل؟', 'What makes the pronoun hāʾ take ṣilah kubrā here?'),
        b('تأتي همزة في أول الكلمة التالية', 'A hamzah begins the next word'),
        b('الوقف على الهاء بالسكون', 'Stopping on hāʾ with sukūn'),
        b('وجود شدة على هاء الضمير', 'The pronoun hāʾ has shaddah'),
    ),
    'frame-closed-ta-before-waw': question(
        b('ما حكم تنوين التاء المربوطة عند وصلها بالواو التالية؟', 'What happens to the tanwīn on tāʾ marbūṭah when joined to the following wāw?'),
        mergeTanwin, ikhfāʾTanwin, iqlabTanwin,
    ),
    'frame-closed-ta-before-fa': question(
        b('ما حكم تنوين التاء المربوطة عند وصلها بالفاء التالية؟', 'What happens to the tanwīn on tāʾ marbūṭah when joined to the following fāʾ?'),
        ikhfāʾTanwin, mergeTanwin, iqlabTanwin,
    ),
    'frame-kasr-tanwin-before-dhal': question(
        b('ما حكم تنوين الكسر إذا وصلته بالذال التالية؟', 'How is the kasr tanwīn read when joined to the following dhāl?'),
        ikhfāʾTanwin, b('إظهار صوت نون التنوين', 'Pronounce the tanwīn’s nūn sound clearly'), iqlabTanwin,
    ),
    'frame-kasr-tanwin-before-waw': question(
        b('ما حكم تنوين الكسر عند وصله بالواو التالية؟', 'How is the kasr tanwīn read when joined to the following wāw?'),
        mergeTanwin, ikhfāʾTanwin, iqlabTanwin,
    ),
    'frame-fath-tanwin-before-ba': question(
        b('إلى ماذا تشير الميم الصغيرة مع الفتحة عند الوصل بالباء هنا؟', 'What does the small mīm beside the fatḥah indicate before bāʾ in joined reading?'),
        iqlabTanwin, ikhfāʾTanwin, b('إظهار صوت نون التنوين', 'Pronounce the tanwīn’s nūn sound clearly'),
    ),
    'frame-fath-tanwin-before-waw': question(
        b('ما حكم تنوين الفتح عند وصله بالواو التالية؟', 'How is the fatḥ tanwīn read when joined to the following wāw?'),
        mergeTanwin, ikhfāʾTanwin, iqlabTanwin,
    ),
    'frame-final-nun-with-shaddah': question(
        b('ما الذي يبقى على النون المشدّدة إذا وقع الوقف بالسكون هنا؟',
            'What does this doubled nūn retain at a sukūn stop here?'),
        b('تبقى الشدّة والغنّة وتسقط الفتحة', 'Keep the doubling and ghunnah and drop the fatḥah'),
        b('تبقى الفتحة وحدها وتسقط الشدّة', 'Keep only the fatḥah and drop the doubling'),
        b('تبقى الفتحة والشدّة كما في الوصل', 'Keep both the fatḥah and the doubling as in joined reading'),
    ),
};

function frameQuestion(witness: PageWitness, index: number): PagePracticeDraft {
    const id = witness.caseId;
    const exact = frameDetails[id];
    if (exact) return exact;
    if (id === 'vowel') {
        return index % 2 === 0
            ? question(
                b('ماذا تفعل بالحركة الأخيرة إذا وصلت هذه الكلمة بما بعدها؟', 'How do you read the final vowel when joining this word to the next?'),
                b('أقرأ الحركة الأخيرة', 'Pronounce the final vowel'),
                b('أسكّن الحرف رغم الوصل', 'Give the letter sukūn even when joining'), b('أحذف الحرف الأخير', 'Omit the final letter'),
            )
            : question(
                b('ماذا يحدث للحركة الأخيرة إذا وقع الوقف بالسكون؟', 'What happens to the final vowel at a sukūn stop?'),
                b('تسقط حركة الحرف الأخير', 'The final vowel drops'),
                b('تبقى الحركة بطولها في الوصل', 'The vowel stays as long as in joined reading'), b('تتحوّل الحركة إلى تنوين', 'The vowel becomes tanwīn'),
            );
    }
    if (id === 'closed-ta' || id === 'closed-ta-tanwin') {
        return index % 2 === 0
            ? question(
                b('كيف تُنطق التاء المربوطة إذا وقع الوقف بالسكون؟', 'How is tāʾ marbūṭah pronounced at a sukūn stop?'),
                atStopHāʾ, b('تُقرأ تاءً ساكنة', 'Read it as tāʾ with sukūn'), b('تُقرأ ألف مدّ', 'Read it as a long ā'),
            )
            : question(
                b('كيف تُنطق التاء المربوطة عند وصل الكلمة بما بعدها؟', 'How is tāʾ marbūṭah pronounced when joining this word to the next?'),
                atJoinTāʾ, atStopHāʾ, b('يسقط صوت الحرف', 'Omit the consonant'),
            );
    }
    if (id === 'tanwin-fath' || id === 'tanwin') {
        return index % 3 === 1
            ? question(
                b('ما الذي يحدّد حكم التنوين في الوصل هنا؟', 'What determines the tanwīn rule when joining here?'),
                joinTanwin, b('الحرف السابق للتنوين وحده', 'Only the letter before the tanwīn'),
                b('وجود الإطار وحده', 'The presence of a frame alone'),
            )
            : id === 'tanwin-fath' ? question(
                b('بماذا يُعوَّض عن تنوين الفتح إذا وقع الوقف هنا؟', 'What replaces the fatḥ tanwīn at a stop here?'),
                longA, retainedTanwin, b('ياء مدّ بمقدار حركتين', 'A long ī of two counts'),
            ) : question(
                b('ماذا يحدث للتنوين إذا وقع الوقف بالسكون هنا؟', 'What happens to the tanwīn at a sukūn stop here?'),
                droppedTanwin, retainedTanwin, b('يُعوَّض عنه بواو مدّ', 'A long ū replaces it'),
            );
    }
    if (id === 'silah') {
        return index % 2 === 0
            ? question(
                b('كيف تُقرأ صلة هاء الضمير عند الوصل في هذا الشاهد؟', 'How do you read the pronoun hāʾ’s ṣilah when joining here?'),
                b('تُقرأ الصلة بعد حركة الهاء', 'Read ṣilah after the hāʾ vowel'),
                dropSilah, b('تتحوّل الهاء إلى تاء', 'The hāʾ changes to tāʾ'),
            )
            : question(
                b('ماذا يحدث للصلة إذا وقع الوقف على الهاء بالسكون؟', 'What happens to ṣilah at a sukūn stop on hāʾ?'),
                dropSilah, b('تبقى الصلة بطولها في الوصل', 'Keep ṣilah at its joined length'),
                b('تُحذف الهاء وتبقى الصلة', 'Drop hāʾ and keep ṣilah'),
            );
    }
    return question(
        b('أين تبحث عن دلالة الوقف في هذا الشاهد؟', 'Where do you look for guidance about pausing in this excerpt?'),
        b('في سياق الكلام وعلامات الوقف في المصحف', 'In the context and the muṣḥaf’s pause signs'),
        b('في الإطار الملوّن وحده', 'In the colored frame alone'),
        b('في لون حرف المدّ وحده', 'In the color of the madd letter alone'),
    );
}

const builders = {
    ghunnah: ghunnahQuestion,
    qalqalah: qalqalahQuestion,
    tafkhim: tafkhimQuestion,
    silent: silentQuestion,
    'stop-frame': frameQuestion,
};

export function buildConsonantMarkPagePracticeQuestion(
    rule: ConsonantMarkPracticeRule, witness: PageWitness, index: number,
): PagePracticeQuestion {
    return makePagePracticeQuestion(witness, index, builders[rule](witness, index));
}
