import { Capacitor } from '@capacitor/core';
import reviewedIntegrity from '../constants/juzOneTajweedFontIntegrity.json';

export const JUZ_ONE_TAJWEED_FONT_TRIAL = import.meta.env.MODE === 'tajweed-juz1-font-trial';
export const isJuzOneTajweedPage = (page: number) => Number.isInteger(page) && page >= 1 && page <= 21;
export const juzOneTajweedFontName = (page: number) => `p${page}-tajweed-v4`;
export const juzOneTajweedDarkPalette = (page: number) => `--juz-one-tajweed-dark-p${page}`;

const FONT_DIRECTORY = 'https://verses.quran.foundation/fonts/quran/hafs/v4/colrv1/woff2';
const NATIVE_FONT_DIRECTORY = '/fonts/tajweed-juz1-font-trial';
const integrityByPage: Readonly<Partial<Record<number, string>>> = reviewedIntegrity;

const fontLoads = new Map<number, Promise<void>>();

async function loadFont(page: number, integrity: string) {
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 12000);
    try {
        const directory = Capacitor.isNativePlatform() ? NATIVE_FONT_DIRECTORY : FONT_DIRECTORY;
        const response = await fetch(`${directory}/p${page}.woff2`, { integrity, signal: controller.signal });
        if (!response.ok) throw new Error(`Tajweed font request failed (${response.status})`);

        const family = juzOneTajweedFontName(page);
        const face = new FontFace(family, await response.arrayBuffer(), {
            ascentOverride: '120%', descentOverride: '60%', lineGapOverride: '0%',
        });
        const loadedFont = await face.load();
        const palette = document.createElement('style');
        palette.textContent = `@font-palette-values ${juzOneTajweedDarkPalette(page)} {
            font-family: '${family}';
            base-palette: 1;
        }`;
        document.head.appendChild(palette);
        document.fonts.add(loadedFont);
    } finally {
        window.clearTimeout(timeout);
    }
}

export function loadJuzOneTajweedFont(page: number): Promise<void> {
    const integrity = integrityByPage[page];
    if (!isJuzOneTajweedPage(page) || !integrity) return Promise.reject(new Error('No verified Tajweed font for this page'));

    const existing = fontLoads.get(page);
    if (existing) return existing;

    const load = loadFont(page, integrity).catch(error => {
        fontLoads.delete(page);
        throw error;
    });
    fontLoads.set(page, load);
    return load;
}
