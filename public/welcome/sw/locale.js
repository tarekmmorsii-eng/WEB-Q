const welcomeCopy = {
  "تعذّر تشغيل الصوت. جرّب إعادة الاستماع.": "Sauti haikuweza kucheza. Jaribu kucheza neno tena.",
  "تقييم حفظ السورة": "Kadiria surah",
  "تقييم آية واحدة": "Kadiria aya",
  "إحصاءات قوة الحفظ": "Takwimu za kukariri",
  "تسجيل متتابع من آية إلى التالية": "Rekodi aya zinazofuatana",
  "تلاوتك على صفحة المصحف مع تظليل الآية": "Cheza kisomo chako kwa kuangazia aya",
  "مشاركة التلاوة داخل المصحف أو كملف صوتي": "Shiriki katika Mushaf au kama faili ya sauti",
  "ألوان أحكام التجويد في جزء عمّ": "Jifunze na ujaribu tajweed ukitumia Mushaf yenye alama za rangi",
  "شرح حكم المدّ الطبيعي": "Urefu wa asili ulielezea",
  "أمثلة من الصفحة الحالية": "Mifano kutoka kwa ukurasa wa sasa",
  "أمثلة من السورة": "Mifano kutoka kwa surah",
  "اختبار أحكام التجويد من الصفحة الحالية": "Maswali ya Tajweed kutoka kwa ukurasa wa sasa",
  "إعراب الآية": "Uchanganuzi wa aya",
  "إعراب الكلمات والروابط بينها": "Uchanganuzi wa maneno na mahusiano",
  "كتب الإعراب المتاحة": "Marejeleo ya sarufi yanayopatikana",
  "دليل المتشابهات حسب السورة": "Aya zinazofanana na surah",
  "متشابهات آية بعينها": "Inalingana kwa aya maalum",
  "اختبار «اعرف الموضع ثم أكمل»": "Tambua kifungu na ukamilishe",
  "جولات لمراجعة المتشابهات": "Raundi za mapitio ya aya zinazofanana",
  "اللقطات، استخدم السهمين للتنقل": "Picha za skrini. Tumia vitufe vya vishale kusogeza.",
  "اللقطة السابقة": "Picha ya skrini iliyotangulia",
  "اللقطة التالية": "Picha ya skrini inayofuata",
  "كبّر لقطة": "Panua picha ya skrini:",
  "عربي": "Maana ya Kiarabu"
};
const welcomePracticeLabels = {"reveal": "Fichua", "hide": "Gusa ili ufiche tena", "difficult": "Ukadiriaji wa sampuli. Aya ambazo hazijakadiriwa huweka alama yake ya asili ya aya.", "unrated": "Aya zilizofichwa zina beji za nambari {color}.", "surahs": {"100": "Al-Adiyat", "101": "Al-Qari’ah", "102": "At-Takathur"}, "verse": "Aya", "word": "Fichua"};
const welcomePractice = { ...welcomePracticeLabels, verse: (n, s) => `${s} · ${welcomePracticeLabels.verse} ${n}`, word: (n, v) => `${v} · ${n}`, progress: (n, c) => `${n} / ${c}`, reveal: s => `${welcomePracticeLabels.reveal} · ${s}`, hide: s => `${s} · ${welcomePracticeLabels.hide}`, rating: () => welcomePracticeLabels.unrated };
const welcomeGalleryImages = new Set(["hifz600-word-meaning-review", "hifz600-word-note-editor", "irab-books-web", "irab-verse-web", "irab-words-web", "rating600-ayah", "rating600-stats", "rating600-surah", "reader", "reader-page600-photo", "record-guide-live", "record-guide-own-player", "record-guide-tab-send", "similar-ayah-results", "similar-guide-inside", "similar-rounds", "similar-verses", "tafsir-with-more", "tajweed-juz30-web", "word-meaning"]);
