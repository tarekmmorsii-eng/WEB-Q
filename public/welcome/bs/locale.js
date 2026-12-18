const welcomeCopy = {
  "تعذّر تشغيل الصوت. جرّب إعادة الاستماع.": "Audio nije mogao reproducirati. Pokušajte ponovo odsvirati riječ.",
  "تقييم حفظ السورة": "Ocijenite suru",
  "تقييم آية واحدة": "Ocijenite stih",
  "إحصاءات قوة الحفظ": "Statistika pamćenja",
  "تسجيل متتابع من آية إلى التالية": "Snimite uzastopne stihove",
  "تلاوتك على صفحة المصحف مع تظليل الآية": "Pustite svoju recitaciju uz isticanje stihova",
  "مشاركة التلاوة داخل المصحف أو كملف صوتي": "Podijelite u Mushafu ili kao audio fajl",
  "ألوان أحكام التجويد في جزء عمّ": "Naučite i testirajte tajvid s Mushafom označenim bojama",
  "شرح حكم المدّ الطبيعي": "Objašnjeno prirodno izduženje",
  "أمثلة من الصفحة الحالية": "Primjeri sa trenutne stranice",
  "أمثلة من السورة": "Primjeri iz sure",
  "اختبار أحكام التجويد من الصفحة الحالية": "Tajweed kviz sa trenutne stranice",
  "إعراب الآية": "Parsing stihova",
  "إعراب الكلمات والروابط بينها": "Rastavljanje riječi i odnosi",
  "كتب الإعراب المتاحة": "Dostupne gramatičke reference",
  "دليل المتشابهات حسب السورة": "Slični ajeti po suri",
  "متشابهات آية بعينها": "Poklapa se za određeni stih",
  "اختبار «اعرف الموضع ثم أكمل»": "Identifikujte odlomak i dovršite ga",
  "جولات لمراجعة المتشابهات": "Slični krugovi pregleda stihova",
  "اللقطات، استخدم السهمين للتنقل": "Screenshots. Koristite tipke sa strelicama za navigaciju.",
  "اللقطة السابقة": "Prethodni snimak ekrana",
  "اللقطة التالية": "Sljedeći snimak ekrana",
  "كبّر لقطة": "Povećaj snimak ekrana:",
  "عربي": "arapsko značenje"
};
const welcomePracticeLabels = {"reveal": "Otkrij", "hide": "Dodirnite da ponovo sakrijete", "difficult": "Ocjene uzoraka. Stihovi bez ocjene zadržavaju svoj originalni stih.", "unrated": "Skriveni stihovi imaju značke sa brojem {color}.", "surahs": {"100": "Al-Adiyat", "101": "Al-Qari'ah", "102": "At-Takathur"}, "verse": "Stih", "word": "Otkrij"};
const welcomePractice = { ...welcomePracticeLabels, verse: (n, s) => `${s} · ${welcomePracticeLabels.verse} ${n}`, word: (n, v) => `${v} · ${n}`, progress: (n, c) => `${n} / ${c}`, reveal: s => `${welcomePracticeLabels.reveal} · ${s}`, hide: s => `${s} · ${welcomePracticeLabels.hide}`, rating: () => welcomePracticeLabels.unrated };
const welcomeGalleryImages = new Set(["hifz600-word-meaning-review", "hifz600-word-note-editor", "irab-books-web", "irab-verse-web", "irab-words-web", "rating600-ayah", "rating600-stats", "rating600-surah", "reader", "reader-page600-photo", "record-guide-live", "record-guide-own-player", "record-guide-tab-send", "similar-ayah-results", "similar-guide-inside", "similar-rounds", "similar-verses", "tafsir-with-more", "tajweed-juz30-web", "word-meaning"]);
