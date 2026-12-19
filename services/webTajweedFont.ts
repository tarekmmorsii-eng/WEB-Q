import reviewedIntegrity from '../constants/tajweedFontIntegrity.json';

const localFonts = '/fonts/tajweed-juz1-font-trial';
const publisherFonts = 'https://verses.quran.foundation/fonts/quran/hafs/v4/colrv1/woff2';
const integrityByPage: Readonly<Partial<Record<number, string>>> = reviewedIntegrity;
const requests = new Map<number, Promise<void>>();
let useLocalFonts: boolean | undefined;

export const webTajweedFamily = (page: number) => `p${page}-tajweed-v4`;
export const webTajweedPalette = (page: number) => `--web-tajweed-dark-p${page}`;

export type TajweedWordCorrection = 'plain' | 'wasla' | 'stop' | 'haq';
const corrections: Readonly<Record<string, TajweedWordCorrection>> = {
    '60:3:78:23': 'wasla',
    '307:19:38:5': 'plain',
    '475:40:77:4': 'stop',
    '475:40:77:5': 'haq',
};

export function getWebTajweedWordCorrection(page: number, key: string): TajweedWordCorrection | undefined {
    return corrections[`${page}:${key}`];
}

async function getFont(url: string, integrity: string) {
    const response = await fetch(url, {
        integrity, signal: AbortSignal.timeout(12_000),
        cache: url.startsWith(publisherFonts) ? 'no-store' : 'default',
    });
    if (!response.ok) throw new Error('Tajweed font could not be loaded');
    const data = await response.arrayBuffer();
    if (data.byteLength < 4 || new DataView(data).getUint32(0) !== 0x774f4632) throw new Error('Invalid WOFF2 file');
    return data;
}

const metrics: FontFaceDescriptors = { ascentOverride: '120%', descentOverride: '60%', lineGapOverride: '0%' };

async function prepareFont(page: number, integrity: string) {
    const family = webTajweedFamily(page);
    let data: ArrayBuffer | undefined;
    if (useLocalFonts !== false) {
        try {
            data = await getFont(`${localFonts}/p${page}.woff2`, integrity);
            useLocalFonts = true;
        } catch {
            if (useLocalFonts === undefined) useLocalFonts = false;
        }
    }
    data ??= await getFont(`${publisherFonts}/p${page}.woff2`, integrity);
    const face = await new FontFace(family, data, metrics).load();
    const palette = document.createElement('style');
    palette.textContent = `@font-palette-values ${webTajweedPalette(page)} { font-family: '${family}'; base-palette: 1; }`;
    document.head.appendChild(palette);
    document.fonts.add(face);
}

export function loadWebTajweedFont(page: number): Promise<void> {
    const pending = requests.get(page);
    if (pending) return pending;
    const integrity = integrityByPage[page];
    if (!integrity) return Promise.reject(new Error('No verified Tajweed font for this page'));
    const request = prepareFont(page, integrity).catch(error => {
        requests.delete(page);
        throw error;
    });
    requests.set(page, request);
    return request;
}
