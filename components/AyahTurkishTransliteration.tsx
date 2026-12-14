import transliteration from '../src/assets/turkish-transliteration.json';

export default function AyahTurkishTransliteration({ surah, ayah }: { surah: number; ayah: number }) {
    // Açık Kuran (https://acikkuran.com/), indexed by surah and numbered ayah.
    const text = transliteration[surah - 1]?.[ayah - 1];
    if (!text) return null;

    return (
        <p data-ayah-transliteration={`${surah}:${ayah}`} lang="tr" dir="ltr"
            className="px-3 text-start leading-relaxed break-words">
            {text}
        </p>
    );
}
