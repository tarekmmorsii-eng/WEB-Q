import dialogLabels from './webDialogLabels.json';
import { translations, type Language } from './translations';

export function recitationLocale(language: string): Language {
    return Object.prototype.hasOwnProperty.call(translations, language) ? language as Language : 'en';
}

export function formatRecitationMessage(template: string, values: Record<string, string | number>): string {
    return template.replace(/\{([a-zA-Z]+)\}/g, (placeholder, name) => (
        Object.prototype.hasOwnProperty.call(values, name) ? String(values[name]) : placeholder
    ));
}

export function personalRecitationText(language: string) {
    const text = dialogLabels[recitationLocale(language)].personalRecitations;
    return {
        ...text,
        incomingVerses: (intervals: string) => formatRecitationMessage(text.incomingVerses, { intervals }),
        newIncomingVerses: (count: string) => formatRecitationMessage(text.newIncomingVerses, { count }),
        verseCount: (count: string) => formatRecitationMessage(text.verseCount, { count }),
        recordedCount: (count: string, total: string) => formatRecitationMessage(text.recordedCount, { count, total }),
        openRecording: (ayah: string) => formatRecitationMessage(text.openRecording, { ayah }),
        missing: (surah: string, ayah: string) => formatRecitationMessage(text.missing, { surah, ayah }),
    };
}
