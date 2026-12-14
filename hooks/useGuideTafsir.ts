import { useEffect, useState } from 'react';
import type { Language } from '../i18n/translations';
import { getGuideTafsir, type GuideTafsirResult } from '../services/guideTafsir';

export function useGuideTafsir(language: Language, isOpen: boolean): GuideTafsirResult {
    const [loaded, setLoaded] = useState<{ language: Language; edition: GuideTafsirResult }>();
    useEffect(() => {
        if (!isOpen) return;
        let active = true;
        void getGuideTafsir(language).then(edition => { if (active) setLoaded({ language, edition }); });
        return () => { active = false; };
    }, [isOpen, language]);
    return isOpen && loaded?.language === language ? loaded.edition : null;
}
