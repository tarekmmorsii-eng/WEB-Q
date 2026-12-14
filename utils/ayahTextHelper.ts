import { SURAHS } from '../constants/surahData';

type BundledQuran = { data?: { surahs?: Array<{
    number: number;
    ayahs?: Array<{ numberInSurah: number; text: string; page: number }>;
}> } };

let bundledQuran: Promise<BundledQuran> | null = null;

function loadBundledQuran() {
    if (!bundledQuran) {
        bundledQuran = fetch('/quran.json').then(response => {
            if (!response.ok) throw new Error('Bundled Quran text is unavailable');
            return response.json() as Promise<BundledQuran>;
        }).catch(error => {
            bundledQuran = null;
            throw error;
        });
    }
    return bundledQuran;
}

export async function getLocalAyahText(surahNumber: number, ayahNumber: number): Promise<string | null> {
    const data = await loadBundledQuran();
    const surah = data.data?.surahs?.[surahNumber - 1];
    const ayah = surah?.ayahs?.find(entry => entry.numberInSurah === ayahNumber);
    if (!ayah?.text) return null;

    if (surahNumber !== 1 && ayahNumber === 1) {
        const basmalahs = [
            "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ",
            "بِسْمِ اللهِ الرَّحْمَنِ الرَّحِيمِ",
            "بِسْمِ اللهِ الرَّحْمٰنِ الرَّحِيْمِ"
        ];
        const prefix = basmalahs.find(basmalah => ayah.text.startsWith(basmalah));
        if (prefix) return ayah.text.slice(prefix.length).trim();
    }
    return ayah.text;
}

export async function getLocalQuranSurahs() {
    return (await loadBundledQuran()).data?.surahs ?? [];
}

/**
 * Get ayah text from local data or API
 */
export async function getAyahText(surahNumber: number, ayahNumber: number): Promise<string> {
    try {
        const text = await getLocalAyahText(surahNumber, ayahNumber);
        if (text !== null) return text;
    } catch (error) {
        console.warn('Failed to load from local quran.json, trying API', error);
    }

    // Fallback: Use al-quran.cloud API
    try {
        const response = await fetch(`https://api.alquran.cloud/v1/ayah/${surahNumber}:${ayahNumber}/ar.asad`);
        if (response.ok) {
            const data = await response.json();
            if (data.data && data.data.text) {
                let text = data.data.text;
                // Clean Basmalah from first ayah (except Fatiha)
                if (surahNumber !== 1 && ayahNumber === 1) {
                    const basmalahs = [
                        "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ",
                        "بِسْمِ اللهِ الرَّحْمَنِ الرَّحِيمِ",
                        "بِسْمِ اللهِ الرَّحْمٰنِ الرَّحِيْمِ"
                    ];
                    for (const b of basmalahs) {
                        if (text.startsWith(b)) {
                            text = text.replace(b, "").trim();
                            break;
                        }
                    }
                }
                return text;
            }
        }
    } catch (error) {
        console.error('Failed to fetch from API:', error);
    }

    // Ultimate fallback
    const surahName = SURAHS.find(s => s.number === surahNumber)?.name || '';
    return `${surahName} - آية ${ayahNumber}`;
}

/**
 * Get multiple ayah texts in batch
 */
export async function getAyahTexts(ayahRefs: Array<{ surahNumber: number; ayahNumber: number }>): Promise<Map<string, string>> {
    const results = new Map<string, string>();

    // Try loading from local cache first
    try {
        const data = await loadBundledQuran();
        if (data.data?.surahs) {
            // Index cache for fast lookup
            const surahLookup = new Map<number, Map<number, string>>();
            data.data.surahs.forEach(s => {
                const ayahMap = new Map<number, string>();
                if (s.ayahs) {
                    s.ayahs.forEach(a => ayahMap.set(a.numberInSurah, a.text));
                }
                surahLookup.set(s.number, ayahMap);
            });

            // Fast lookup
            for (const ref of ayahRefs) {
                let text = surahLookup.get(ref.surahNumber)?.get(ref.ayahNumber);
                if (text) {
                    // Clean Basmalah from first ayah (except Fatiha)
                    if (ref.surahNumber !== 1 && ref.ayahNumber === 1) {
                        const basmalahs = [
                            "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ",
                            "بِسْم. اللهِ الرَّحْمَنِ الرَّحِيمِ",
                            "بِسْمِ اللهِ الرَّحْمٰنِ الرَّحِيْمِ"
                        ];
                        for (const b of basmalahs) {
                            if (text.startsWith(b)) {
                                text = text.replace(b, "").trim();
                                break;
                            }
                        }
                    }
                    results.set(`${ref.surahNumber}-${ref.ayahNumber}`, text);
                }
            }
        }
    } catch (error) {
        console.warn('Batch load from cache failed:', error);
    }

    // Fallback: fetch missing ones in parallel if we don't have all results
    const missingRefs = ayahRefs.filter(ref => !results.has(`${ref.surahNumber}-${ref.ayahNumber}`));

    if (missingRefs.length > 0) {
        // Process in chunks of 10 to avoid overwhelming the browser/API
        const CHUNK_SIZE = 10;
        for (let i = 0; i < missingRefs.length; i += CHUNK_SIZE) {
            const chunk = missingRefs.slice(i, i + CHUNK_SIZE);
            await Promise.all(chunk.map(async (ref) => {
                try {
                    const text = await getAyahText(ref.surahNumber, ref.ayahNumber);
                    results.set(`${ref.surahNumber}-${ref.ayahNumber}`, text);
                } catch (e) {
                    console.error(`Failed to fetch ${ref.surahNumber}:${ref.ayahNumber}`, e);
                }
            }));
        }
    }

    return results;
}
