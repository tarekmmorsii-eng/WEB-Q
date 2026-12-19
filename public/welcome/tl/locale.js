const welcomeCopy = {
  "تعذّر تشغيل الصوت. جرّب إعادة الاستماع.": "Hindi ma-play ang audio. Subukang laruin muli ang salita.",
  "تقييم حفظ السورة": "Mag-rate ng surah",
  "تقييم آية واحدة": "I-rate ang isang taludtod",
  "إحصاءات قوة الحفظ": "Mga istatistika ng pagsasaulo",
  "تسجيل متتابع من آية إلى التالية": "Magtala ng magkakasunod na taludtod",
  "تلاوتك على صفحة المصحف مع تظليل الآية": "I-play ang iyong recitation na may verse highlighting",
  "مشاركة التلاوة داخل المصحف أو كملف صوتي": "Ibahagi sa Mushaf o bilang isang audio file",
  "ألوان أحكام التجويد في جزء عمّ": "Matuto at subukan ang tajweed gamit ang color-coded Mushaf",
  "شرح حكم المدّ الطبيعي": "Ipinaliwanag ang natural na pagpahaba",
  "أمثلة من الصفحة الحالية": "Mga halimbawa mula sa kasalukuyang pahina",
  "أمثلة من السورة": "Mga halimbawa mula sa surah",
  "اختبار أحكام التجويد من الصفحة الحالية": "Tajweed pagsusulit mula sa kasalukuyang pahina",
  "إعراب الآية": "Pag-parse ng taludtod",
  "إعراب الكلمات والروابط بينها": "Pag-parse ng salita at mga relasyon",
  "كتب الإعراب المتاحة": "Magagamit na mga sanggunian sa gramatika",
  "دليل المتشابهات حسب السورة": "Katulad na mga talata sa pamamagitan ng surah",
  "متشابهات آية بعينها": "Mga tugma para sa isang partikular na taludtod",
  "اختبار «اعرف الموضع ثم أكمل»": "Tukuyin ang sipi at kumpletuhin ito",
  "جولات لمراجعة المتشابهات": "Mga katulad na round review ng taludtod",
  "اللقطات، استخدم السهمين للتنقل": "Mga screenshot. Gamitin ang mga arrow key upang mag-navigate.",
  "اللقطة السابقة": "Nakaraang screenshot",
  "اللقطة التالية": "Susunod na screenshot",
  "كبّر لقطة": "Palakihin ang screenshot:",
  "عربي": "kahulugan ng Arabic"
};
const welcomePracticeLabels = {"reveal": "Ibunyag", "hide": "I-tap para itago muli", "difficult": "Mga sample na rating. Ang mga walang rating na taludtod ay nagpapanatili ng kanilang orihinal na pananda ng talata.", "unrated": "Ang mga nakatagong taludtod ay may {color} number badge.", "surahs": {"100": "Al-Adiyat", "101": "Al-Qari’ah", "102": "At-Takathur"}, "verse": "taludtod", "word": "Ibunyag"};
const welcomePractice = { ...welcomePracticeLabels, verse: (n, s) => `${s} · ${welcomePracticeLabels.verse} ${n}`, word: (n, v) => `${v} · ${n}`, progress: (n, c) => `${n} / ${c}`, reveal: s => `${welcomePracticeLabels.reveal} · ${s}`, hide: s => `${s} · ${welcomePracticeLabels.hide}`, rating: () => welcomePracticeLabels.unrated };
const welcomeGalleryImages = new Set(["hifz600-word-meaning-review", "hifz600-word-note-editor", "irab-books-web", "irab-verse-web", "irab-words-web", "rating600-ayah", "rating600-stats", "rating600-surah", "reader", "reader-page600-photo", "record-guide-live", "record-guide-own-player", "record-guide-tab-send", "similar-ayah-results", "similar-guide-inside", "tafsir-with-more", "tajweed-juz30-web", "word-meaning"]);
