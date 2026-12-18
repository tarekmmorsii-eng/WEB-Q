const welcomeCopy = {
  "تعذّر تشغيل الصوت. جرّب إعادة الاستماع.": "Impossible de lire le son. Essayez à nouveau de jouer le mot.",
  "تقييم حفظ السورة": "Évaluez une sourate",
  "تقييم آية واحدة": "Évaluez un verset",
  "إحصاءات قوة الحفظ": "Statistiques de mémorisation",
  "تسجيل متتابع من آية إلى التالية": "Enregistrer des vers consécutifs",
  "تلاوتك على صفحة المصحف مع تظليل الآية": "Jouez votre récitation avec la surbrillance des versets",
  "مشاركة التلاوة داخل المصحف أو كملف صوتي": "Partager dans le Mushaf ou sous forme de fichier audio",
  "ألوان أحكام التجويد في جزء عمّ": "Apprenez et testez le tajweed avec un Mushaf à code couleur",
  "شرح حكم المدّ الطبيعي": "Allongement naturel expliqué",
  "أمثلة من الصفحة الحالية": "Exemples de la page actuelle",
  "أمثلة من السورة": "Exemples de la sourate",
  "اختبار أحكام التجويد من الصفحة الحالية": "Quiz Tajweed de la page actuelle",
  "إعراب الآية": "Analyse des versets",
  "إعراب الكلمات والروابط بينها": "Analyse de mots et relations",
  "كتب الإعراب المتاحة": "Références grammaticales disponibles",
  "دليل المتشابهات حسب السورة": "Versets similaires de la sourate",
  "متشابهات آية بعينها": "Correspondances pour un verset spécifique",
  "اختبار «اعرف الموضع ثم أكمل»": "Identifiez le passage et complétez-le",
  "جولات لمراجعة المتشابهات": "Cycles de révision de versets similaires",
  "اللقطات، استخدم السهمين للتنقل": "Captures d'écran. Utilisez les touches fléchées pour naviguer.",
  "اللقطة السابقة": "Capture d'écran précédente",
  "اللقطة التالية": "Capture d'écran suivante",
  "كبّر لقطة": "Agrandir la capture d'écran :",
  "عربي": "Signification arabe"
};
const welcomePracticeLabels = {"reveal": "Révéler", "hide": "Appuyez pour masquer à nouveau", "difficult": "Exemples de notes. Les versets non classés conservent leur marqueur de verset d'origine.", "unrated": "Les versets cachés ont des badges numériques {color}.", "surahs": {"100": "Al-Adiyat", "101": "Al-Qari'ah", "102": "At-Takathur"}, "verse": "Verset", "word": "Révéler"};
const welcomePractice = { ...welcomePracticeLabels, verse: (n, s) => `${s} · ${welcomePracticeLabels.verse} ${n}`, word: (n, v) => `${v} · ${n}`, progress: (n, c) => `${n} / ${c}`, reveal: s => `${welcomePracticeLabels.reveal} · ${s}`, hide: s => `${s} · ${welcomePracticeLabels.hide}`, rating: () => welcomePracticeLabels.unrated };
const welcomeGalleryImages = new Set(["hifz600-word-meaning-review", "hifz600-word-note-editor", "irab-books-web", "irab-verse-web", "irab-words-web", "rating600-ayah", "rating600-stats", "rating600-surah", "reader", "reader-page600-photo", "record-guide-live", "record-guide-own-player", "record-guide-tab-send", "similar-ayah-results", "similar-guide-inside", "similar-rounds", "similar-verses", "tafsir-with-more", "tajweed-juz30-web", "word-meaning"]);
