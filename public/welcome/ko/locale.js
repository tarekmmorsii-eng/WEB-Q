const welcomeCopy = {
  "تعذّر تشغيل الصوت. جرّب إعادة الاستماع.": "오디오를 재생할 수 없습니다. 단어를 다시 재생해 보세요.",
  "تقييم حفظ السورة": "수라 평가하기",
  "تقييم آية واحدة": "구절 평가하기",
  "إحصاءات قوة الحفظ": "암기 통계",
  "تسجيل متتابع من آية إلى التالية": "연속된 구절을 녹음하세요",
  "تلاوتك على صفحة المصحف مع تظليل الآية": "구절 강조 기능으로 암송을 연주하세요",
  "مشاركة التلاوة داخل المصحف أو كملف صوتي": "Mushaf 또는 오디오 파일로 공유",
  "ألوان أحكام التجويد في جزء عمّ": "색상으로 구분된 Mushaf와 함께 타지위드를 배우고 테스트해 보세요.",
  "شرح حكم المدّ الطبيعي": "자연 신장 설명",
  "أمثلة من الصفحة الحالية": "현재 페이지의 예",
  "أمثلة من السورة": "수라의 예",
  "اختبار أحكام التجويد من الصفحة الحالية": "현재 페이지의 Tajweed 퀴즈",
  "إعراب الآية": "구절 분석",
  "إعراب الكلمات والروابط بينها": "단어 구문 분석 및 관계",
  "كتب الإعراب المتاحة": "사용 가능한 문법 참조",
  "دليل المتشابهات حسب السورة": "수라의 비슷한 구절",
  "متشابهات آية بعينها": "특정 구절과 일치",
  "اختبار «اعرف الموضع ثم أكمل»": "구절을 확인하고 완성하세요.",
  "جولات لمراجعة المتشابهات": "유사한 구절 검토 라운드",
  "اللقطات، استخدم السهمين للتنقل": "스크린샷. 탐색하려면 화살표 키를 사용하세요.",
  "اللقطة السابقة": "이전 스크린샷",
  "اللقطة التالية": "다음 스크린샷",
  "كبّر لقطة": "스크린샷 확대:",
  "عربي": "아랍어 의미"
};
const welcomePracticeLabels = {"reveal": "공개", "hide": "다시 숨기려면 탭하세요.", "difficult": "샘플 평가. 등급이 지정되지 않은 구절은 원래 구절 표시를 유지합니다.", "unrated": "숨겨진 구절에는 {color} 번호 배지가 있습니다.", "surahs": {"100": "알아디야트", "101": "알카리아", "102": "앗-타카투르"}, "verse": "절", "word": "공개"};
const welcomePractice = { ...welcomePracticeLabels, verse: (n, s) => `${s} · ${welcomePracticeLabels.verse} ${n}`, word: (n, v) => `${v} · ${n}`, progress: (n, c) => `${n} / ${c}`, reveal: s => `${welcomePracticeLabels.reveal} · ${s}`, hide: s => `${s} · ${welcomePracticeLabels.hide}`, rating: () => welcomePracticeLabels.unrated };
const welcomeGalleryImages = new Set(["hifz600-word-meaning-review", "hifz600-word-note-editor", "irab-books-web", "irab-verse-web", "irab-words-web", "rating600-ayah", "rating600-stats", "rating600-surah", "reader", "reader-page600-photo", "record-guide-live", "record-guide-own-player", "record-guide-tab-send", "similar-ayah-results", "similar-guide-inside", "similar-rounds", "similar-verses", "tafsir-with-more", "tajweed-juz30-web", "word-meaning"]);
