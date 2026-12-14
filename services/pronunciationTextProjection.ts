import overrides from './pronunciationTextOverrides.json' with { type: 'json' };

type Spellings = Readonly<Record<string, string>>;
type SpellingEdit = { offset: number; count: number; replacement: string };

const doubleVowels = { ā: 'aa', ī: 'ii', ū: 'uu', ē: 'ee', ʾ: 'ʼ', ʿ: '‘', '…': '·' };
const spanish = { sh: 'š', j: 'ǧ', th: 'ṯ', dh: 'ḏ', kh: 'ḫ', gh: 'ġ' };
const russian = {
    b: 'б', t: 'т', th: 'с̱', j: 'дж', ḥ: 'хь', kh: 'хъ', d: 'д', dh: 'з̱', r: 'р', z: 'з',
    s: 'с', sh: 'ш', ṣ: 'с̣', ḍ: 'д̣', ṭ: 'т̣', ẓ: 'з̣', gh: 'гъ', f: 'ф', q: 'къ', k: 'к',
    l: 'л', m: 'м', n: 'н', h: 'х', w: 'в', y: 'й', ʾ: 'ʼ', ʿ: '‘',
    a: 'а', i: 'и', u: 'у', ā: 'аа', ī: 'ии', ū: 'уу', ē: 'ээ', aw: 'ау', ay: 'ай',
};
const spellings: Partial<Record<string, Spellings>> = {
    bs: { j: 'dž', sh: 'š' },
    de: { ...spanish, aw: 'au', ay: 'ai' },
    es: spanish,
    fr: { sh: 'ch', j: 'dj', u: 'ou', ā: 'â', ī: 'î', ū: 'oû', ē: 'é', aw: 'aou', ay: 'aï' },
    ha: doubleVowels,
    kk: { ...russian, j: 'ж', ḥ: 'һ', kh: 'х', gh: 'ғ', q: 'қ', w: 'у', u: 'ұ', ē: 'әә' },
    ms: { sh: 'sy', ʿ: '‘', ʾ: '’' },
    ru: russian,
    sq: { ...doubleVowels, j: 'xh', y: 'j', w: 'v', kh: 'ḫ', gh: 'ġ', ʿ: '’', '…': '…', aw: 'au', ay: 'aj' },
    sw: doubleVowels,
    tl: { j: 'dy', sh: 'sy', ʾ: 'ʼ', ʿ: '‘' },
    uz: { kh: 'x', gh: 'gʻ', w: 'v', ʾ: 'ʼ', ʿ: '‘', aw: 'av' },
};
const approvedEdits: Partial<Record<string, Readonly<Record<string, readonly SpellingEdit[]>>>> = overrides;

// A source digraph can represent two adjacent sounds. The reviewed edits disambiguate those positions.
const sourceSounds = /aw(?![aeiouāīūēw]| w)|ay(?![aeiouāīūēy]| y)|sh|ch|gh|kh|dh|th|./gu;

export function projectPronunciation(text: string, language: string, surah: number, ayah: number): string {
    const rule = spellings[language];
    if (!rule) throw new Error('No pronunciation spelling for ' + language);
    let written = text.toLowerCase()
        .replace(sourceSounds, sound => rule[sound] ?? sound)
        .replace(/(?!\p{Lm})\p{L}/u, letter => letter.toUpperCase());
    for (const { offset, count, replacement } of approvedEdits[language]?.[surah + ':' + ayah] ?? []) {
        written = written.slice(0, offset) + replacement + written.slice(offset + count);
    }
    return written;
}
