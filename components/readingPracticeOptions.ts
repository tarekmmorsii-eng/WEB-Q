import { AlignLeft, AlignRight, Files, HelpCircle, Octagon, Shuffle, WholeWord, type LucideIcon } from 'lucide-react';
import type { Translations } from '../i18n/translations';
import { ViewMode } from '../types';

export interface ReadingPracticeOption {
    label: string;
    state: number;
    icon?: LucideIcon;
    color?: 'bg-red-500' | 'bg-yellow-500' | 'bg-green-500';
}

export function readingPracticeModeLabel(mode: ViewMode, t: Translations) {
    switch (mode) {
        case ViewMode.HIDE_ALL_AYAHS: return t.hideAll;
        case ViewMode.HIDE_RANDOM_AYAHS: return t.hideAyahs;
        case ViewMode.HIDE_RANDOM_WORDS: return t.hideWords;
        case ViewMode.TOGGLE_FIRST_WORD: return t.toggleFirstWord;
        case ViewMode.TOGGLE_LAST_WORD: return t.toggleLastWord;
        case ViewMode.SHOW_ALL: return t.showAll;
    }
}

export function readingPracticeOptions(mode: ViewMode, t: Translations): ReadingPracticeOption[] {
    switch (mode) {
        case ViewMode.HIDE_ALL_AYAHS:
            return [
                { label: t.ayahs, state: 0, icon: Files },
                { label: t.stopSignsLabel, state: 1, icon: Octagon },
            ];
        case ViewMode.HIDE_RANDOM_AYAHS:
            return [
                { label: t.hideRandomAyahs, state: 0, icon: Shuffle },
                { label: t.weak, state: 1, color: 'bg-red-500' },
                { label: t.medium, state: 2, color: 'bg-yellow-500' },
                { label: t.good, state: 3, color: 'bg-green-500' },
                { label: t.notMemorizedAyahsHidden, state: 4, icon: HelpCircle },
            ];
        case ViewMode.HIDE_RANDOM_WORDS:
            return [
                { label: t.hideRandomWords, state: 0, icon: Shuffle },
                { label: t.allWords, state: 1, icon: WholeWord },
                { label: t.wordReview.difficultWords, state: 2, icon: WholeWord },
            ];
        case ViewMode.TOGGLE_FIRST_WORD:
            return [
                { label: t.hideFirstWord, state: 0, icon: AlignRight },
                { label: t.showFirstWord, state: 1, icon: AlignRight },
            ];
        case ViewMode.TOGGLE_LAST_WORD:
            return [
                { label: t.hideLastWord, state: 0, icon: AlignLeft },
                { label: t.showLastWord, state: 1, icon: AlignLeft },
            ];
        case ViewMode.SHOW_ALL:
            return [];
    }
}
