import { SURAHS } from '../constants/surahData';
import { formatRecitationMessage, personalRecitationText } from '../i18n/personalRecitationText';
import { translations, type Language } from '../i18n/translations';
import { recitationOrdinal, type RecitationVerse } from './personalRecitations';

const encoder = new TextEncoder();

function safeNamePart(text: string, maxBytes: number): string {
    const normalized = text.normalize('NFC')
        .replace(/[^\p{L}\p{M}\p{N} -]+/gu, ' ')
        .replace(/ +/g, ' ')
        .replace(/^[^\p{L}\p{N}]+/u, '');
    let result = '';
    let bytes = 0;
    for (const character of normalized) {
        bytes += encoder.encode(character).byteLength;
        if (bytes > maxBytes) break;
        result += character;
    }
    return result.replace(/[ -]+$/, '');
}

/** A shareable stem describing the recordings actually included in the export. */
export function recitationExportFileStem(authorName: string, language: string, recordings: readonly RecitationVerse[]): string {
    if (!recordings.length) throw new Error('No recordings to name');
    const arabic = /^ar(?:-|$)/i.test(language);
    const text = personalRecitationText(arabic ? 'ar' : language);
    const names = text.fileNames;
    const englishNames = translations.en.surahNames;
    const localizedNames = translations[language as Language]?.surahNames ?? englishNames;
    const surahName = (number: number) => safeNamePart(
        arabic ? SURAHS[number - 1].name : localizedNames[number - 1] || englishNames[number - 1] || '',
        36,
    ) || `${text.surah} ${number}`;

    let first = recordings[0];
    let last = first;
    let firstOrdinal = recitationOrdinal(first.surah, first.ayah);
    let lastOrdinal = firstOrdinal;
    const ordinals = new Set<number>();
    const surahs = new Set<number>();
    for (const verse of recordings) {
        const ordinal = recitationOrdinal(verse.surah, verse.ayah);
        ordinals.add(ordinal);
        surahs.add(verse.surah);
        if (ordinal < firstOrdinal) {
            first = verse;
            firstOrdinal = ordinal;
        }
        if (ordinal > lastOrdinal) {
            last = verse;
            lastOrdinal = ordinal;
        }
    }

    const contiguous = ordinals.size === lastOrdinal - firstOrdinal + 1;
    const surah = surahName(first.surah);
    let title: string;
    if (first.surah !== last.surah) {
        const lastSurah = surahName(last.surah);
        title = contiguous
            ? formatRecitationMessage(names.acrossSurahs, {
                firstSurah: surah, firstAyah: first.ayah, lastSurah, lastAyah: last.ayah,
            })
            : `${surah} - ${lastSurah} - ${formatRecitationMessage(names.surahCount, { count: surahs.size })}`;
    } else if (contiguous && ordinals.size === SURAHS[first.surah - 1].ayahCount) {
        title = `${surah} - ${text.fullCoverage}`;
    } else if (firstOrdinal === lastOrdinal) {
        title = `${surah} - ${formatRecitationMessage(names.ayah, { ayah: first.ayah })}`;
    } else {
        title = `${surah} - ${formatRecitationMessage(names.ayahRange, { firstAyah: first.ayah, lastAyah: last.ayah })}`;
    }
    if (!contiguous) {
        title += ` - ${formatRecitationMessage(names.recordingCount, { count: ordinals.size })}`;
    }
    const reader = safeNamePart(authorName, 56) || safeNamePart(names.reader, 56);
    // Leave room for the reader name and extension within Android's 240-byte filename limit.
    return `${safeNamePart(title.replace(/[–—]/g, '-'), 160)} - ${reader}`;
}
