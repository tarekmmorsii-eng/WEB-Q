const welcomeCopy = {
  "تعذّر تشغيل الصوت. جرّب إعادة الاستماع.": "Ohun ko le dun. Gbiyanju lati mu ọrọ naa ṣiṣẹ lẹẹkansi.",
  "تقييم حفظ السورة": "Oṣuwọn surah kan",
  "تقييم آية واحدة": "Oṣuwọn ẹsẹ kan",
  "إحصاءات قوة الحفظ": "Awọn iṣiro iranti",
  "تسجيل متتابع من آية إلى التالية": "Ṣe igbasilẹ awọn ẹsẹ ti o tẹlera",
  "تلاوتك على صفحة المصحف مع تظليل الآية": "Mu kika rẹ ṣiṣẹ pẹlu fifi ẹsẹ han",
  "مشاركة التلاوة داخل المصحف أو كملف صوتي": "Pinpin ninu Mushaf tabi bi faili ohun",
  "ألوان أحكام التجويد في جزء عمّ": "Kọ ẹkọ ati idanwo tajweed pẹlu Musaf ti o ni awọ",
  "شرح حكم المدّ الطبيعي": "Adayeba elongation salaye",
  "أمثلة من الصفحة الحالية": "Awọn apẹẹrẹ lati oju-iwe lọwọlọwọ",
  "أمثلة من السورة": "Awọn apẹẹrẹ lati inu surah",
  "اختبار أحكام التجويد من الصفحة الحالية": "Idanwo Tajweed lati oju-iwe lọwọlọwọ",
  "إعراب الآية": "Itupalẹ ẹsẹ",
  "إعراب الكلمات والروابط بينها": "Ọrọ sisọ ati awọn ibatan",
  "كتب الإعراب المتاحة": "Awọn itọkasi girama ti o wa",
  "دليل المتشابهات حسب السورة": "Awọn ẹsẹ ti o jọra nipasẹ surah",
  "متشابهات آية بعينها": "Awọn ibaamu fun ẹsẹ kan pato",
  "اختبار «اعرف الموضع ثم أكمل»": "Ṣe idanimọ aye naa ki o pari rẹ",
  "جولات لمراجعة المتشابهات": "Awọn iyipo atunyẹwo ẹsẹ ti o jọra",
  "اللقطات، استخدم السهمين للتنقل": "Awọn sikirinisoti. Lo awọn bọtini itọka lati lilö kiri.",
  "اللقطة السابقة": "Sikirinifoto ti tẹlẹ",
  "اللقطة التالية": "Next sikirinifoto",
  "كبّر لقطة": "Ti o tobi sikirinifoto:",
  "عربي": "Itumo Larubawa"
};
const welcomePracticeLabels = {"reveal": "Ifihan", "hide": "Fọwọ ba lati tọju lẹẹkansi", "difficult": "Apeere-wonsi. Awọn ẹsẹ ti ko ni iwọn tọju ami-ami ẹsẹ atilẹba wọn.", "unrated": "Awọn ẹsẹ ti o farapamọ ni awọn baagi nọmba {color}.", "surahs": {"100": "Al-Adiyat", "101": "Al-Qari’ah", "102": "At-Takathur"}, "verse": "Ẹsẹ", "word": "Ifihan"};
const welcomePractice = { ...welcomePracticeLabels, verse: (n, s) => `${s} · ${welcomePracticeLabels.verse} ${n}`, word: (n, v) => `${v} · ${n}`, progress: (n, c) => `${n} / ${c}`, reveal: s => `${welcomePracticeLabels.reveal} · ${s}`, hide: s => `${s} · ${welcomePracticeLabels.hide}`, rating: () => welcomePracticeLabels.unrated };
const welcomeGalleryImages = new Set(["hifz600-word-meaning-review", "hifz600-word-note-editor", "irab-books-web", "irab-verse-web", "irab-words-web", "rating600-ayah", "rating600-stats", "rating600-surah", "reader", "reader-page600-photo", "record-guide-live", "record-guide-own-player", "record-guide-tab-send", "similar-ayah-results", "similar-guide-inside", "similar-rounds", "similar-verses", "tafsir-with-more", "tajweed-juz30-web", "word-meaning"]);
