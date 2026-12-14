import { useEffect, useState } from 'react';
import type { Language } from '../i18n/translations';
import { bundledTafsirLanguages, getWebTafsirLanguages, loadWebTafsir, type WebTafsirEdition } from '../services/webMushafTafsir';
import { loadWebTajweedFont } from '../services/webTajweedFont';

export function useWebReadingEditions(page: number, uiLanguage: Language) {
    const [tajweed, setTajweed] = useState(false);
    const [readyFontPages, setReadyFontPages] = useState<ReadonlySet<number>>(() => new Set());
    const [failedFontPage, setFailedFontPage] = useState<number>();
    const [fontAttempt, setFontAttempt] = useState(0);
    const [tafsir, setTafsir] = useState(false);
    const [languages, setLanguages] = useState(bundledTafsirLanguages);
    const [chosenLanguage, setChosenLanguage] = useState<Language>();
    const [edition, setEdition] = useState<WebTafsirEdition>();
    const [failedEdition, setFailedEdition] = useState<Language>();
    const [tafsirAttempt, setTafsirAttempt] = useState(0);
    const tafsirLanguage = chosenLanguage ?? (languages.includes(uiLanguage) ? uiLanguage : 'ar');

    useEffect(() => {
        if (!tajweed) return;
        let active = true;
        setFailedFontPage(undefined);
        const preparePage = async (target: number) => {
            await loadWebTajweedFont(target);
            if (active) setReadyFontPages(ready => ready.has(target) ? ready : new Set(ready).add(target));
        };
        void preparePage(page).then(() => {
            if (!active) return;
            for (const adjacent of [page - 1, page + 1]) {
                if (adjacent >= 1 && adjacent <= 604) void preparePage(adjacent).catch(() => {});
            }
        }).catch(() => { if (active) setFailedFontPage(page); });
        return () => { active = false; };
    }, [fontAttempt, page, tajweed]);

    useEffect(() => {
        if (!tafsir) return;
        let active = true;
        void getWebTafsirLanguages().then(supported => { if (active) setLanguages(supported); });
        return () => { active = false; };
    }, [tafsir]);

    useEffect(() => {
        if (!tafsir) return;
        let active = true;
        setFailedEdition(undefined);
        void loadWebTafsir(tafsirLanguage)
            .then(result => { if (active) setEdition(result); })
            .catch(() => { if (active) setFailedEdition(tafsirLanguage); });
        return () => { active = false; };
    }, [tafsir, tafsirAttempt, tafsirLanguage]);

    return {
        tajweed,
        toggleTajweed: () => setTajweed(open => !open),
        readyFontPages,
        tajweedError: tajweed && failedFontPage === page,
        retryTajweed: () => setFontAttempt(value => value + 1),
        tafsir,
        toggleTafsir: () => setTafsir(open => !open),
        closeTafsir: () => setTafsir(false),
        languages,
        tafsirLanguage,
        setTafsirLanguage: setChosenLanguage,
        edition: tafsir && edition?.language === tafsirLanguage ? edition : undefined,
        tafsirError: tafsir && failedEdition === tafsirLanguage,
        retryTafsir: () => setTafsirAttempt(value => value + 1),
    };
}
