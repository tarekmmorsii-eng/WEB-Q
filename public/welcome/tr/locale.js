const welcomeCopy = {
  "تعذّر تشغيل الصوت. جرّب إعادة الاستماع.": "Ses çalınamadı. Kelimeyi tekrar çalmayı deneyin.",
  "تقييم حفظ السورة": "Bir sureyi derecelendirin",
  "تقييم آية واحدة": "Bir ayeti değerlendirin",
  "إحصاءات قوة الحفظ": "Ezberleme istatistikleri",
  "تسجيل متتابع من آية إلى التالية": "Ardışık ayetleri kaydedin",
  "تلاوتك على صفحة المصحف مع تظليل الآية": "Ayet vurgulayarak okuyuşunuzu çalın",
  "مشاركة التلاوة داخل المصحف أو كملف صوتي": "Mushaf'ta veya ses dosyası olarak paylaşın",
  "ألوان أحكام التجويد في جزء عمّ": "Renk kodlu Mushaf ile tecvid öğrenin ve test edin",
  "شرح حكم المدّ الطبيعي": "Doğal uzama açıklandı",
  "أمثلة من الصفحة الحالية": "Mevcut sayfadan örnekler",
  "أمثلة من السورة": "Sureden örnekler",
  "اختبار أحكام التجويد من الصفحة الحالية": "Mevcut sayfadan tecvid testi",
  "إعراب الآية": "Ayet ayrıştırma",
  "إعراب الكلمات والروابط بينها": "Kelime ayrıştırma ve ilişkiler",
  "كتب الإعراب المتاحة": "Mevcut gramer referansları",
  "دليل المتشابهات حسب السورة": "Surenin benzer ayetleri",
  "متشابهات آية بعينها": "Belirli bir ayet için eşleşmeler",
  "اختبار «اعرف الموضع ثم أكمل»": "Pasajı tanımlayın ve tamamlayın",
  "جولات لمراجعة المتشابهات": "Benzer ayet inceleme turları",
  "اللقطات، استخدم السهمين للتنقل": "Ekran görüntüleri. Gezinmek için ok tuşlarını kullanın.",
  "اللقطة السابقة": "Önceki ekran görüntüsü",
  "اللقطة التالية": "Sonraki ekran görüntüsü",
  "كبّر لقطة": "Ekran görüntüsünü büyüt:",
  "عربي": "Arapça anlamı"
};
const welcomePracticeLabels = {"reveal": "Açıkla", "hide": "Tekrar gizlemek için dokunun", "difficult": "Örnek derecelendirmeler. Derecelendirilmemiş ayetler orijinal ayet işaretleyicilerini korur.", "unrated": "Gizli ayetlerde {renk} rakamlı rozetler bulunur.", "surahs": {"100": "El-Adiyat", "101": "El-Qari'ah", "102": "At-Takathur"}, "verse": "Ayet", "word": "Açıkla"};
const welcomePractice = { ...welcomePracticeLabels, verse: (n, s) => `${s} · ${welcomePracticeLabels.verse} ${n}`, word: (n, v) => `${v} · ${n}`, progress: (n, c) => `${n} / ${c}`, reveal: s => `${welcomePracticeLabels.reveal} · ${s}`, hide: s => `${s} · ${welcomePracticeLabels.hide}`, rating: () => welcomePracticeLabels.unrated };
const welcomeGalleryImages = new Set(["hifz600-word-meaning-review", "hifz600-word-note-editor", "irab-books-web", "irab-verse-web", "irab-words-web", "rating600-ayah", "rating600-stats", "rating600-surah", "reader", "reader-page600-photo", "record-guide-live", "record-guide-own-player", "record-guide-tab-send", "similar-ayah-results", "similar-guide-inside", "similar-rounds", "similar-verses", "tafsir-with-more", "tajweed-juz30-web", "tajweed-lesson-web", "tajweed-page-quiz-web", "tajweed-page-witnesses-web", "tajweed-surah-witnesses-web", "word-meaning"]);
