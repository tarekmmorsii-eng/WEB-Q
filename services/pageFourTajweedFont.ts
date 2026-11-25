import { Capacitor } from '@capacitor/core';

export const PAGE_FOUR_TAJWEED_TRIAL = import.meta.env.MODE === 'tajweed-page4-trial';
export const TAJWEED_TRIAL_PAGE = 4;
export const PAGE_FOUR_TAJWEED_FONT = 'p4-tajweed-v4';
export const PAGE_FOUR_TAJWEED_DARK_PALETTE = '--page-four-tajweed-dark';

const FONT_URL = 'https://verses.quran.foundation/fonts/quran/hafs/v4/colrv1/woff2/p4.woff2';
const NATIVE_FONT_URL = '/fonts/tajweed-page4-trial/p4.woff2';
// Pin the exact font compared against our page-4 glyph codes in the phone preview.
const FONT_INTEGRITY = 'sha256-/+dSlPwqo+EBILfYOAQE69Xta+b0tNBduzleq5+xVXk=';

let fontLoad: Promise<void> | undefined;

async function loadFont() {
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 12000);
    try {
        const source = Capacitor.isNativePlatform() ? NATIVE_FONT_URL : FONT_URL;
        const response = await fetch(source, { integrity: FONT_INTEGRITY, signal: controller.signal });
        if (!response.ok) throw new Error(`Tajweed font request failed (${response.status})`);

        const face = new FontFace(PAGE_FOUR_TAJWEED_FONT, await response.arrayBuffer(), {
            ascentOverride: '120%', descentOverride: '60%', lineGapOverride: '0%',
        });
        const loadedFont = await face.load();
        const palette = document.createElement('style');
        palette.textContent = `@font-palette-values ${PAGE_FOUR_TAJWEED_DARK_PALETTE} {
            font-family: '${PAGE_FOUR_TAJWEED_FONT}';
            base-palette: 1;
        }`;
        document.head.appendChild(palette);
        document.fonts.add(loadedFont);
    } finally {
        window.clearTimeout(timeout);
    }
}

export function loadPageFourTajweedFont() {
    fontLoad ??= loadFont().catch(error => {
        fontLoad = undefined;
        throw error;
    });
    return fontLoad;
}
