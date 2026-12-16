import type { ShelfCategory } from '../components/WebMushafShelf';
import type { WebShelfTourStop } from '../i18n/webShelfTourText';

export type WebShelfTourStep = {
    id: WebShelfTourStop;
    category?: ShelfCategory;
    selector?: string;
};

export const webShelfTourSteps: readonly WebShelfTourStep[] = [
    { id: 'welcome', selector: '.shelf-categories' },
    { id: 'reading', category: 'reading' },
    { id: 'verse', category: 'reading', selector: '.shelf-reading-heading' },
    { id: 'review', category: 'review' },
    { id: 'audio', category: 'audio' },
    { id: 'library', category: 'library' },
    { id: 'settings', category: 'settings' },
];
