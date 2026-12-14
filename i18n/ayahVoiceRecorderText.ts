import { recitationLocale } from './personalRecitationText';
import dialogLabels from './webDialogLabels.json';

export function ayahVoiceRecorderText(language: string) {
    return dialogLabels[recitationLocale(language)].ayahVoiceRecorder;
}
