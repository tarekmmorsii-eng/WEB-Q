const welcomeCopy = {
  "تعذّر تشغيل الصوت. جرّب إعادة الاستماع.": "Audio tidak dapat dimainkan. Cuba mainkan perkataan itu sekali lagi.",
  "تقييم حفظ السورة": "Nilaikan sebuah surah",
  "تقييم آية واحدة": "Nilaikan ayat",
  "إحصاءات قوة الحفظ": "Statistik hafalan",
  "تسجيل متتابع من آية إلى التالية": "Catat ayat-ayat berturut-turut",
  "تلاوتك على صفحة المصحف مع تظليل الآية": "Mainkan bacaan anda dengan penyerlahan ayat",
  "مشاركة التلاوة داخل المصحف أو كملف صوتي": "Kongsi dalam Mushaf atau sebagai fail audio",
  "ألوان أحكام التجويد في جزء عمّ": "Belajar dan uji tajwid dengan Mushaf berkod warna",
  "شرح حكم المدّ الطبيعي": "Pemanjangan semula jadi dijelaskan",
  "أمثلة من الصفحة الحالية": "Contoh dari halaman semasa",
  "أمثلة من السورة": "Contoh dari surah",
  "اختبار أحكام التجويد من الصفحة الحالية": "Kuiz Tajwid dari halaman semasa",
  "إعراب الآية": "Penghuraian ayat",
  "إعراب الكلمات والروابط بينها": "Penghuraian perkataan dan perhubungan",
  "كتب الإعراب المتاحة": "Rujukan tatabahasa yang ada",
  "دليل المتشابهات حسب السورة": "Ayat yang serupa dengan surah",
  "متشابهات آية بعينها": "Padanan untuk ayat tertentu",
  "اختبار «اعرف الموضع ثم أكمل»": "Kenal pasti petikan dan lengkapkannya",
  "جولات لمراجعة المتشابهات": "Pusingan semakan ayat yang serupa",
  "اللقطات، استخدم السهمين للتنقل": "Tangkapan skrin. Gunakan kekunci anak panah untuk menavigasi.",
  "اللقطة السابقة": "Tangkapan skrin sebelumnya",
  "اللقطة التالية": "Tangkapan skrin seterusnya",
  "كبّر لقطة": "Besarkan tangkapan skrin:",
  "عربي": "maksud bahasa arab"
};
const welcomePracticeLabels = {"reveal": "Dedahkan", "hide": "Ketik untuk menyembunyikan semula", "difficult": "Penilaian sampel. Ayat yang tidak dinilai mengekalkan penanda ayat asalnya.", "unrated": "Ayat tersembunyi mempunyai lencana nombor {color}.", "surahs": {"100": "Al-Adiyat", "101": "Al-Qari’ah", "102": "At-Takathur"}, "verse": "ayat", "word": "Dedahkan"};
const welcomePractice = { ...welcomePracticeLabels, verse: (n, s) => `${s} · ${welcomePracticeLabels.verse} ${n}`, word: (n, v) => `${v} · ${n}`, progress: (n, c) => `${n} / ${c}`, reveal: s => `${welcomePracticeLabels.reveal} · ${s}`, hide: s => `${s} · ${welcomePracticeLabels.hide}`, rating: () => welcomePracticeLabels.unrated };
const welcomeGalleryImages = new Set(["hifz600-word-meaning-review", "hifz600-word-note-editor", "irab-books-web", "irab-verse-web", "irab-words-web", "rating600-ayah", "rating600-stats", "rating600-surah", "reader", "reader-page600-photo", "record-guide-live", "record-guide-own-player", "record-guide-tab-send", "similar-ayah-results", "similar-guide-inside", "similar-rounds", "similar-verses", "tafsir-with-more", "tajweed-juz30-web", "word-meaning"]);
