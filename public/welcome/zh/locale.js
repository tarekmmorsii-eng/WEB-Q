const welcomeCopy = {
  "تعذّر تشغيل الصوت. جرّب إعادة الاستماع.": "音频无法播放。 Try playing the word again.",
  "تقييم حفظ السورة": "评价古兰经",
  "تقييم آية واحدة": "评价一首诗",
  "إحصاءات قوة الحفظ": "记忆统计",
  "تسجيل متتابع من آية إلى التالية": "记录连续的诗句",
  "تلاوتك على صفحة المصحف مع تظليل الآية": "Play your recitation with verse highlighting",
  "مشاركة التلاوة داخل المصحف أو كملف صوتي": "Share in the Mushaf or as an audio file",
  "ألوان أحكام التجويد في جزء عمّ": "使用颜色编码的 Mushaf 学习和测试泰吉威德",
  "شرح حكم المدّ الطبيعي": "自然伸长率解释",
  "أمثلة من الصفحة الحالية": "Examples from the current page",
  "أمثلة من السورة": "古兰经中的例子",
  "اختبار أحكام التجويد من الصفحة الحالية": "当前页面的 Tajweed 测验",
  "إعراب الآية": "诗句解析",
  "إعراب الكلمات والروابط بينها": "单词解析和关系",
  "كتب الإعراب المتاحة": "可用的语法参考",
  "دليل المتشابهات حسب السورة": "古兰经中类似的经文",
  "متشابهات آية بعينها": "匹配特定经文",
  "اختبار «اعرف الموضع ثم أكمل»": "识别段落并完成它",
  "جولات لمراجعة المتشابهات": "类似的经文审查轮次",
  "اللقطات، استخدم السهمين للتنقل": "截图。使用箭头键进行导航。",
  "اللقطة السابقة": "上一张截图",
  "اللقطة التالية": "下一张截图",
  "كبّر لقطة": "放大截图：",
  "عربي": "阿拉伯语的意思"
};
const welcomePracticeLabels = {"reveal": "揭示", "hide": "点击即可再次隐藏", "difficult": "评级样本。未评级的诗句保留其原始诗句标记。", "unrated": "隐藏的诗句有 {color} 数字徽章。", "surahs": {"100": "阿迪亚特", "101": "阿尔卡里阿", "102": "阿塔卡图尔"}, "verse": "诗", "word": "揭示"};
const welcomePractice = { ...welcomePracticeLabels, verse: (n, s) => `${s} · ${welcomePracticeLabels.verse} ${n}`, word: (n, v) => `${v} · ${n}`, progress: (n, c) => `${n} / ${c}`, reveal: s => `${welcomePracticeLabels.reveal} · ${s}`, hide: s => `${s} · ${welcomePracticeLabels.hide}`, rating: () => welcomePracticeLabels.unrated };
const welcomeGalleryImages = new Set(["hifz600-word-meaning-review", "hifz600-word-note-editor", "irab-books-web", "irab-verse-web", "irab-words-web", "rating600-ayah", "rating600-stats", "rating600-surah", "reader", "reader-page600-photo", "record-guide-live", "record-guide-own-player", "record-guide-tab-send", "similar-ayah-results", "similar-guide-inside", "similar-rounds", "similar-verses", "tafsir-with-more", "tajweed-juz30-web", "word-meaning"]);
