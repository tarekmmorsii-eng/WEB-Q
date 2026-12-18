const welcomeCopy = {
  "تعذّر تشغيل الصوت. جرّب إعادة الاستماع.": "オーディオを再生できませんでした。もう一度単語を再生してみてください。",
  "تقييم حفظ السورة": "スーラを評価する",
  "تقييم آية واحدة": "詩を評価する",
  "إحصاءات قوة الحفظ": "暗記統計",
  "تسجيل متتابع من آية إلى التالية": "連続した詩を録音する",
  "تلاوتك على صفحة المصحف مع تظليل الآية": "詩を強調表示して朗読を再生する",
  "مشاركة التلاوة داخل المصحف أو كملف صوتي": "Mushaf 内または音声ファイルとして共有",
  "ألوان أحكام التجويد في جزء عمّ": "色分けされたムシャフでタージウィードを学び、テストしましょう",
  "شرح حكم المدّ الطبيعي": "自然伸びの説明",
  "أمثلة من الصفحة الحالية": "現在のページの例",
  "أمثلة من السورة": "スーラの例",
  "اختبار أحكام التجويد من الصفحة الحالية": "現在のページからの Tajweed クイズ",
  "إعراب الآية": "詩の解析",
  "إعراب الكلمات والروابط بينها": "単語の解析と関係",
  "كتب الإعراب المتاحة": "利用可能な文法リファレンス",
  "دليل المتشابهات حسب السورة": "スーラの同様の詩",
  "متشابهات آية بعينها": "特定の詩に一致",
  "اختبار «اعرف الموضع ثم أكمل»": "パッセージを特定して完了する",
  "جولات لمراجعة المتشابهات": "類似の詩のレビューラウンド",
  "اللقطات، استخدم السهمين للتنقل": "スクリーンショット。矢印キーを使用して移動します。",
  "اللقطة السابقة": "前のスクリーンショット",
  "اللقطة التالية": "次のスクリーンショット",
  "كبّر لقطة": "スクリーンショットを拡大します:",
  "عربي": "アラビア語の意味"
};
const welcomePracticeLabels = {"reveal": "明らかにする", "hide": "タップして再度非表示にします", "difficult": "サンプル評価。評価されていない詩は、元の詩マーカーを保持します。", "unrated": "隠された詩には {color} 番号のバッジが付いています。", "surahs": {"100": "アル・アディヤット", "101": "アル・カリーア", "102": "アットタカトゥール"}, "verse": "詩", "word": "明らかにする"};
const welcomePractice = { ...welcomePracticeLabels, verse: (n, s) => `${s} · ${welcomePracticeLabels.verse} ${n}`, word: (n, v) => `${v} · ${n}`, progress: (n, c) => `${n} / ${c}`, reveal: s => `${welcomePracticeLabels.reveal} · ${s}`, hide: s => `${s} · ${welcomePracticeLabels.hide}`, rating: () => welcomePracticeLabels.unrated };
const welcomeGalleryImages = new Set(["hifz600-word-meaning-review", "hifz600-word-note-editor", "irab-books-web", "irab-verse-web", "irab-words-web", "rating600-ayah", "rating600-stats", "rating600-surah", "reader", "reader-page600-photo", "record-guide-live", "record-guide-own-player", "record-guide-tab-send", "similar-ayah-results", "similar-guide-inside", "similar-rounds", "similar-verses", "tafsir-with-more", "tajweed-juz30-web", "word-meaning"]);
