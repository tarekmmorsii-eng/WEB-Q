import type { AppSettings, MoreShortcut } from '../types';

export function isMoreShortcutEnabled(settings: AppSettings, shortcut: MoreShortcut): boolean {
    return settings.moreShortcuts?.[shortcut] ?? (shortcut === 'recordings-library' || shortcut === 'notifications');
}
