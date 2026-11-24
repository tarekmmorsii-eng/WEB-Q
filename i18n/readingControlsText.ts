import type { Language } from './translations';

const labels: Record<Language, readonly [practice: string, more: string]> = {
    ar: ['اختبار الحفظ', 'المزيد'],
    en: ['Review', 'More'],
    id: ['Uji hafalan', 'Lainnya'],
    ms: ['Uji hafalan', 'Lagi'],
    ur: ['حفظ کی مشق', 'مزید'],
    bn: ['মুখস্থ পরীক্ষা', 'আরও'],
    tr: ['Ezber testi', 'Diğer'],
    fa: ['آزمون حفظ', 'بیشتر'],
    ha: ['Gwajin haddacewa', 'Ƙari'],
    fr: ['Révision', 'Plus'],
    es: ['Repaso', 'Más'],
    de: ['Wiederholen', 'Mehr'],
    ru: ['Повторение', 'Ещё'],
    sw: ['Jaribio la hifadhi', 'Zaidi'],
    zh: ['背诵练习', '更多'],
    ko: ['암송 연습', '더보기'],
    ja: ['暗唱練習', 'その他'],
    bs: ['Provjera hifza', 'Više'],
    sq: ['Provo memorizimin', 'Më shumë'],
    uz: ['Yodni sinash', 'Ko‘proq'],
    kk: ['Жаттауды тексеру', 'Қосымша'],
    ku: ['Ceribandina ezberê', 'Zêdetir'],
    vi: ['Ôn thuộc', 'Thêm'],
    tl: ['Subok ng saulo', 'Higit pa'],
    hi: ['याद की जाँच', 'और'],
    ta: ['மனப்பாடப் பயிற்சி', 'மேலும்'],
    si: ['කටපාඩම් පරීක්ෂාව', 'තවත්'],
    am: ['የሒፍዝ ሙከራ', 'ተጨማሪ'],
    yo: ['Ìdánwò ìrántí', 'Sí i'],
    om: ['Qormaata hifzii', 'Dabalata'],
    rw: ['Isuzuma ryo gufata mu mutwe', 'Ibindi'],
};

export function readingControlsText(language: Language) {
    const [practice, more] = labels[language] || labels.en;
    return { practice, more };
}
