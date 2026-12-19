const welcomeCopy = {
  "تعذّر تشغيل الصوت. جرّب إعادة الاستماع.": "Audioja nuk mund të luhej. Provoni të luani përsëri fjalën.",
  "تقييم حفظ السورة": "Vlerësoni një sure",
  "تقييم آية واحدة": "Vlerësoni një varg",
  "إحصاءات قوة الحفظ": "Statistikat e memorizimit",
  "تسجيل متتابع من آية إلى التالية": "Regjistroni vargje të njëpasnjëshme",
  "تلاوتك على صفحة المصحف مع تظليل الآية": "Luaj recitimin tuaj me theksimin e vargjeve",
  "مشاركة التلاوة داخل المصحف أو كملف صوتي": "Ndani në Mushaf ose si skedar audio",
  "ألوان أحكام التجويد في جزء عمّ": "Mësoni dhe provoni texhvidin me një Mushaf të koduar me ngjyra",
  "شرح حكم المدّ الطبيعي": "Zgjatimi natyror shpjegohet",
  "أمثلة من الصفحة الحالية": "Shembuj nga faqja aktuale",
  "أمثلة من السورة": "Shembuj nga sureja",
  "اختبار أحكام التجويد من الصفحة الحالية": "Kuizi i Tajweed nga faqja aktuale",
  "إعراب الآية": "Analiza e vargjeve",
  "إعراب الكلمات والروابط بينها": "Analizimi i fjalëve dhe marrëdhëniet",
  "كتب الإعراب المتاحة": "Referencat gramatikore të disponueshme",
  "دليل المتشابهات حسب السورة": "Ajete të ngjashme nga sureja",
  "متشابهات آية بعينها": "Përputhet për një varg specifik",
  "اختبار «اعرف الموضع ثم أكمل»": "Identifikoni fragmentin dhe plotësoni atë",
  "جولات لمراجعة المتشابهات": "Raunde të ngjashme të rishikimit të vargjeve",
  "اللقطات، استخدم السهمين للتنقل": "Pamjet e ekranit. Përdorni tastet e shigjetave për të lundruar.",
  "اللقطة السابقة": "Pamja e mëparshme e ekranit",
  "اللقطة التالية": "Pamja tjetër e ekranit",
  "كبّر لقطة": "Zmadhoni pamjen e ekranit:",
  "عربي": "Kuptimi arab"
};
const welcomePracticeLabels = {"reveal": "Zbuloni", "hide": "Prekni për t'u fshehur përsëri", "difficult": "Vlerësimet e mostrave. Vargjet e pavlerësuara mbajnë shenjën e tyre origjinale të vargjeve.", "unrated": "Vargjet e fshehura kanë distinktivë me numra {color}.", "surahs": {"100": "El-Adijat", "101": "El-Kari’ah", "102": "Et-Takathur"}, "verse": "Ajeti", "word": "Zbuloni"};
const welcomePractice = { ...welcomePracticeLabels, verse: (n, s) => `${s} · ${welcomePracticeLabels.verse} ${n}`, word: (n, v) => `${v} · ${n}`, progress: (n, c) => `${n} / ${c}`, reveal: s => `${welcomePracticeLabels.reveal} · ${s}`, hide: s => `${s} · ${welcomePracticeLabels.hide}`, rating: () => welcomePracticeLabels.unrated };
const welcomeGalleryImages = new Set(["hifz600-word-meaning-review", "hifz600-word-note-editor", "irab-books-web", "irab-verse-web", "irab-words-web", "rating600-ayah", "rating600-stats", "rating600-surah", "reader", "reader-page600-photo", "record-guide-live", "record-guide-own-player", "record-guide-tab-send", "similar-ayah-results", "similar-guide-inside", "similar-rounds", "similar-verses", "tafsir-with-more", "tajweed-juz30-web", "word-meaning"]);
