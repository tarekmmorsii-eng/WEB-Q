import { localWordMeaningKey } from '../services/localWordMeaningPreview';
import type { StoredWbwData } from '../services/translationStorageService';

// Verify the private evaluation files before serving them on loopback.
const emptyPhrasesHash = '4f53cda18c2baa0c0354bb5f9a3ecbe5ed12ab4d8e11ba873c2f11161202b945';
const betaFiles: Record<string, string> = {
    'tr.json': '7241248cbe2c6ac646af4d3b7ed0492e08f8da617e6c5ee9bde2329b9c41bbba',
    'tr-phrases.json': '3e226899e803d13cd38ce4f8782843bf66576c120aff0964c93a3e0890c7b5dd',
    'fr.json': '6009fb80893ba20c948c94cadaebdebdafa9823092811983821ac91222d2037f',
    'fr-phrases.json': '4a94ef04c3485c191cd484686f04754cc869411c7ddd64fe113723c779a204a1',
    'fa.json': '0673ef1c0e2d3c9a2a6c12c32f98c19ad53d29decaff73288c012f58f893e38f',
    'fa-phrases.json': '8ac14822436dd3d3eb91a931e38f124abc208b98bf504b5e4c1ca32835d6db7d',
    'sq.json': '090e0f553a4bbbcea19a4e853804334090eedf25d8fa9c8379ca72beb7e1a200',
    'sq-phrases.json': emptyPhrasesHash,
    'zh.json': '6dd28c2ef775f754d0908de500024f59f9789d9cc908da248aef0c360b39c9a7',
    'zh-phrases.json': emptyPhrasesHash,
    'ur.json': '27e202795376267feec8ade5f61a66aba1fc8f8db53206c4249b68e83934dd95',
    'ur-phrases.json': emptyPhrasesHash,
    'hi.json': '364b41f0de4d878b1ec5b6f2843efdf055cb2008ce520454051bc3d7a6396893',
    'hi-phrases.json': emptyPhrasesHash,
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
