import type { Language } from './translations';

const labels: Record<Language, readonly [reading: string, review: string, audio: string, library: string, nowReading: string, shortcuts: string]> = {
    ar: ['القراءة', 'المراجعة', 'الصوت', 'المكتبة', 'في القراءة الآن', 'اختصارات'],
    en: ['Reading', 'Review', 'Audio', 'Library', 'Now reading', 'Shortcuts'],
    am: ['ንባብ', 'ክለሳ', 'ድምፅ', 'ቤተ መጻሕፍት', 'አሁን የሚነበበው', 'አቋራጮች'],
    bn: ['পঠন', 'পুনরাবৃত্তি', 'অডিও', 'লাইব্রেরি', 'এখন পড়ছেন', 'শর্টকাট'],
    bs: ['Čitanje', 'Ponavljanje', 'Zvuk', 'Zbirka', 'Trenutno čitate', 'Prečice'],
    de: ['Lesen', 'Wiederholen', 'Audio', 'Bibliothek', 'Aktuelle Lesestelle', 'Kurzbefehle'],
    es: ['Lectura', 'Repaso', 'Audio', 'Biblioteca', 'Lectura actual', 'Atajos'],
    fa: ['خواندن', 'مرور', 'صدا', 'کتابخانه', 'در حال خواندن', 'میان‌برها'],
    fr: ['Lecture', 'Révision', 'Audio', 'Bibliothèque', 'Lecture en cours', 'Raccourcis'],
    ha: ['Karatu', 'Bita', 'Sauti', 'Ma’ajiya', 'Karatu na yanzu', 'Gajerun hanyoyi'],
    hi: ['पठन', 'दोहराव', 'ऑडियो', 'संग्रह', 'अभी पढ़ रहे हैं', 'शॉर्टकट'],
    id: ['Bacaan', 'Murajaah', 'Audio', 'Koleksi', 'Sedang dibaca', 'Pintasan'],
    ja: ['読書', '復習', '音声', 'ライブラリ', '読書中', 'ショートカット'],
    kk: ['Оқу', 'Қайталау', 'Дыбыс', 'Кітапхана', 'Оқып жатқан аят', 'Жарлықтар'],
    ko: ['읽기', '복습', '오디오', '보관함', '읽는 중', '바로가기'],
    ku: ['Xwendin', 'Dubarekirin', 'Deng', 'Pirtûkxane', 'Niha dixwînî', 'Kurterê'],
    ms: ['Bacaan', 'Ulang kaji', 'Audio', 'Pustaka', 'Sedang dibaca', 'Pintasan'],
    om: ['Dubbisa', 'Irra deebii', 'Sagalee', 'Kuusaa', 'Amma dubbisaa', 'Kara gabaabaa'],
    ru: ['Чтение', 'Повторение', 'Аудио', 'Библиотека', 'Сейчас читается', 'Быстрый доступ'],
    rw: ['Gusoma', 'Gusubiramo', 'Amajwi', 'Isomero', 'Uri gusoma', 'Inzira ngufi'],
    si: ['කියවීම', 'පුනරීක්ෂණය', 'ශ්‍රව්‍ය', 'පුස්තකාලය', 'දැන් කියවන්නේ', 'කෙටිමං'],
    sq: ['Lexim', 'Përsëritje', 'Audio', 'Bibliotekë', 'Po lexoni', 'Shkurtore'],
    sw: ['Kusoma', 'Kurudia', 'Sauti', 'Maktaba', 'Unachosoma sasa', 'Njia za mkato'],
    ta: ['வாசிப்பு', 'மீள்பார்வை', 'ஒலி', 'நூலகம்', 'தற்போதைய வாசிப்பு', 'குறுக்குவழிகள்'],
    tl: ['Pagbasa', 'Pagbabalik-aral', 'Audio', 'Aklatan', 'Binabasa ngayon', 'Mga shortcut'],
    tr: ['Okuma', 'Tekrar', 'Ses', 'Kitaplık', 'Şu an okunan', 'Kısayollar'],
    ur: ['تلاوت', 'دہرائی', 'آڈیو', 'کتب خانہ', 'زیرِ مطالعہ', 'مختصر راستے'],
    uz: ['O‘qish', 'Takrorlash', 'Ovoz', 'Kutubxona', 'Hozir o‘qilmoqda', 'Yorliqlar'],
    vi: ['Đọc', 'Ôn tập', 'Âm thanh', 'Thư viện', 'Đang đọc', 'Lối tắt'],
    yo: ['Kíkà', 'Àtúnyẹ̀wò', 'Ohùn', 'Ilé-ìkàwé', 'Ohun tí ò ń kà', 'Àwọn ọ̀nà abuja'],
    zh: ['阅读', '复习', '音频', '资料库', '正在阅读', '快捷方式'],
};

export function webMushafShelfText(language: Language) {
    const [reading, review, audio, library, nowReading, shortcuts] = labels[language] ?? labels.en;
    return { reading, review, audio, library, nowReading, shortcuts };
}
