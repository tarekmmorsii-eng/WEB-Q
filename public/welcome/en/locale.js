const welcomeCopy = {
  "تعذّر تشغيل الصوت. جرّب إعادة الاستماع.": "Audio couldn’t play. Try playing the word again.",
  "تقييم حفظ السورة": "Rate a surah",
  "تقييم آية واحدة": "Rate a verse",
  "إحصاءات قوة الحفظ": "Memorization statistics",
  "تسجيل متتابع من آية إلى التالية": "Record consecutive verses",
  "تلاوتك على صفحة المصحف مع تظليل الآية": "Play your recitation with verse highlighting",
  "مشاركة التلاوة داخل المصحف أو كملف صوتي": "Share in the Mushaf or as an audio file",
  "ألوان أحكام التجويد في جزء عمّ": "Tajweed rule colors on the Mushaf page",
  "شرح حكم المدّ الطبيعي": "Natural elongation explained",
  "أمثلة من الصفحة الحالية": "Examples from the current page",
  "أمثلة من السورة": "Examples from the surah",
  "اختبار أحكام التجويد من الصفحة الحالية": "Tajweed quiz from the current page",
  "إعراب الآية": "Verse parsing",
  "إعراب الكلمات والروابط بينها": "Word parsing and relationships",
  "كتب الإعراب المتاحة": "Available grammar references",
  "دليل المتشابهات حسب السورة": "Similar verses by surah",
  "متشابهات آية بعينها": "Matches for a specific verse",
  "اختبار «اعرف الموضع ثم أكمل»": "Identify the passage and complete it",
  "جولات لمراجعة المتشابهات": "Similar verse review rounds",
  "اللقطات، استخدم السهمين للتنقل": "Screenshots. Use the arrow keys to navigate.",
  "اللقطة السابقة": "Previous screenshot",
  "اللقطة التالية": "Next screenshot",
  "كبّر لقطة": "Enlarge screenshot:",
  "عربي": "Arabic meaning"
};
const welcomePractice = {
"verse": ((n,s)=>`verse ${n} of ${s}`),
"word": ((n,v)=>`word ${n} in ${v}`),
"progress": ((n,c)=>`Revealed ${n} of ${c}`),
"reveal": (x=>'Reveal '+x),
"hide": (x=>x+' — tap to hide again'),
"difficult": "Sample difficult words: yellow for recall and orange for pronunciation.",
"unrated": "Sample ratings. Unrated verses keep their original verse marker.",
"rating": (x=>'The hidden verses have '+({weak:'red',medium:'yellow',good:'green'}[x])+' number badges.'),
"surahs": {"100":"Al-Adiyat","101":"Al-Qari’ah","102":"At-Takathur"}
};
const welcomeGalleryImages = new Set(["hifz600-word-meaning-review", "hifz600-word-note-editor", "irab-books-web", "irab-verse-web", "irab-words-web", "rating600-ayah", "rating600-stats", "rating600-surah", "reader", "reader-page600-photo", "record-guide-live", "record-guide-own-player", "record-guide-tab-send", "similar-ayah-results", "similar-guide-inside", "similar-rounds", "similar-verses", "tafsir-with-more", "tajweed-juz30-web", "tajweed-lesson-web", "tajweed-page-quiz-web", "tajweed-page-witnesses-web", "tajweed-surah-witnesses-web", "word-meaning"]);
