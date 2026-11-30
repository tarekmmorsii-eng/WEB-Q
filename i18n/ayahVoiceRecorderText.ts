import { recitationLocale } from './personalRecitationText';
import { translations } from './translations';

export function ayahVoiceRecorderText(language: string) {
    return translations[recitationLocale(language)].ayahVoiceRecorder;
}
