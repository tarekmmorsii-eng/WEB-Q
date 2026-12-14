import type { TajweedLearningLanguage } from './tajweedLessonTypes';

export const tajweedLessonSources: Partial<Record<TajweedLearningLanguage, readonly { title: string; url: string }[]>> = {
    tr: [
        { title: 'Millî Eğitim Bakanlığı · Kur’an-ı Kerim Dersi', url: 'https://tymm.meb.gov.tr/kurani-kerim-dersi/unite/177' },
        { title: 'Diyanet · Tecvit uygulamaları', url: 'https://kuran.diyanet.gov.tr/elifba/' },
    ],
    id: [{ title: 'Quran Tazkia · Panduan Tajwid', url: 'https://quran.tazkia.ac.id/panduan-tajwid' }],
    ru: [{ title: 'Академия Корана · Таджвид для начинающих', url: 'https://ru.quranacademy.org/courses/course/4-tadjvid-dlya-nachinayuschih' }],
};
