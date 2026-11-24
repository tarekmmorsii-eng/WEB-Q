type GuideTopic = {
    title: string;
    paragraphs: readonly string[];
};

type MobileGuideText = {
    title: string;
    introduction: string;
    olderScreenshots: string;
    olderScreenshotsDescription: string;
    topics: Record<'navigation' | 'hifz' | 'verse-and-word' | 'recitation', GuideTopic>;
};

export const mobileGuideText: Record<'ar' | 'en', MobileGuideText> = {
    ar: {
        title: 'استخدام المصحف على الهاتف',
        introduction: 'المس صفحة المصحف لإظهار الشريط السفلي أو إخفائه.',
        olderScreenshots: 'صور من إصدار سابق',
        olderScreenshotsDescription: 'توضح هذه الصور الأدوات كما ظهرت في إصدار سابق. قد تختلف أماكن الأزرار عن الواجهة الحالية.',
        topics: {
            navigation: {
                title: 'الفهرس والمرجعيات والقراءة المكبّرة',
                paragraphs: [
                    'افتح «الفهرس» من الشريط السفلي للانتقال إلى سورة أو جزء أو للعودة إلى صفحة أو آية محفوظة في «مرجعيات». لحفظ الصفحة الحالية اضغط «المزيد» ثم «مرجعية».',
                    'افتح «المزيد» ثم «قراءة مكبّرة». استخدم زرّي التكبير والتصغير لضبط حجم الخط، أو اختر «عرض المصحف» للعودة إلى الصفحة الأصلية.',
                ],
            },
            hifz: {
                title: 'اختبار الحفظ',
                paragraphs: [
                    'افتح «اختبار الحفظ» واختر طريقة الإخفاء. يمكنك إخفاء الآيات كلها أو الإخفاء إلى علامات الوقف، واختيار آيات عشوائية أو آيات حسب تقييم الحفظ أو آيات لم تُقيّم بعد. وفي «إخفاء الكلمات» يمكنك اختيار كلمات عشوائية أو كل الكلمات أو الكلمات الصعبة.',
                    'افتح «إخفاء أول كلمة» أو «إخفاء آخر كلمة» لاختيار إخفائها أو إظهارها وحدها. بعد تفعيل الاختبار، اختر «تغيير الاختبار» لتجربة وضع آخر، أو «ظهور الكل» لإعادة النص كاملًا.',
                ],
            },
            'verse-and-word': {
                title: 'أدوات السورة والآية والكلمة',
                paragraphs: [
                    'المس اسم السورة لتقييم حفظ السورة أو مجموعة من آياتها. والمس رقم الآية لتقييم حفظها. يرمز الأحمر إلى حفظ ضعيف، والأصفر إلى حفظ متوسط، والأخضر إلى حفظ جيد.',
                    'من خيارات رقم الآية يمكنك فتح المتشابهات، وإضافة مرجعية أو ملاحظة، وقراءة تفسير الآية أو ترجمتها عند توفرهما.',
                    'اضغط مطولًا على كلمة ظاهرة لسماع نطقها أو قراءة معناها بحسب الإعدادات وتوفر المحتوى.',
                ],
            },
            recitation: {
                title: 'التلاوة وإعداداتها وتنزيلها',
                paragraphs: [
                    'افتح «تلاوة الآيات»، واختر القارئ ثم اضغط مثلث التشغيل. يظهر اسم القارئ أثناء التلاوة. المس الصفحة لإخفاء المشغّل أو إظهاره، واضغط زر الإغلاق لإيقاف التلاوة والعودة إلى أدوات القراءة.',
                    'افتح ترس «إعدادات التلاوة» لتحديد آية البداية والنهاية وضبط السرعة وتكرار الآية أو المقطع. وللتوقف عند نهاية المقطع، فعّل «شغل ما تم اختياره من الآيات فقط» ثم اختر «تطبيق».',
                    'في تطبيق الهاتف، افتح «المزيد» ثم «تثبيت وتحميل المصحف» لتنزيل التلاوة. ويمكنك الاستماع دون إنترنت إلى المقاطع التي نزّلتها أو التي حفظها التطبيق أثناء الاستماع.',
                ],
            },
        },
    },
    en: {
        title: 'Using the Mushaf on your phone',
        introduction: 'Tap the Mushaf page to show or hide the bottom toolbar.',
        olderScreenshots: 'Screenshots from a previous version',
        olderScreenshotsDescription: 'These images show the tools in a previous version. Buttons may be in different places in the current interface.',
        topics: {
            navigation: {
                title: 'Index, bookmarks, and enlarged reading',
                paragraphs: [
                    'Open Index from the toolbar to jump to a surah or juz, or use Verse Bookmarks to return to a saved page or ayah. To save the current page, open More and choose Bookmark.',
                    'Choose More, then Enlarged reading. Use the size buttons to adjust the text, or choose Mushaf view to return to the original page.',
                ],
            },
            hifz: {
                title: 'Review your memorization',
                paragraphs: [
                    'Open Review and choose what to hide. Hide all ayahs or hide up to stop signs. You can also hide random ayahs, ayahs by memorization rating, or ayahs you haven’t rated yet. Under Hide Words, choose random words, all words, or difficult words.',
                    'Open First Word or Last Word to hide that word or show it on its own. While a review is active, tap Change review to try another mode, or Show All to restore the full text.',
                ],
            },
            'verse-and-word': {
                title: 'Surah, ayah, and word tools',
                paragraphs: [
                    'Tap a surah name to rate the surah or a group of its ayahs. Tap an ayah number to rate that ayah. Red means weak, yellow means medium, and green means good.',
                    'From the ayah number menu, view similar ayahs, add a bookmark or note, or read the explanation or translation when available.',
                    'Press and hold a visible word to hear its pronunciation or read its meaning, depending on your settings and available content.',
                ],
            },
            recitation: {
                title: 'Playing, adjusting, and downloading recitation',
                paragraphs: [
                    'Open Ayah Recitation, choose a reciter, and tap the play triangle. The reciter’s name appears during playback. Tap the page to show or hide the player, or use Close to stop playback and return to the reading tools.',
                    'Open the Recitation Settings gear to choose the starting and ending ayahs, set the speed, and repeat an ayah or a range. To stop at the end of the range, select Play only selected range and then Apply.',
                    'In the mobile app, open More and choose Install & Download Mushaf to select a reciter and surah for offline listening.',
                ],
            },
        },
    },
};
