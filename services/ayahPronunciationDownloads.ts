import manifest from './pronunciationDownloadManifest.json';
import sourceHashes from './pronunciationSourceHashes.json';
import { projectPronunciation } from './pronunciationTextProjection';

type ChapterReadings = readonly (readonly string[])[];
type TextPack = { sha256: string; bytes?: number };

const pronunciationTextBaseUrl = (import.meta.env.VITE_PRONUNCIATION_BASE_URL ?? '').replace(/\/+$/, '');
const packs: Partial<Record<string, TextPack>> = manifest;
const bengaliSource = 'https://raw.githubusercontent.com/abusayed0206/banglaquran/58be968a64987abac81abebc2eb46a475976d3cd/public/imgs/bangla';
const risanSource = 'https://quran-json.risanb.com/transliteration';
const equranSource = 'https://equran.id/api/v2/surat';
const cacheName = 'mushaf-ayah-pronunciation-v1';
const requests = new Map<string, Promise<Blob>>();
const texts = new Map<string, Promise<ChapterReadings>>();

export function hasPronunciationText(language: string): boolean {
    return Object.hasOwn(packs, language);
}

function downloadOnce(url: string, prepare: (blob: Blob) => Promise<Blob>, cacheKey = url): Promise<Blob> {
    const current = requests.get(cacheKey);
    if (current) return current;
    const download = async () => {
        const cache = await globalThis.caches?.open(cacheName).catch(() => undefined);
        const stored = await cache?.match(cacheKey).catch(() => undefined);
        if (stored) return stored.blob();

        const response = await fetch(url, {
            cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(20_000),
        });
        if (!response.ok) throw new Error('Pronunciation download failed');
        const blob = await prepare(await response.blob());
        await cache?.put(cacheKey, new Response(blob)).catch(() => {});
        return blob;
    };
    const request = download().finally(() => requests.delete(cacheKey));
    requests.set(cacheKey, request);
    return request;
}

export function getBengaliPronunciationImage(surah: number, ayah: number): Promise<Blob> {
    return downloadOnce(bengaliSource + '/' + surah + '-' + ayah + '.png', async blob => {
        const signature = new Uint8Array(await blob.slice(0, 8).arrayBuffer());
        const png = [137, 80, 78, 71, 13, 10, 26, 10];
        if (blob.size > 256_000 || !png.every((byte, i) => signature[i] === byte)) {
            throw new Error('Invalid Bengali pronunciation image');
        }
        return blob;
    });
}

function getTextPack(
    url: string,
    pack: TextPack,
    normalize?: (data: unknown) => ChapterReadings,
): Promise<ChapterReadings> {
    const cacheKey = normalize ? url + '?mushaf-sha256=' + pack.sha256 : url;
    const current = texts.get(cacheKey);
    if (current) return current;
    const request = downloadOnce(url, async blob => {
        const text = normalize ? new Blob([JSON.stringify(normalize(JSON.parse(await blob.text())))]) : blob;
        const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', await text.arrayBuffer()));
        const hex = Array.from(digest, byte => byte.toString(16).padStart(2, '0')).join('');
        if (hex !== pack.sha256 || (pack.bytes !== undefined && text.size !== pack.bytes)) {
            throw new Error('Pronunciation text did not match');
        }
        return text;
    }, cacheKey).then(async blob => JSON.parse(await blob.text()) as ChapterReadings).catch(error => {
        texts.delete(cacheKey);
        throw error;
    });
    texts.set(cacheKey, request);
    return request;
}

function readRisanChapters(data: unknown): ChapterReadings {
    const chapters = data as { id: number; verses: { id: number; transliteration: string }[] }[];
    return chapters.map((chapter, index) => {
        if (chapter.id !== index + 1) throw new Error('Unexpected pronunciation chapter number');
        return chapter.verses.map((verse, verseIndex) => {
            if (verse.id !== verseIndex + 1) throw new Error('Unexpected pronunciation ayah number');
            return verse.transliteration;
        });
    });
}

function getIndonesianChapter(surah: number): Promise<ChapterReadings> {
    const sha256 = sourceHashes.equranChapters[surah - 1];
    if (!sha256) return Promise.reject(new Error('Indonesian pronunciation chapter unavailable'));
    return getTextPack(equranSource + '/' + surah, { sha256 }, value => {
        const { data } = value as { data: { nomor: number; ayat: { nomorAyat: number; teksLatin: string }[] } };
        if (data.nomor !== surah) throw new Error('Unexpected Indonesian pronunciation chapter number');
        return [data.ayat.map((verse, index) => {
            if (verse.nomorAyat !== index + 1) throw new Error('Unexpected Indonesian pronunciation ayah number');
            return verse.teksLatin;
        })];
    });
}

export async function getPronunciationVerse(language: string, surah: number, ayah: number): Promise<string | undefined> {
    const pack = packs[language];
    if (!pack || (language === 'tr' && !pronunciationTextBaseUrl)) return undefined;

    if (pronunciationTextBaseUrl) {
        const url = pronunciationTextBaseUrl + '/' + language + '-' + pack.sha256 + '.json';
        const readings = await getTextPack(url, pack);
        return readings[surah - 1]?.[ayah - 1];
    }

    if (language === 'id') {
        const [chapter] = await getIndonesianChapter(surah);
        return chapter[ayah - 1];
    }

    const english = language === 'en';
    const url = risanSource + (english ? '/en-simple/quran.json' : '/en/quran.json');
    const readings = await getTextPack(url, english ? pack : { sha256: sourceHashes.risanWithDiacritics }, readRisanChapters);
    const text = readings[surah - 1]?.[ayah - 1];
    return english || text === undefined ? text : projectPronunciation(text, language, surah, ayah);
}
