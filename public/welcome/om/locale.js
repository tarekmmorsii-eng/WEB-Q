const welcomeCopy = {
  "تعذّر تشغيل الصوت. جرّب إعادة الاستماع.": "Sagaleen taphachuu hin dandeenye. Jecha sana irra deebi'ii taphachuu yaali.",
  "تقييم حفظ السورة": "Suuraa tokko madaaluu",
  "تقييم آية واحدة": "Keeyyata tokkoof madaala",
  "إحصاءات قوة الحفظ": "Istaatistiksii sammuutti qabachuu",
  "تسجيل متتابع من آية إلى التالية": "Keeyyata walitti aanan galmeessi",
  "تلاوتك على صفحة المصحف مع تظليل الآية": "Dubbii kee caqasoota calaqqisiisuudhaan taphadhu",
  "مشاركة التلاوة داخل المصحف أو كملف صوتي": "Mushaaf ykn akka faayila sagaleetti qooda",
  "ألوان أحكام التجويد في جزء عمّ": "Tajwiida Mushaafa halluu qabuun baradhuu qoradhu",
  "شرح حكم المدّ الطبيعي": "Dheerinni uumamaa ibseera",
  "أمثلة من الصفحة الحالية": "Fakkeenyota fuula ammaa irraa",
  "أمثلة من السورة": "Fakkeenyota suuraa irraa",
  "اختبار أحكام التجويد من الصفحة الحالية": "Tajweed quiz fuula ammaa irraa",
  "إعراب الآية": "Keeyyata qoqqooduun",
  "إعراب الكلمات والروابط بينها": "Jechoota parsing fi hariiroo",
  "كتب الإعراب المتاحة": "Wabiiwwan caaslugaa jiran",
  "دليل المتشابهات حسب السورة": "Aayatawwan walfakkaatan suuraan",
  "متشابهات آية بعينها": "Keeyyata murtaa’eef walsimsiisa",
  "اختبار «اعرف الموضع ثم أكمل»": "Kutaa sana adda baastee xumuri",
  "جولات لمراجعة المتشابهات": "Marsaa gamaaggama keeyyata walfakkaataa",
  "اللقطات، استخدم السهمين للتنقل": "Suuraalee iskiriinii. Naanna'uuf furtuuwwan xiyyaa fayyadami.",
  "اللقطة السابقة": "Suuraa iskiriinii kanaan duraa",
  "اللقطة التالية": "Fakkii iskiriinii itti aanu",
  "كبّر لقطة": "Suuraa iskiriinii guddisuu:",
  "عربي": "Hiika Afaan Arabaa"
};
const welcomePracticeLabels = {"reveal": "Mul'isaa", "hide": "Ammas dhoksuuf tuqi", "difficult": "Sadarkaa fakkeenyaa. Keeyyattoonni hin madaalamne mallattoo keeyyata isaanii isa jalqabaa ni eegu.", "unrated": "Keeyyattoonni dhokataan baajii lakkoofsa {halluu} qabu.", "surahs": {"100": "Al-Adiyat jedhamuun beekama", "101": "Al-Qarii’aa jechuun ni danda’ama", "102": "At-Takathur jedhamutti"}, "verse": "Keeyyata", "word": "Mul'isaa"};
const welcomePractice = { ...welcomePracticeLabels, verse: (n, s) => `${s} · ${welcomePracticeLabels.verse} ${n}`, word: (n, v) => `${v} · ${n}`, progress: (n, c) => `${n} / ${c}`, reveal: s => `${welcomePracticeLabels.reveal} · ${s}`, hide: s => `${s} · ${welcomePracticeLabels.hide}`, rating: () => welcomePracticeLabels.unrated };
const welcomeGalleryImages = new Set(["hifz600-word-meaning-review", "hifz600-word-note-editor", "irab-books-web", "irab-verse-web", "irab-words-web", "rating600-ayah", "rating600-stats", "rating600-surah", "reader", "reader-page600-photo", "record-guide-live", "record-guide-own-player", "record-guide-tab-send", "similar-ayah-results", "similar-guide-inside", "similar-rounds", "similar-verses", "tafsir-with-more", "tajweed-juz30-web", "word-meaning"]);
