import { TOTAL_PAGES } from '../constants';
import { SURAHS } from '../constants/surahData';
import type { LocationData, MemorizationRating, SurahRating, VerseBookmark } from '../types';
import { importAyahNotes, listAyahNotes, parseNotesBackup, validateAyahNote, type AyahNote } from './ayahNotes';
import { reloadWordReviews, WORD_REVIEW_STORAGE_KEY, type WordReview } from './wordReview';
export const BACKUP_MAX_BYTES = 128_000_000;
export const PERSONAL_BACKUP_RESTORED = 'mushaf-personal-backup-restored';
const FORMAT = 'mushaf-personal-backup';
const storageKeys = {
    pageBookmarks: 'quran_page_bookmarks',
    verseBookmarks: 'quran_verse_bookmarks',
    ayahRatings: 'quran_memorization_ratings',
    surahRatings: 'quran_surah_ratings',
    wordReviews: WORD_REVIEW_STORAGE_KEY,
} as const;

interface PersonalData {
    pageBookmarks: LocationData[];
    verseBookmarks: VerseBookmark[];
    ayahRatings: MemorizationRating[];
    surahRatings: SurahRating[];
    wordReviews: WordReview[];
    notes: AyahNote[];
}

export interface PersonalBackup extends PersonalData {
    format: typeof FORMAT;
    version: 1;
    createdAt: number;
}

const ayahCounts = new Map(SURAHS.map(({ number, ayahCount }) => [number, ayahCount]));
const invalid = (): never => { throw new Error('Invalid personal backup'); };
const inRange = (v: unknown, min: number, max: number): v is number =>
    typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max;
const stamp = (v: unknown): v is number => inRange(v, 0, 8_640_000_000_000_000);
const isAyah = (surah: number, ayah: unknown) => inRange(ayah, 1, ayahCounts.get(surah) ?? 0);
const isRating = (v: unknown) => v === 'weak' || v === 'medium' || v === 'good';

function location(value: LocationData): LocationData {
    if (!value || !inRange(value.page, 1, TOTAL_PAGES) || typeof value.surahName !== 'string' ||
        !inRange(value.juz, 1, 30) || !stamp(value.timestamp)) return invalid();
    const { page, surahName, juz, timestamp } = value;
    return { page, surahName, juz, timestamp };
}

function verseBookmark(value: VerseBookmark): VerseBookmark {
    const base = location(value);
    const { id, ayahNumber, textPreview } = value;
    const match = typeof id === 'string' && /^(\d+)-(\d+)-(\d+)$/.exec(id);
    if (!match || Number(match[1]) !== base.page || Number(match[3]) !== ayahNumber ||
        !isAyah(Number(match[2]), ayahNumber) || typeof textPreview !== 'string') return invalid();
    return { ...base, id, ayahNumber, textPreview };
}

function wordReview(value: WordReview): WordReview {
    if (!value) return invalid();
    const { key, surah, ayah, position, page, word, context, updatedAt, pinned, forgotten, pronunciation, note } = value;
    if (!isAyah(surah, ayah) || !inRange(position, 1, 1000) || key !== `${surah}:${ayah}:${position}` ||
        !inRange(page, 1, TOTAL_PAGES) || typeof word !== 'string' || typeof note !== 'string' ||
        typeof forgotten !== 'boolean' || typeof pronunciation !== 'boolean' ||
        (pinned !== undefined && typeof pinned !== 'boolean') ||
        (context !== undefined && typeof context !== 'string') || (updatedAt !== undefined && !stamp(updatedAt))) return invalid();
    return { key, surah, ayah, position, page, word, context, updatedAt, pinned, forgotten, pronunciation, note };
}

function ayahRating(value: MemorizationRating): MemorizationRating {
    if (!value) return invalid();
    const { ayahId, rating, timestamp } = value;
    const match = typeof ayahId === 'string' && /^(\d+)-(\d+)$/.exec(ayahId);
    if (!match || !isAyah(Number(match[1]), Number(match[2])) || !isRating(rating) || !stamp(timestamp)) return invalid();
    return { ayahId, rating, timestamp };
}

function surahRating(value: SurahRating): SurahRating {
    if (!value) return invalid();
    const { surahNumber, rating, timestamp, isUnified } = value;
    if (!ayahCounts.has(surahNumber) || !isRating(rating) || !stamp(timestamp) ||
        (isUnified !== undefined && typeof isUnified !== 'boolean')) return invalid();
    return { surahNumber, rating, timestamp, isUnified };
}

function validateRecords<T>(raw: unknown, validate: (item: T) => T, key: (item: T) => string | number, max: number): T[] {
    if (!Array.isArray(raw) || raw.length > max) return invalid();
    const records = raw.map(validate);
    if (new Set(records.map(key)).size !== records.length) return invalid();
    return records;
}

function validateData(data: PersonalData): PersonalData {
    return {
        pageBookmarks: validateRecords(data.pageBookmarks, location, row => row.page, TOTAL_PAGES),
        verseBookmarks: validateRecords(data.verseBookmarks, verseBookmark, row => row.id, 6236 + TOTAL_PAGES),
        ayahRatings: validateRecords(data.ayahRatings, ayahRating, row => row.ayahId, 6236),
        surahRatings: validateRecords(data.surahRatings, surahRating, row => row.surahNumber, 114),
        wordReviews: validateRecords(data.wordReviews, wordReview, row => row.key, 100_000),
        notes: validateRecords<AyahNote>(data.notes, validateAyahNote, row => row.key, 6236),
    };
}

