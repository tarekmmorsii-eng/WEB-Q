/**
 * دالة مساعدة لاستخراج نص آية من بيانات الترجمة المحفوظة
 * تدعم الصيغ المستخدمة في التحميلات الحالية والسابقة:
 * 1. Al Quran Cloud: { surahs: [{ number, ayahs: [{ numberInSurah, text }] }] }
 * 2. FawazAhmed: { surahs: [{ chapter: [{ chapter, verse, text }] }] }
 *    أو سور بمفاتيح رقمية للآيات.
 */
export function extractAyahText(data: any, surahNumber: number, ayahNumber: number): string | null {
    if (!data || !data.surahs) return null;

    try {
        if (Array.isArray(data.surahs) && data.surahs.length > 0) {
            const surah = data.surahs.find(
                (s: any) => s.number === surahNumber || (s.surah && s.surah.number === surahNumber)
            );

            if (surah) {
                // Al Quran Cloud format
                if (surah.ayahs && Array.isArray(surah.ayahs)) {
                    const ayah = surah.ayahs.find(
                        (a: any) => a.numberInSurah === ayahNumber
                    );
                    if (ayah && ayah.text) return ayah.text;
                }

                // FawazAhmed format: surah object with numbered keys
                const verseKey = String(ayahNumber);
                if (surah[verseKey] !== undefined) {
                    const verse = surah[verseKey];
                    if (typeof verse === 'string') return verse;
                    if (verse && typeof verse === 'object' && verse.text) return verse.text;
                }

                // Nested under surah number key
                const surahKey = String(surahNumber);
                if (surah[surahKey]) {
                    const nestedSurah = surah[surahKey];
                    const vKey = String(ayahNumber);
                    if (nestedSurah[vKey] !== undefined) {
                        const verse = nestedSurah[vKey];
                        if (typeof verse === 'string') return verse;
                        if (verse && typeof verse === 'object' && verse.text) return verse.text;
                    }
                }
            }

            // FawazAhmed: array index = surahNumber - 1
            const surahIndex = surahNumber - 1;
            const surahData = data.surahs[surahIndex];
            if (surahData && typeof surahData === 'object') {
                if (Array.isArray(surahData.chapter)) {
                    const verse = surahData.chapter.find(
                        (item: any) => item?.chapter === surahNumber && item.verse === ayahNumber
                    );
                    if (typeof verse?.text === 'string') return verse.text;
                }
                const verseKey = String(ayahNumber);
                if (surahData[verseKey] !== undefined) {
                    const verse = surahData[verseKey];
                    if (typeof verse === 'string') return verse;
                    if (verse && typeof verse === 'object' && verse.text) return verse.text;
                }
                const surahKey = String(surahNumber);
                if (surahData[surahKey] && surahData[surahKey][verseKey] !== undefined) {
                    const verse = surahData[surahKey][verseKey];
                    if (typeof verse === 'string') return verse;
                    if (verse && typeof verse === 'object' && verse.text) return verse.text;
                }
            }
        }
    } catch (err) {
        console.warn('Error extracting ayah text from translation data:', err);
    }

    return null;
}
