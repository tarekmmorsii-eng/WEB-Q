import type { Page } from '@playwright/test';

export function addIsolatedStyles(page: Page, css: string) {
    // Isolated component tests use local browser assets and do not load Google Fonts.
    const localStyles = css.replace(/@import\s*(?:url\(\s*)?(["'])https:\/\/fonts\.googleapis\.com\/[^"']+\1\s*\)?\s*;/g, '');
    return page.addStyleTag({ content: localStyles });
}
