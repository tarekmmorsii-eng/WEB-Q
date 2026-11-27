import { Capacitor } from '@capacitor/core';
import reviewedIntegrity from '../constants/juzOneTajweedFontIntegrity.json';

export const JUZ_ONE_TAJWEED_FONT_TRIAL = import.meta.env.MODE === 'tajweed-juz1-font-trial';
export const juzOneTajweedFontName = (page: number) => `p${page}-tajweed-v4`;
export const juzOneTajweedDarkPalette = (page: number) => `--juz-one-tajweed-dark-p${page}`;
const useNativeTrialFonts = JUZ_ONE_TAJWEED_FONT_TRIAL && Capacitor.isNativePlatform();
export const tajweedWaslaTrialFont = useNativeTrialFonts ? 'p60-tajweed-wasla-v2' : undefined;
export const tajweedSlotTrialFont = useNativeTrialFonts ? 'p475-tajweed-word-slots-v4' : undefined;
export const tajweedWaslaDarkPalette = '--tajweed-wasla-dark';

const FONT_DIRECTORY = 'https://verses.quran.foundation/fonts/quran/hafs/v4/colrv1/woff2';
const NATIVE_FONT_DIRECTORY = '/fonts/tajweed-juz1-font-trial';
const integrityByPage: Readonly<Partial<Record<number, string>>> = reviewedIntegrity;
export const isTajweedFontTrialPage = (page: number) => Object.hasOwn(integrityByPage, page);

const fontLoads = new Map<number, Promise<void>>();

async function loadFont(page: number, integrity: string) {
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 12000);
    try {
        const directory = Capacitor.isNativePlatform() ? NATIVE_FONT_DIRECTORY : FONT_DIRECTORY;
        const response = await fetch(`${directory}/p${page}.woff2`, { integrity, signal: controller.signal });
        if (!response.ok) throw new Error(`Tajweed font request failed (${response.status})`);

        const family = juzOneTajweedFontName(page);
        const v4Metrics: FontFaceDescriptors = {
            ascentOverride: '120%', descentOverride: '60%', lineGapOverride: '0%',
        };
        const face = new FontFace(family, await response.arrayBuffer(), v4Metrics);
        const loadedFont = await face.load();
        const wordFont = page === 60 ? tajweedWaslaTrialFont : page === 475 ? tajweedSlotTrialFont : undefined;
        if (wordFont) {
            const wordResponse = await fetch(`${NATIVE_FONT_DIRECTORY}/${wordFont}.woff2`, {
                signal: controller.signal,
            });
            if (!wordResponse.ok) throw new Error(`Tajweed word font request failed (${wordResponse.status})`);

            const wordFace = new FontFace(wordFont, await wordResponse.arrayBuffer(), page === 475 ? v4Metrics : undefined);
            document.fonts.add(await wordFace.load());
        }
        const palette = document.createElement('style');
        const pageFamilies = page === 475 && wordFont ? `'${family}', '${wordFont}'` : `'${family}'`;
        palette.textContent = `@font-palette-values ${juzOneTajweedDarkPalette(page)} {
            font-family: ${pageFamilies};
            base-palette: 1;
        }`;
        if (page === 60 && wordFont) {
            palette.textContent += `@font-palette-values ${tajweedWaslaDarkPalette} {
                font-family: '${wordFont}';
                base-palette: 1;
            }`;
        }
        document.head.appendChild(palette);
        document.fonts.add(loadedFont);
    } finally {
        window.clearTimeout(timeout);
    }
}

export function loadJuzOneTajweedFont(page: number): Promise<void> {
    const integrity = integrityByPage[page];
    if (!isTajweedFontTrialPage(page) || !integrity) return Promise.reject(new Error('No verified Tajweed font for this page'));

    const existing = fontLoads.get(page);
    if (existing) return existing;

    const load = loadFont(page, integrity).catch(error => {
        fontLoads.delete(page);
        throw error;
    });
    fontLoads.set(page, load);
    return load;
}
