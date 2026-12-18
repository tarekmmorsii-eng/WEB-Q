const welcomeCopy = {
  "تعذّر تشغيل الصوت. جرّب إعادة الاستماع.": "Audio ijro qilinmadi. Soʻzni qayta oʻynatib koʻring.",
  "تقييم حفظ السورة": "Bir surani baholang",
  "تقييم آية واحدة": "Bir oyatni baholang",
  "إحصاءات قوة الحفظ": "Yodlash statistikasi",
  "تسجيل متتابع من آية إلى التالية": "Ketma-ket oyatlarni yozib oling",
  "تلاوتك على صفحة المصحف مع تظليل الآية": "Qiroatingizni oyatni ajratib ko'rsatish bilan o'ynang",
  "مشاركة التلاوة داخل المصحف أو كملف صوتي": "Mushafda yoki audio fayl sifatida ulashing",
  "ألوان أحكام التجويد في جزء عمّ": "Rangli Mushaf bilan tajvidni o'rganing va sinab ko'ring",
  "شرح حكم المدّ الطبيعي": "Tabiiy cho'zilish tushuntirildi",
  "أمثلة من الصفحة الحالية": "Joriy sahifadan misollar",
  "أمثلة من السورة": "Suradan misollar",
  "اختبار أحكام التجويد من الصفحة الحالية": "Joriy sahifadan tajvid viktorina",
  "إعراب الآية": "Matnni tahlil qilish",
  "إعراب الكلمات والروابط بينها": "So'zlarni tahlil qilish va munosabatlar",
  "كتب الإعراب المتاحة": "Mavjud grammatik havolalar",
  "دليل المتشابهات حسب السورة": "Suraning o'xshash oyatlari",
  "متشابهات آية بعينها": "Muayyan oyat uchun mos keladi",
  "اختبار «اعرف الموضع ثم أكمل»": "Parchani aniqlang va uni to'ldiring",
  "جولات لمراجعة المتشابهات": "Shu kabi oyatlarni ko'rib chiqish davrlari",
  "اللقطات، استخدم السهمين للتنقل": "Skrinshotlar. Navigatsiya qilish uchun o'q tugmalaridan foydalaning.",
  "اللقطة السابقة": "Oldingi skrinshot",
  "اللقطة التالية": "Keyingi skrinshot",
  "كبّر لقطة": "Skrinshotni kattalashtirish:",
  "عربي": "Arabcha ma'nosi"
};
const welcomePracticeLabels = {"reveal": "Ochish", "hide": "Yana yashirish uchun bosing", "difficult": "Baholash namunalari. Baholanmagan oyatlar asl oyat belgisini saqlaydi.", "unrated": "Yashirin oyatlarda {color} raqamli nishonlar mavjud.", "surahs": {"100": "Al-Adiyat", "101": "Al-Qori'a", "102": "At-Takathur"}, "verse": "Oyat", "word": "Ochish"};
const welcomePractice = { ...welcomePracticeLabels, verse: (n, s) => `${s} · ${welcomePracticeLabels.verse} ${n}`, word: (n, v) => `${v} · ${n}`, progress: (n, c) => `${n} / ${c}`, reveal: s => `${welcomePracticeLabels.reveal} · ${s}`, hide: s => `${s} · ${welcomePracticeLabels.hide}`, rating: () => welcomePracticeLabels.unrated };
const welcomeGalleryImages = new Set(["hifz600-word-meaning-review", "hifz600-word-note-editor", "irab-books-web", "irab-verse-web", "irab-words-web", "rating600-ayah", "rating600-stats", "rating600-surah", "reader", "reader-page600-photo", "record-guide-live", "record-guide-own-player", "record-guide-tab-send", "similar-ayah-results", "similar-guide-inside", "similar-rounds", "similar-verses", "tafsir-with-more", "tajweed-juz30-web", "word-meaning"]);
