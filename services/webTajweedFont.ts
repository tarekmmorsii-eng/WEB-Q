import reviewedIntegrity from '../constants/tajweedFontIntegrity.json';

const localFonts = '/fonts/tajweed-juz1-font-trial';
const publisherFonts = 'https://verses.quran.foundation/fonts/quran/hafs/v4/colrv1/woff2';
const integrityByPage: Readonly<Partial<Record<number, string>>> = reviewedIntegrity;
const requests = new Map<number, Promise<void>>();
const corrections = {
    60: {
        name: 'p60-tajweed-wasla-v2',
        hash: 'f4f00035a8a4725b055e2890c0e88ed0316940548809aefaa603bbf42ecf1cea',
        positions: ['3:78:23'],
    },
    475: {
        name: 'p475-tajweed-word-slots-v4',
        hash: '387764a150944f7823972a8e51bc399a6570fa9c8b97b5427bbd85c3dfe83922',
        positions: ['40:77:4', '40:77:5'],
    },
} as const;
const correctedPages = new Set<number>();
let useLocalFonts: boolean | undefined;

export const webTajweedFamily = (page: number) => `p${page}-tajweed-v4`;
export const webTajweedPalette = (page: number) => `--web-tajweed-dark-p${page}`;

export function getWebTajweedWordFont(page: number, key: string, hidden: boolean, dark: boolean) {
    const correction = corrections[page as keyof typeof corrections];
    if (page === 307 && key === '19:38:5') return { fontFamily: 'p307-v2' };
    if (!correction || !(correction.positions as readonly string[]).includes(key)) return undefined;
    if (!correctedPages.has(page) || (page === 60 && hidden)) return { fontFamily: `p${page}-v2` };
    return { fontFamily: correction.name, fontPalette: dark ? webTajweedPalette(page) : undefined };
}

function resourceIntegrity(hex: string) {
    return 'sha256-' + btoa(String.fromCharCode(...hex.match(/../g)!.map(byte => Number.parseInt(byte, 16))));
}

async function getFont(url: string, integrity: string) {
    const response = await fetch(url, { integrity, signal: AbortSignal.timeout(12_000) });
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
    const correction = corrections[page as keyof typeof corrections];
    if (correction && useLocalFonts) {
        const wordData = await getFont(`${localFonts}/${correction.name}.woff2`, resourceIntegrity(correction.hash));
        const wordFace = await new FontFace(correction.name, wordData, page === 475 ? metrics : undefined).load();
        document.fonts.add(wordFace);
        correctedPages.add(page);
    }
    const palette = document.createElement('style');
    const families = correction && correctedPages.has(page) ? `'${family}', '${correction.name}'` : `'${family}'`;
    palette.textContent = `@font-palette-values ${webTajweedPalette(page)} { font-family: ${families}; base-palette: 1; }`;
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
