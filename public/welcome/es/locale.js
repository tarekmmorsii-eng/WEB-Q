const welcomeCopy = {
  "تعذّر تشغيل الصوت. جرّب إعادة الاستماع.": "El audio no se pudo reproducir. Intente reproducir la palabra nuevamente.",
  "تقييم حفظ السورة": "Califica una sura",
  "تقييم آية واحدة": "Califica un verso",
  "إحصاءات قوة الحفظ": "Estadísticas de memorización",
  "تسجيل متتابع من آية إلى التالية": "Grabar versos consecutivos",
  "تلاوتك على صفحة المصحف مع تظليل الآية": "Reproduzca su recitación resaltando versos",
  "مشاركة التلاوة داخل المصحف أو كملف صوتي": "Compartir en Mushaf o como archivo de audio",
  "ألوان أحكام التجويد في جزء عمّ": "Aprenda y pruebe tajweed con un Mushaf codificado por colores",
  "شرح حكم المدّ الطبيعي": "Alargamiento natural",
  "أمثلة من الصفحة الحالية": "Ejemplos de la página actual",
  "أمثلة من السورة": "Ejemplos de la sura",
  "اختبار أحكام التجويد من الصفحة الحالية": "Prueba de Tajweed de la página actual",
  "إعراب الآية": "análisis de versos",
  "إعراب الكلمات والروابط بينها": "Análisis de palabras y relaciones.",
  "كتب الإعراب المتاحة": "Referencias gramaticales disponibles",
  "دليل المتشابهات حسب السورة": "Versos similares de sura",
  "متشابهات آية بعينها": "Coincidencias para un verso específico",
  "اختبار «اعرف الموضع ثم أكمل»": "Identifica el pasaje y complétalo.",
  "جولات لمراجعة المتشابهات": "Rondas de revisión de versos similares",
  "اللقطات، استخدم السهمين للتنقل": "Capturas de pantalla. Utilice las teclas de flecha para navegar.",
  "اللقطة السابقة": "Captura de pantalla anterior",
  "اللقطة التالية": "Siguiente captura de pantalla",
  "كبّر لقطة": "Ampliar captura de pantalla:",
  "عربي": "significado árabe"
};
const welcomePracticeLabels = {"reveal": "revelar", "hide": "Toca para ocultar de nuevo", "difficult": "Calificaciones de muestra. Los versos sin clasificar mantienen su marcador de verso original.", "unrated": "Los versos ocultos tienen insignias numéricas de {color}.", "surahs": {"100": "Al-Adiyat", "101": "Al-Qari'ah", "102": "At-Takathur"}, "verse": "Versículo", "word": "revelar"};
const welcomePractice = { ...welcomePracticeLabels, verse: (n, s) => `${s} · ${welcomePracticeLabels.verse} ${n}`, word: (n, v) => `${v} · ${n}`, progress: (n, c) => `${n} / ${c}`, reveal: s => `${welcomePracticeLabels.reveal} · ${s}`, hide: s => `${s} · ${welcomePracticeLabels.hide}`, rating: () => welcomePracticeLabels.unrated };
const welcomeGalleryImages = new Set(["hifz600-word-meaning-review", "hifz600-word-note-editor", "irab-books-web", "irab-verse-web", "irab-words-web", "rating600-ayah", "rating600-stats", "rating600-surah", "reader", "reader-page600-photo", "record-guide-live", "record-guide-own-player", "record-guide-tab-send", "similar-ayah-results", "similar-guide-inside", "similar-rounds", "similar-verses", "tafsir-with-more", "tajweed-juz30-web", "word-meaning"]);