function readRecords(key: string) {
    return JSON.parse(localStorage.getItem(key) ?? '[]');
}

export function readLocalBookmarksAndRatings() {
    return {
        pageBookmarks: readRecords(storageKeys.pageBookmarks) as LocationData[],
        verseBookmarks: readRecords(storageKeys.verseBookmarks) as VerseBookmark[],
        ayahRatings: readRecords(storageKeys.ayahRatings) as MemorizationRating[],
        surahRatings: readRecords(storageKeys.surahRatings) as SurahRating[],
    };
}

export async function readPersonalData(): Promise<PersonalData> {
    const notes = await listAyahNotes();
    return validateData({
        ...readLocalBookmarksAndRatings(),
        wordReviews: Object.values(JSON.parse(localStorage.getItem(storageKeys.wordReviews) ?? '{}')),
        notes,
    });
}

export function createPersonalBackup(data: PersonalData): PersonalBackup {
    return { format: FORMAT, version: 1, createdAt: Date.now(), ...data };
}

export function parsePersonalBackup(text: string, legacyFileDate?: number): PersonalBackup {
    const value = JSON.parse(text);
    if (value?.format === 'mushaf-personal-notes' && stamp(legacyFileDate)) {
        return {
            format: FORMAT, version: 1, createdAt: legacyFileDate, notes: parseNotesBackup(text),
            pageBookmarks: [], verseBookmarks: [], ayahRatings: [], surahRatings: [], wordReviews: [],
        };
    }
    return validatePersonalBackup(value);
}

function validatePersonalBackup(value: PersonalBackup): PersonalBackup {
    if (!value || value.format !== FORMAT || value.version !== 1 || !stamp(value.createdAt)) return invalid();
    return { format: FORMAT, version: 1, createdAt: value.createdAt, ...validateData(value) };
}

export async function readPersonalBackupFile(file: File): Promise<PersonalBackup> {
    if (file.size > BACKUP_MAX_BYTES) throw new Error("Backup is larger than the supported size");
    return parsePersonalBackup(await file.text(), file.lastModified);
}

export function personalBackupCount(data: PersonalData) {
    return data.pageBookmarks.length + data.verseBookmarks.length + data.ayahRatings.length +
        data.surahRatings.length + data.wordReviews.length + data.notes.length;
}

function addMissing<T>(local: T[], backup: T[], key: (item: T) => string | number) {
    const existing = new Set(local.map(key));
    return [...local, ...backup.filter(item => !existing.has(key(item)))];
}

let pendingRestore = Promise.resolve<unknown>(undefined);

export function restorePersonalBackup(backup: PersonalBackup) {
    const attempt = pendingRestore.then(() => mergePersonalBackup(backup));
    pendingRestore = attempt.catch(() => undefined);
    return attempt;
}

async function mergePersonalBackup(backup: PersonalBackup) {
    // Each store keeps its existing records when a backup contains the same key.
    const local = {
        ...readLocalBookmarksAndRatings(),
        wordReviews: Object.values<WordReview>(JSON.parse(localStorage.getItem(storageKeys.wordReviews) ?? '{}')),
    };
    const words = addMissing(local.wordReviews, backup.wordReviews, row => row.key);
    const updated = {
        pageBookmarks: addMissing(local.pageBookmarks, backup.pageBookmarks, row => row.page),
        verseBookmarks: addMissing(local.verseBookmarks, backup.verseBookmarks, row => row.id),
        ayahRatings: addMissing(local.ayahRatings, backup.ayahRatings, row => row.ayahId),
        surahRatings: addMissing(local.surahRatings, backup.surahRatings, row => row.surahNumber),
        wordReviews: Object.fromEntries(words.map(row => [row.key, row])),
    };
    const applied: Array<{ key: string; previous: string | null; value: string }> = [];
    let notesAdded: number;
    try {
        for (const section of Object.keys(storageKeys) as Array<keyof typeof storageKeys>) {
            const key = storageKeys[section];
            const previous = localStorage.getItem(key);
            const value = JSON.stringify(updated[section]);
            if (value === previous) continue;
            localStorage.setItem(key, value);
            applied.push({ key, previous, value });
        }
        notesAdded = await importAyahNotes(backup.notes);
    } catch (error) {
        for (const { key, previous, value } of applied.reverse()) {
            if (localStorage.getItem(key) !== value) continue;
            if (previous === null) localStorage.removeItem(key);
            else localStorage.setItem(key, previous);
        }
        throw error;
    }
    reloadWordReviews();
    window.dispatchEvent(new Event(PERSONAL_BACKUP_RESTORED));
    return updated.pageBookmarks.length - local.pageBookmarks.length +
        updated.verseBookmarks.length - local.verseBookmarks.length + updated.ayahRatings.length - local.ayahRatings.length +
        updated.surahRatings.length - local.surahRatings.length + words.length - local.wordReviews.length + notesAdded;
}

export async function savePersonalBackupFile() {
    const backup = createPersonalBackup(await readPersonalData());
    const file = new Blob([JSON.stringify(backup)], { type: 'application/json' });
    if (file.size > BACKUP_MAX_BYTES) return false;
    const url = URL.createObjectURL(file);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'mushaf-personal-backup.json';
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return true;
}
