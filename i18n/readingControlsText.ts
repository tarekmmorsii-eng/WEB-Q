import type { Language } from './translations';

const labels: Record<Language, readonly [practice: string, more: string, changePractice: string, tools: string]> = {
    ar: ['اختبار الحفظ', 'المزيد', 'تغيير الاختبار', 'أدوات القراءة'],
    en: ['Review', 'More', 'Change review', 'Reading tools'],
    id: ['Uji hafalan', 'Lainnya', 'Ganti latihan', 'Alat baca'],
    ms: ['Uji hafalan', 'Lagi', 'Tukar latihan', 'Alat bacaan'],
    ur: ['حفظ کی مشق', 'مزید', 'مشق بدلیں', 'مطالعے کے اوزار'],
    bn: ['মুখস্থ পরীক্ষা', 'আরও', 'অনুশীলন বদলান', 'পাঠের সরঞ্জাম'],
    tr: ['Ezber testi', 'Diğer', 'Testi değiştir', 'Okuma araçları'],
    fa: ['آزمون حفظ', 'بیشتر', 'تغییر آزمون', 'ابزارهای خواندن'],
    ha: ['Gwajin haddacewa', 'Ƙari', 'Canja gwaji', 'Kayan karatu'],
    fr: ['Révision', 'Plus', 'Changer de mode', 'Outils de lecture'],
    es: ['Repaso', 'Más', 'Cambiar repaso', 'Controles de lectura'],
    de: ['Wiederholen', 'Mehr', 'Übung ändern', 'Lesewerkzeuge'],
    ru: ['Повторение', 'Ещё', 'Сменить упражнение', 'Инструменты чтения'],
    sw: ['Jaribio la hifadhi', 'Zaidi', 'Badili jaribio', 'Zana za kusoma'],
    zh: ['背诵练习', '更多', '更换练习', '阅读工具'],
    ko: ['암송 연습', '더보기', '연습 변경', '읽기 도구'],
    ja: ['暗唱練習', 'その他', '練習を変更', '読書ツール'],
    bs: ['Provjera hifza', 'Više', 'Promijeni vježbu', 'Alati za čitanje'],
    sq: ['Provo memorizimin', 'Më shumë', 'Ndrysho ushtrimin', 'Mjetet e leximit'],
    uz: ['Yodni sinash', 'Ko‘proq', 'Mashqni almashtirish', 'O‘qish vositalari'],
    kk: ['Жаттауды тексеру', 'Қосымша', 'Жаттығуды ауыстыру', 'Оқу құралдары'],
    ku: ['Ceribandina ezberê', 'Zêdetir', 'Ceribandinê biguherîne', 'Amûrên xwendinê'],
    vi: ['Ôn thuộc', 'Thêm', 'Đổi bài ôn', 'Công cụ đọc'],
    tl: ['Subok ng saulo', 'Higit pa', 'Palitan ang pagsasanay', 'Mga gamit sa pagbasa'],
    hi: ['याद की जाँच', 'और', 'अभ्यास बदलें', 'पढ़ने के उपकरण'],
    ta: ['மனப்பாடப் பயிற்சி', 'மேலும்', 'பயிற்சியை மாற்று', 'வாசிப்புக் கருவிகள்'],
    si: ['කටපාඩම් පරීක්ෂාව', 'තවත්', 'අභ්‍යාසය වෙනස් කරන්න', 'කියවීමේ මෙවලම්'],
    am: ['የሒፍዝ ሙከራ', 'ተጨማሪ', 'ልምምዱን ቀይር', 'የንባብ መሣሪያዎች'],
    yo: ['Ìdánwò ìrántí', 'Sí i', 'Yí ìdánwò padà', 'Àwọn irinṣẹ́ kíkà'],
    om: ['Qormaata hifzii', 'Dabalata', 'Qormaata jijjiiri', 'Meeshaalee dubbisaa'],
    rw: ['Isuzuma ryo gufata mu mutwe', 'Ibindi', 'Hindura isuzuma', 'Ibikoresho byo gusoma'],
};

export function readingControlsText(language: Language) {
    const [practice, more, changePractice, tools] = labels[language] || labels.en;
    return { practice, more, changePractice, tools };
}
