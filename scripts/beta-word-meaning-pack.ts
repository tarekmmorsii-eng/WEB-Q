import { localWordMeaningKey } from '../services/localWordMeaningPreview';
import type { StoredWbwData } from '../services/translationStorageService';

// These checksums match the six files used in Android Beta 89.
const betaFiles: Record<string, string> = {
    'tr.json': '7241248cbe2c6ac646af4d3b7ed0492e08f8da617e6c5ee9bde2329b9c41bbba',
    'tr-phrases.json': '3e226899e803d13cd38ce4f8782843bf66576c120aff0964c93a3e0890c7b5dd',
    'fr.json': '6009fb80893ba20c948c94cadaebdebdafa9823092811983821ac91222d2037f',
    'fr-phrases.json': '4a94ef04c3485c191cd484686f04754cc869411c7ddd64fe113723c779a204a1',
    'fa.json': '0673ef1c0e2d3c9a2a6c12c32f98c19ad53d29decaff73288c012f58f893e38f',
    'fa-phrases.json': '8ac14822436dd3d3eb91a931e38f124abc208b98bf504b5e4c1ca32835d6db7d',
};

type PhraseRow = [verse: string, start: number, end: number, arabic: string, translation: string, positions: number[]];
type ReadFile = (filename: string) => Promise<ArrayBuffer>;

async function readBetaFile<T>(readFile: ReadFile, filename: string): Promise<T> {
    const expected = betaFiles[filename];
    if (!expected) throw new Error('ملف معاني غير مدرج في نسخة البيتا. ' + filename);
    const bytes = await readFile(filename);
    const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
    const hash = Array.from(digest, byte => byte.toString(16).padStart(2, '0')).join('');
    if (hash !== expected) throw new Error('الملف يختلف عن نسخة البيتا التي اختبرناها. ' + filename);
    return JSON.parse(new TextDecoder().decode(bytes)) as T;
}

export async function readBetaWordMeaningPack(language: string, readFile: ReadFile): Promise<StoredWbwData> {
    const [data, rows] = await Promise.all([
        readBetaFile<StoredWbwData['data']>(readFile, language + '.json'),
        readBetaFile<PhraseRow[]>(readFile, language + '-phrases.json'),
    ]);
    const phrases: NonNullable<StoredWbwData['phrases']> = {};
    for (const [verse, , , arabic, translation, positions] of rows) {
        const index = phrases[verse] ??= {};
        const meaning = { arabic, translation };
        for (const position of positions) index[position] = meaning;
    }
    return { languageCode: localWordMeaningKey(language), data, phrases, timestamp: Date.now() };
}
