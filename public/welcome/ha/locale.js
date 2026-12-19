const welcomeCopy = {
  "تعذّر تشغيل الصوت. جرّب إعادة الاستماع.": "Audio ba zai iya kunna ba. Gwada sake kunna kalmar.",
  "تقييم حفظ السورة": "Rate surah",
  "تقييم آية واحدة": "Raba aya",
  "إحصاءات قوة الحفظ": "Kididdigar haddar",
  "تسجيل متتابع من آية إلى التالية": "Yi rikodin ayoyi a jere",
  "تلاوتك على صفحة المصحف مع تظليل الآية": "Kunna karatun ku tare da haskaka ayar",
  "مشاركة التلاوة داخل المصحف أو كملف صوتي": "Raba cikin Musxaf ko azaman fayil mai jiwuwa",
  "ألوان أحكام التجويد في جزء عمّ": "Koyi kuma ku gwada tajweed tare da Musaf mai launi",
  "شرح حكم المدّ الطبيعي": "Halitta elongation bayyana",
  "أمثلة من الصفحة الحالية": "Misalai daga shafin na yanzu",
  "أمثلة من السورة": "Misalai daga surah",
  "اختبار أحكام التجويد من الصفحة الحالية": "Tajweed Quiz daga shafin na yanzu",
  "إعراب الآية": "Ayar tantancewa",
  "إعراب الكلمات والروابط بينها": "Fassara kalmomi da alaƙa",
  "كتب الإعراب المتاحة": "Akwai nassoshin nahawu",
  "دليل المتشابهات حسب السورة": "Irin wannan ayoyi na surah",
  "متشابهات آية بعينها": "Daidaita don takamaiman aya",
  "اختبار «اعرف الموضع ثم أكمل»": "Gano nassi kuma kammala shi",
  "جولات لمراجعة المتشابهات": "Makamantan aya ta sake dubawa",
  "اللقطات، استخدم السهمين للتنقل": "Hotunan hotuna. Yi amfani da maɓallin kibiya don kewayawa.",
  "اللقطة السابقة": "Hoton hoto na baya",
  "اللقطة التالية": "Hoton hoto na gaba",
  "كبّر لقطة": "Ƙara girman hoton allo:",
  "عربي": "Ma'anar Larabci"
};
const welcomePracticeLabels = {"reveal": "Bayyana", "hide": "Matsa don sake ɓoyewa", "difficult": "Samfuran ƙididdiga. Ayoyin da ba a tantance su ba suna riƙe alamar ayar su ta asali.", "unrated": "Ɓoyayyun ayoyin suna da bajojin lamba {launi.", "surahs": {"100": "Al-Adiyat", "101": "Al-Qari’ah", "102": "At-Takathur"}, "verse": "Aya", "word": "Bayyana"};
const welcomePractice = { ...welcomePracticeLabels, verse: (n, s) => `${s} · ${welcomePracticeLabels.verse} ${n}`, word: (n, v) => `${v} · ${n}`, progress: (n, c) => `${n} / ${c}`, reveal: s => `${welcomePracticeLabels.reveal} · ${s}`, hide: s => `${s} · ${welcomePracticeLabels.hide}`, rating: () => welcomePracticeLabels.unrated };
const welcomeGalleryImages = new Set(["hifz600-word-meaning-review", "hifz600-word-note-editor", "irab-books-web", "irab-verse-web", "irab-words-web", "rating600-ayah", "rating600-stats", "rating600-surah", "reader", "reader-page600-photo", "record-guide-live", "record-guide-own-player", "record-guide-tab-send", "similar-ayah-results", "similar-guide-inside", "similar-rounds", "similar-verses", "tafsir-with-more", "tajweed-juz30-web", "word-meaning"]);
