const welcomeCopy = {
  "تعذّر تشغيل الصوت. جرّب إعادة الاستماع.": "Âm thanh không thể phát. Hãy thử chơi lại từ đó.",
  "تقييم حفظ السورة": "Đánh giá một Surah",
  "تقييم آية واحدة": "Đánh giá một câu thơ",
  "إحصاءات قوة الحفظ": "Thống kê ghi nhớ",
  "تسجيل متتابع من آية إلى التالية": "Ghi lại những câu thơ liên tiếp",
  "تلاوتك على صفحة المصحف مع تظليل الآية": "Chơi bài đọc của bạn với tính năng đánh dấu câu thơ",
  "مشاركة التلاوة داخل المصحف أو كملف صوتي": "Chia sẻ trong Mushaf hoặc dưới dạng tệp âm thanh",
  "ألوان أحكام التجويد في جزء عمّ": "Tìm hiểu và kiểm tra tajweed với Mushaf có mã màu",
  "شرح حكم المدّ الطبيعي": "Giải thích sự kéo dài tự nhiên",
  "أمثلة من الصفحة الحالية": "Ví dụ từ trang hiện tại",
  "أمثلة من السورة": "Ví dụ từ Surah",
  "اختبار أحكام التجويد من الصفحة الحالية": "Câu đố Tajweed từ trang hiện tại",
  "إعراب الآية": "Phân tích câu thơ",
  "إعراب الكلمات والروابط بينها": "Phân tích từ và các mối quan hệ",
  "كتب الإعراب المتاحة": "Tài liệu tham khảo ngữ pháp có sẵn",
  "دليل المتشابهات حسب السورة": "Những câu tương tự của Surah",
  "متشابهات آية بعينها": "Phù hợp với một câu cụ thể",
  "اختبار «اعرف الموضع ثم أكمل»": "Xác định đoạn văn và hoàn thành nó",
  "جولات لمراجعة المتشابهات": "Vòng xét duyệt câu tương tự",
  "اللقطات، استخدم السهمين للتنقل": "Ảnh chụp màn hình. Sử dụng các phím mũi tên để điều hướng.",
  "اللقطة السابقة": "Ảnh chụp màn hình trước đó",
  "اللقطة التالية": "Ảnh chụp màn hình tiếp theo",
  "كبّر لقطة": "Phóng to ảnh chụp màn hình:",
  "عربي": "Ý nghĩa tiếng Ả Rập"
};
const welcomePracticeLabels = {"reveal": "Tiết lộ", "hide": "Nhấn để ẩn lại", "difficult": "Xếp hạng mẫu. Những câu thơ chưa được xếp hạng giữ nguyên điểm đánh dấu câu gốc của chúng.", "unrated": "Những câu thơ ẩn có huy hiệu số {color}.", "surahs": {"100": "Al-Adiyat", "101": "Al-Qari'ah", "102": "Tại-Takathur"}, "verse": "Thơ", "word": "Tiết lộ"};
const welcomePractice = { ...welcomePracticeLabels, verse: (n, s) => `${s} · ${welcomePracticeLabels.verse} ${n}`, word: (n, v) => `${v} · ${n}`, progress: (n, c) => `${n} / ${c}`, reveal: s => `${welcomePracticeLabels.reveal} · ${s}`, hide: s => `${s} · ${welcomePracticeLabels.hide}`, rating: () => welcomePracticeLabels.unrated };
const welcomeGalleryImages = new Set(["hifz600-word-meaning-review", "hifz600-word-note-editor", "irab-books-web", "irab-verse-web", "irab-words-web", "rating600-ayah", "rating600-stats", "rating600-surah", "reader", "reader-page600-photo", "record-guide-live", "record-guide-own-player", "record-guide-tab-send", "similar-ayah-results", "similar-guide-inside", "similar-rounds", "similar-verses", "tafsir-with-more", "tajweed-juz30-web", "word-meaning"]);
