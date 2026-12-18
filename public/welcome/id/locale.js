const welcomeCopy = {
  "تعذّر تشغيل الصوت. جرّب إعادة الاستماع.": "Audio tidak dapat diputar. Coba mainkan kata itu lagi.",
  "تقييم حفظ السورة": "Nilai sebuah surah",
  "تقييم آية واحدة": "Nilai sebuah ayat",
  "إحصاءات قوة الحفظ": "Statistik menghafal",
  "تسجيل متتابع من آية إلى التالية": "Rekam ayat berturut-turut",
  "تلاوتك على صفحة المصحف مع تظليل الآية": "Mainkan bacaan Anda dengan penyorotan ayat",
  "مشاركة التلاوة داخل المصحف أو كملف صوتي": "Bagikan di Mushaf atau sebagai file audio",
  "ألوان أحكام التجويد في جزء عمّ": "Pelajari dan uji tajwid dengan mushaf berkode warna",
  "شرح حكم المدّ الطبيعي": "Perpanjangan alami dijelaskan",
  "أمثلة من الصفحة الحالية": "Contoh dari halaman saat ini",
  "أمثلة من السورة": "Contoh dari surah",
  "اختبار أحكام التجويد من الصفحة الحالية": "Kuis Tajwid dari halaman saat ini",
  "إعراب الآية": "Penguraian ayat",
  "إعراب الكلمات والروابط بينها": "Penguraian kata dan hubungan",
  "كتب الإعراب المتاحة": "Referensi tata bahasa yang tersedia",
  "دليل المتشابهات حسب السورة": "Ayat serupa menurut surah",
  "متشابهات آية بعينها": "Cocok untuk ayat tertentu",
  "اختبار «اعرف الموضع ثم أكمل»": "Identifikasi bagian tersebut dan selesaikan",
  "جولات لمراجعة المتشابهات": "Putaran ulasan ayat serupa",
  "اللقطات، استخدم السهمين للتنقل": "Tangkapan layar. Gunakan tombol panah untuk bernavigasi.",
  "اللقطة السابقة": "Tangkapan layar sebelumnya",
  "اللقطة التالية": "Tangkapan layar berikutnya",
  "كبّر لقطة": "Perbesar tangkapan layar:",
  "عربي": "arti bahasa arab"
};
const welcomePracticeLabels = {"reveal": "Mengungkapkan", "hide": "Ketuk untuk menyembunyikan lagi", "difficult": "Peringkat sampel. Ayat-ayat yang tidak diberi peringkat tetap mempertahankan penanda ayat aslinya.", "unrated": "Ayat-ayat tersembunyi memiliki lencana nomor {warna}.", "surahs": {"100": "Al-Adiyat", "101": "Al-Qari'ah", "102": "At-Takathur"}, "verse": "Ayat", "word": "Mengungkapkan"};
const welcomePractice = { ...welcomePracticeLabels, verse: (n, s) => `${s} · ${welcomePracticeLabels.verse} ${n}`, word: (n, v) => `${v} · ${n}`, progress: (n, c) => `${n} / ${c}`, reveal: s => `${welcomePracticeLabels.reveal} · ${s}`, hide: s => `${s} · ${welcomePracticeLabels.hide}`, rating: () => welcomePracticeLabels.unrated };
const welcomeGalleryImages = new Set(["hifz600-word-meaning-review", "hifz600-word-note-editor", "irab-books-web", "irab-verse-web", "irab-words-web", "rating600-ayah", "rating600-stats", "rating600-surah", "reader", "reader-page600-photo", "record-guide-live", "record-guide-own-player", "record-guide-tab-send", "similar-ayah-results", "similar-guide-inside", "similar-rounds", "similar-verses", "tafsir-with-more", "tajweed-juz30-web", "tajweed-lesson-web", "tajweed-page-quiz-web", "tajweed-page-witnesses-web", "tajweed-surah-witnesses-web", "word-meaning"]);
