const welcomeCopy = {
  "تعذّر تشغيل الصوت. جرّب إعادة الاستماع.": "Deng nekarî bilîze. Biceribînin ku peyva dîsa bilîzin.",
  "تقييم حفظ السورة": "Sûreyek binirxînin",
  "تقييم آية واحدة": "ayetekê binirxîne",
  "إحصاءات قوة الحفظ": "Statîstîkên bîranînê",
  "تسجيل متتابع من آية إلى التالية": "Beytên li pey hev tomar bikin",
  "تلاوتك على صفحة المصحف مع تظليل الآية": "Xwendina xwe bi ronîkirina ayetê bilîzin",
  "مشاركة التلاوة داخل المصحف أو كملف صوتي": "Di Muşefê de an jî wekî fayla dengî parve bikin",
  "ألوان أحكام التجويد في جزء عمّ": "Fêrbûn û ceribandina tecwîdê bi Mûşefeke rengînkirî",
  "شرح حكم المدّ الطبيعي": "Dirêjbûna xwezayî diyar kir",
  "أمثلة من الصفحة الحالية": "Nimûneyên ji rûpela heyî",
  "أمثلة من السورة": "Nimûneyên ji sûreyê",
  "اختبار أحكام التجويد من الصفحة الحالية": "Quiz Tajweed ji rûpela niha",
  "إعراب الآية": "Verse parsing",
  "إعراب الكلمات والروابط بينها": "Parskirina peyvan û têkilî",
  "كتب الإعراب المتاحة": "Referansên rêzimanî yên berdest",
  "دليل المتشابهات حسب السورة": "Ayetên bi vî rengî yên sûreyê",
  "متشابهات آية بعينها": "Maçên ji bo ayetek taybetî",
  "اختبار «اعرف الموضع ثم أكمل»": "Derbasbûnê nas bikin û temam bikin",
  "جولات لمراجعة المتشابهات": "Gurdeyên nirxandina ayetên bi heman rengî",
  "اللقطات، استخدم السهمين للتنقل": "Screenshots. Bişkojkên tîrê bikar bînin ku rêve bibin.",
  "اللقطة السابقة": "Dîmenê berê",
  "اللقطة التالية": "Dîmena paşîn",
  "كبّر لقطة": "Dîmenê mezin bikin:",
  "عربي": "Wateya erebî"
};
const welcomePracticeLabels = {"reveal": "Reveal", "hide": "Bikirtînin da ku dîsa veşêrin", "difficult": "Nimûneyên Nimûne. Ayetên bênirx nîşana ayeta xweya orîjînal diparêzin.", "unrated": "Di ayetên veşartî de nîşaneyên hejmara {reng} hene.", "surahs": {"100": "Al-Adiyat", "101": "El-Qari'ah", "102": "At-Takathur"}, "verse": "Ayet", "word": "Reveal"};
const welcomePractice = { ...welcomePracticeLabels, verse: (n, s) => `${s} · ${welcomePracticeLabels.verse} ${n}`, word: (n, v) => `${v} · ${n}`, progress: (n, c) => `${n} / ${c}`, reveal: s => `${welcomePracticeLabels.reveal} · ${s}`, hide: s => `${s} · ${welcomePracticeLabels.hide}`, rating: () => welcomePracticeLabels.unrated };
const welcomeGalleryImages = new Set(["hifz600-word-meaning-review", "hifz600-word-note-editor", "irab-books-web", "irab-verse-web", "irab-words-web", "rating600-ayah", "rating600-stats", "rating600-surah", "reader", "reader-page600-photo", "record-guide-live", "record-guide-own-player", "record-guide-tab-send", "similar-ayah-results", "similar-guide-inside", "similar-rounds", "similar-verses", "tafsir-with-more", "tajweed-juz30-web", "word-meaning"]);
