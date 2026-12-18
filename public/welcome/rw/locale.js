const welcomeCopy = {
  "تعذّر تشغيل الصوت. جرّب إعادة الاستماع.": "Amajwi ntashobora gukina. Gerageza kongera gukina ijambo.",
  "تقييم حفظ السورة": "Gereranya na sura",
  "تقييم آية واحدة": "Gereranya umurongo",
  "إحصاءات قوة الحفظ": "Imibare yo gufata mu mutwe",
  "تسجيل متتابع من آية إلى التالية": "Andika imirongo ikurikiranye",
  "تلاوتك على صفحة المصحف مع تظليل الآية": "Kina ibyo wasomye hamwe n'umurongo ugaragaza",
  "مشاركة التلاوة داخل المصحف أو كملف صوتي": "Sangira muri Mushaf cyangwa nka dosiye y'amajwi",
  "ألوان أحكام التجويد في جزء عمّ": "Wige kandi ugerageze tajweed hamwe na Mushaf y'amabara",
  "شرح حكم المدّ الطبيعي": "Kurambura bisanzwe byasobanuwe",
  "أمثلة من الصفحة الحالية": "Ingero ziva kurupapuro rwubu",
  "أمثلة من السورة": "Ingero zo muri sura",
  "اختبار أحكام التجويد من الصفحة الحالية": "Ikibazo cya Tajweed kuva kurupapuro rwubu",
  "إعراب الآية": "Gusobanura umurongo",
  "إعراب الكلمات والروابط بينها": "Kugereranya ijambo nubusabane",
  "كتب الإعراب المتاحة": "Ikibonezamvugo kiboneka",
  "دليل المتشابهات حسب السورة": "Imirongo isa na sura",
  "متشابهات آية بعينها": "Guhuza umurongo runaka",
  "اختبار «اعرف الموضع ثم أكمل»": "Menya igice kandi urangize",
  "جولات لمراجعة المتشابهات": "Imirongo isa nisubiramo",
  "اللقطات، استخدم السهمين للتنقل": "Amashusho. Koresha urufunguzo rw'imyambi kugirango uyobore.",
  "اللقطة السابقة": "Amashusho yabanjirije",
  "اللقطة التالية": "Amashusho akurikira",
  "كبّر لقطة": "Kwagura amashusho:",
  "عربي": "Icyarabu"
};
const welcomePracticeLabels = {"reveal": "Hishura", "hide": "Kanda kugirango wihishe", "difficult": "Icyitegererezo. Imirongo idahujwe ikomeza umurongo wumwimerere.", "unrated": "Imirongo ihishe ifite {ibara} nimero yumubare.", "surahs": {"100": "Al-Adiyat", "101": "Al-Qari'ah", "102": "At-Takathur"}, "verse": "Umurongo", "word": "Hishura"};
const welcomePractice = { ...welcomePracticeLabels, verse: (n, s) => `${s} · ${welcomePracticeLabels.verse} ${n}`, word: (n, v) => `${v} · ${n}`, progress: (n, c) => `${n} / ${c}`, reveal: s => `${welcomePracticeLabels.reveal} · ${s}`, hide: s => `${s} · ${welcomePracticeLabels.hide}`, rating: () => welcomePracticeLabels.unrated };
const welcomeGalleryImages = new Set(["hifz600-word-meaning-review", "hifz600-word-note-editor", "irab-books-web", "irab-verse-web", "irab-words-web", "rating600-ayah", "rating600-surah", "reader", "reader-page600-photo", "record-guide-live", "record-guide-own-player", "record-guide-tab-send", "similar-ayah-results", "similar-guide-inside", "similar-rounds", "similar-verses", "tafsir-with-more", "tajweed-juz30-web", "word-meaning"]);
