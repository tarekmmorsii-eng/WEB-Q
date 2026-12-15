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

const navigationLabels: Record<Language, readonly [siteTools: string, bookmarks: string]> = {
    ar: ['أدوات الموقع', 'المرجعيات والسجل'],
    en: ['Site tools', 'Bookmarks & history'],
    am: ['የጣቢያ መሣሪያዎች', 'ዕልባቶች እና ታሪክ'],
    bn: ['সাইটের সরঞ্জাম', 'বুকমার্ক ও ইতিহাস'],
    bs: ['Alati stranice', 'Oznake i historija'],
    de: ['Website-Tools', 'Lesezeichen und Verlauf'],
    es: ['Herramientas del sitio', 'Marcadores e historial'],
    fa: ['ابزارهای سایت', 'نشانک‌ها و تاریخچه'],
    fr: ['Outils du site', 'Signets et historique'],
    ha: ['Kayan aikin shafi', 'Alamomi da tarihin karatu'],
    hi: ['साइट के उपकरण', 'बुकमार्क और इतिहास'],
    id: ['Alat situs', 'Penanda dan riwayat'],
    ja: ['サイトの機能', 'しおりと履歴'],
    kk: ['Сайт құралдары', 'Бетбелгілер мен тарих'],
    ko: ['사이트 도구', '책갈피 및 기록'],
    ku: ['Amûrên malperê', 'Nîşan û dîroka xwendinê'],
    ms: ['Alat laman', 'Penanda buku dan sejarah'],
    om: ['Meeshaalee marsariitii', 'Mallattoolee fi seenaa dubbisaa'],
    ru: ['Инструменты сайта', 'Закладки и история'],
    rw: ['Ibikoresho by’urubuga', 'Ibirango n’amateka yo gusoma'],
    si: ['අඩවි මෙවලම්', 'පිටු සලකුණු සහ ඉතිහාසය'],
    sq: ['Mjetet e faqes', 'Faqeshënuesit dhe historiku'],
    sw: ['Zana za tovuti', 'Alamisho na historia'],
    ta: ['தளக் கருவிகள்', 'புத்தகக்குறிகளும் வரலாறும்'],
    tl: ['Mga tool ng site', 'Mga bookmark at kasaysayan'],
    tr: ['Site araçları', 'Yer imleri ve geçmiş'],
    ur: ['ویب سائٹ کے اوزار', 'نشانیاں اور سابقہ مطالعہ'],
    uz: ['Sayt vositalari', 'Xatcho‘plar va tarix'],
    vi: ['Công cụ trang web', 'Dấu trang và lịch sử'],
    yo: ['Àwọn irinṣẹ ojú-òpó', 'Àmì ìwé àti ìtàn kíkà'],
    zh: ['网站工具', '书签与阅读历史'],
};

const readingActionLabels: Partial<Record<Language, { pageBookmark: string; recitationPlayer: string }>> = {
    ar: { pageBookmark: 'مرجعية الصفحة', recitationPlayer: 'مشغّل التلاوة' },
    en: { pageBookmark: 'Bookmark this page', recitationPlayer: 'Recitation player' },
};

export function webMushafShelfText(language: Language) {
    const [reading, review, audio, library, nowReading, shortcuts] = labels[language] ?? labels.en;
    const [siteTools, bookmarks] = navigationLabels[language] ?? navigationLabels.en;
    return { reading, review, audio, library, nowReading, shortcuts, siteTools, bookmarks, ...readingActionLabels[language] };
}
