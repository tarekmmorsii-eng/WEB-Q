const welcomeCopy = {
  "تعذّر تشغيل الصوت. جرّب إعادة الاستماع.": "Audio konnte nicht abgespielt werden. Versuchen Sie noch einmal, das Wort zu spielen.",
  "تقييم حفظ السورة": "Bewerten Sie eine Sure",
  "تقييم آية واحدة": "Bewerten Sie einen Vers",
  "إحصاءات قوة الحفظ": "Auswendiglernstatistiken",
  "تسجيل متتابع من آية إلى التالية": "Nehmen Sie aufeinanderfolgende Verse auf",
  "تلاوتك على صفحة المصحف مع تظليل الآية": "Spielen Sie Ihre Rezitation mit Vershervorhebung",
  "مشاركة التلاوة داخل المصحف أو كملف صوتي": "Teilen Sie es im Mushaf oder als Audiodatei",
  "ألوان أحكام التجويد في جزء عمّ": "Lernen und testen Sie Tajweed mit einem farbcodierten Mushaf",
  "شرح حكم المدّ الطبيعي": "Natürliche Dehnung erklärt",
  "أمثلة من الصفحة الحالية": "Beispiele von der aktuellen Seite",
  "أمثلة من السورة": "Beispiele aus der Sure",
  "اختبار أحكام التجويد من الصفحة الحالية": "Tajweed-Quiz von der aktuellen Seite",
  "إعراب الآية": "Parsen von Versen",
  "إعراب الكلمات والروابط بينها": "Wortanalyse und Beziehungen",
  "كتب الإعراب المتاحة": "Verfügbare Grammatikreferenzen",
  "دليل المتشابهات حسب السورة": "Ähnliche Verse der Sure",
  "متشابهات آية بعينها": "Treffer für einen bestimmten Vers",
  "اختبار «اعرف الموضع ثم أكمل»": "Identifizieren Sie die Passage und vervollständigen Sie sie",
  "جولات لمراجعة المتشابهات": "Ähnliche Versrezensionsrunden",
  "اللقطات، استخدم السهمين للتنقل": "Screenshots. Verwenden Sie zum Navigieren die Pfeiltasten.",
  "اللقطة السابقة": "Vorheriger Screenshot",
  "اللقطة التالية": "Nächster Screenshot",
  "كبّر لقطة": "Screenshot vergrößern:",
  "عربي": "Arabische Bedeutung"
};
const welcomePracticeLabels = {"reveal": "Enthüllen", "hide": "Tippen Sie, um es wieder auszublenden", "difficult": "Beispielbewertungen. Unbewertete Verse behalten ihre ursprüngliche Versmarkierung.", "unrated": "Versteckte Verse haben {color} Nummernabzeichen.", "surahs": {"100": "Al-Adiyat", "101": "Al-Qari’ah", "102": "At-Takathur"}, "verse": "Vers", "word": "Enthüllen"};
const welcomePractice = { ...welcomePracticeLabels, verse: (n, s) => `${s} · ${welcomePracticeLabels.verse} ${n}`, word: (n, v) => `${v} · ${n}`, progress: (n, c) => `${n} / ${c}`, reveal: s => `${welcomePracticeLabels.reveal} · ${s}`, hide: s => `${s} · ${welcomePracticeLabels.hide}`, rating: () => welcomePracticeLabels.unrated };
const welcomeGalleryImages = new Set(["hifz600-word-meaning-review", "hifz600-word-note-editor", "irab-books-web", "irab-verse-web", "irab-words-web", "rating600-ayah", "rating600-stats", "rating600-surah", "reader", "reader-page600-photo", "record-guide-live", "record-guide-own-player", "record-guide-tab-send", "similar-ayah-results", "similar-guide-inside", "tafsir-with-more", "tajweed-juz30-web", "word-meaning"]);
