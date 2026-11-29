import type { ikhfaLetters } from '../i18n/tajweedLearningText';

export type IkhfaQuizExample = {
    verse: string;
    page: number;
    words: readonly { text: string; glyph: string }[];
    focus: string;
    trigger: (typeof ikhfaLetters)[number];
    kind: 'within' | 'across' | 'tanwin';
};

// Quran Foundation word-level text_qpc_hafs and code_v2, paired with the source page.
// The first 15 examples cover each ikhfāʾ letter once. The last example includes وقف جائز.
export const ikhfaQuizExamples: readonly IkhfaQuizExample[] = [
    {
        verse: '41:16', page: 478, kind: 'tanwin', trigger: 'ص', focus: 'رِيحٗا',
        words: [{ text: 'رِيحٗا', glyph: '\uFC98' }, { text: 'صَرۡصَرٗا', glyph: '\uFC99' }],
    },
    {
        verse: '79:45', page: 584, kind: 'within', trigger: 'ذ', focus: 'مُنذِرُ',
        words: [{ text: 'مُنذِرُ', glyph: '\uFCD2' }],
    },
    {
        verse: '2:25', page: 5, kind: 'across', trigger: 'ث', focus: 'مِن',
        words: [{ text: 'مِن', glyph: '\uFC51' }, { text: 'ثَمَرَةٖ', glyph: '\uFC52' }],
    },
    {
        verse: '82:11', page: 587, kind: 'tanwin', trigger: 'ك', focus: 'كِرَامٗا',
        words: [{ text: 'كِرَامٗا', glyph: '\uFC73' }, { text: 'كَٰتِبِينَ', glyph: '\uFC74' }],
    },
    {
        verse: '2:50', page: 8, kind: 'within', trigger: 'ج', focus: 'فَأَنجَيۡنَٰكُمۡ',
        words: [{ text: 'فَأَنجَيۡنَٰكُمۡ', glyph: '\uFC59' }],
    },
    {
        verse: '113:2', page: 604, kind: 'across', trigger: 'ش', focus: 'مِن',
        words: [
            { text: 'مِن', glyph: '\uFC59' }, { text: 'شَرِّ', glyph: '\uFC5A' },
            { text: 'مَا', glyph: '\uFC5B' }, { text: 'خَلَقَ', glyph: '\uFC5C' },
        ],
    },
    {
        verse: '34:50', page: 434, kind: 'tanwin', trigger: 'ق', focus: 'سَمِيعٞ',
        words: [{ text: 'سَمِيعٞ', glyph: '\uFC5A' }, { text: 'قَرِيبٞ', glyph: '\uFC5B' }],
    },
    {
        verse: '103:2', page: 601, kind: 'within', trigger: 'س', focus: 'ٱلۡإِنسَٰنَ',
        words: [{ text: 'ٱلۡإِنسَٰنَ', glyph: '\uFC44' }],
    },
    {
        verse: '3:28', page: 53, kind: 'across', trigger: 'د', focus: 'مِن',
        words: [{ text: 'مِن', glyph: '\uFCB0' }, { text: 'دُونِ', glyph: '\uFCB1' }],
    },
    {
        verse: '4:43', page: 85, kind: 'tanwin', trigger: 'ط', focus: 'صَعِيدٗا',
        words: [{ text: 'صَعِيدٗا', glyph: '\uFCBA' }, { text: 'طَيِّبٗا', glyph: '\uFCBB' }],
    },
    {
        verse: '2:59', page: 9, kind: 'within', trigger: 'ز', focus: 'فَأَنزَلۡنَا',
        words: [{ text: 'فَأَنزَلۡنَا', glyph: '\uFC5F' }],
    },
    {
        verse: '2:90', page: 14, kind: 'across', trigger: 'ف', focus: 'مِن',
        words: [{ text: 'مِن', glyph: '\uFC6A' }, { text: 'فَضۡلِهِۦ', glyph: '\uFC6B' }],
    },
    {
        verse: '2:25', page: 5, kind: 'tanwin', trigger: 'ت', focus: 'جَنَّٰتٖ',
        words: [{ text: 'جَنَّٰتٖ', glyph: '\uFC48' }, { text: 'تَجۡرِي', glyph: '\uFC49' }],
    },
    {
        verse: '11:82', page: 231, kind: 'within', trigger: 'ض', focus: 'مَّنضُودٖ',
        words: [{ text: 'مَّنضُودٖ', glyph: '\uFC4C' }],
    },
    {
        verse: '2:210', page: 32, kind: 'within', trigger: 'ظ', focus: 'يَنظُرُونَ',
        words: [{ text: 'يَنظُرُونَ', glyph: '\uFCBC' }],
    },
    {
        verse: '73:5', page: 574, kind: 'tanwin', trigger: 'ث', focus: 'قَوۡلٗا',
        words: [{ text: 'قَوۡلٗا', glyph: '\uFC59' }, { text: 'ثَقِيلًا', glyph: '\uFC5A' }],
    },
    {
        verse: '26:227', page: 376, kind: 'within', trigger: 'ق', focus: 'مُنقَلَبٖ',
        words: [{ text: 'مُنقَلَبٖ', glyph: '\uFCCB' }],
    },
    {
        verse: '3:4', page: 50, kind: 'within', trigger: 'ت', focus: 'ٱنتِقَامٍ',
        words: [{ text: 'ٱنتِقَامٍ', glyph: '\uFC6A' }],
    },
    {
        verse: '2:97', page: 15, kind: 'across', trigger: 'ك', focus: 'مَن',
        words: [{ text: 'مَن', glyph: '\uFC7B' }, { text: 'كَانَ', glyph: '\uFC7C' }],
    },
    {
        verse: '2:184', page: 28, kind: 'tanwin', trigger: 'ف', focus: 'مَّعۡدُودَٰتٖۚ',
        words: [
            { text: 'أَيَّامٗا', glyph: '\uFC62' },
            { text: 'مَّعۡدُودَٰتٖۚ', glyph: '\uFC63\uFC64' },
            { text: 'فَمَن', glyph: '\uFC65' },
        ],
    },
];
