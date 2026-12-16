import type { AppSettings, MoreShortcut } from '../types';

export function isReaderShortcutEnabled(settings: AppSettings, shortcut: MoreShortcut): boolean {
    const saved = settings.moreShortcuts?.[shortcut];
    if (saved !== undefined) return saved;

    switch (shortcut) {
        case 'theme': return settings.bottomBar.showDarkMode === true;
        case 'notifications': return settings.bottomBar.showNotifications === true;
        case 'stats': return settings.bottomBar.showMemorization === true;
        default: return shortcut === 'recordings-library';
    }
}
