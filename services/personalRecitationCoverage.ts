import type { RecitationVerse } from './personalRecitations';

interface RecitationInterval {
    first: number;
    last: number;
}

export interface RecitationSurahCoverage {
    surah: number;
    verseCount: number;
    intervals: RecitationInterval[];
}

export function groupRecitationCoverage(verses: readonly RecitationVerse[]): RecitationSurahCoverage[] {
    const ordered = [...verses].sort((a, b) => a.surah - b.surah || a.ayah - b.ayah);
    const chapters: RecitationSurahCoverage[] = [];
    for (const { surah, ayah } of ordered) {
        let chapter = chapters.at(-1);
        if (chapter?.surah !== surah) {
            chapter = { surah, verseCount: 0, intervals: [] };
            chapters.push(chapter);
        }
        const interval = chapter.intervals.at(-1);
        if (interval?.last === ayah) continue;

        chapter.verseCount += 1;
        if (interval && interval.last + 1 === ayah) {
            interval.last = ayah;
        } else {
            chapter.intervals.push({ first: ayah, last: ayah });
        }
    }
    return chapters;
}

export function formatRecitationIntervals(intervals: readonly RecitationInterval[], language: string): string {
    const digits = new Intl.NumberFormat(language === 'ar' ? 'ar-EG' : language);
    const separator = language === 'ar' ? ' إلى ' : '–';
    const labels = intervals.map(({ first, last }) =>
        first === last ? digits.format(first) : `${digits.format(first)}${separator}${digits.format(last)}`,
    );
    return Intl.ListFormat.supportedLocalesOf(language).length
        ? new Intl.ListFormat(language).format(labels)
        : labels.join(', ');
}
