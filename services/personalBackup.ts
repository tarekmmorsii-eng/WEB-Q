import { TOTAL_PAGES } from '../constants';
import { SURAHS } from '../constants/surahData';
import type { LocationData, MemorizationRating, SurahRating, VerseBookmark } from '../types';
import { importAyahNotes, listAyahNotes, parseNotesBackup, validateAyahNote, type AyahNote } from './ayahNotes';
import { reloadWordReviews, WORD_REVIEW_STORAGE_KEY, type WordReview } from './wordReview';
import {
    MAX_RECITATION_BYTES, OWN_RECITER_ID, isRecitationAuthorId, readBackupRecitations, recitationAudioType,
    recitationOrdinal, restoreBackupRecitations, type BackupRecitationSelection, type BackupReciter, type RecitationRecording,
} from './personalRecitations';
import { matchesAudioContainer, RECITATION_PACKAGE_MAX_BYTES, validReaderName } from './personalRecitationPackage';
import { saveRecitationFile } from './personalRecitationSharing';

const BACKUP_JSON_MAX_BYTES = 128_000_000;
export const BACKUP_MAX_BYTES = RECITATION_PACKAGE_MAX_BYTES;
export const PERSONAL_BACKUP_RESTORED = 'mushaf-personal-backup-restored';
const FORMAT = 'mushaf-personal-backup';
const MAGIC = new TextEncoder().encode('MSHFBKP2');
const HEADER_BYTES = MAGIC.length + 4;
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
    recitations?: BackupReciter[];
}

interface BackupContent {
    data: PersonalData;
    recitations: BackupReciter[];
}

export class PersonalBackupSizeError extends Error {}
export class BackupAudioRestoreError extends Error {}

export const NO_BACKUP_RECITATIONS: BackupRecitationSelection = { own: false, imported: false };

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

function audioManifest(recitations: BackupReciter[]) {
    return recitations.map(({ id, name, authorId, updatedAt, recordings }) => ({
        id, name, authorId, updatedAt,
        recordings: recordings.map(({ surah, ayah, updatedAt, audio }) => ({
            surah, ayah, updatedAt, bytes: audio.size, type: recitationAudioType(audio.type),
        })),
    }));
}

function encodeBackupFile({ data, recitations }: BackupContent): File {
    const snapshot = createPersonalBackup(data);
    const text = JSON.stringify(recitations.length ? { ...snapshot, recitations: audioManifest(recitations) } : snapshot);
    if (!recitations.length) {
        const file = new File([text], 'mushaf-personal-backup.json', { type: 'application/json' });
        if (file.size > BACKUP_JSON_MAX_BYTES) throw new PersonalBackupSizeError('Backup too large');
        return file;
    }
    const manifest = new TextEncoder().encode(text);
    const header = new Uint8Array(HEADER_BYTES);
    header.set(MAGIC);
    new DataView(header.buffer).setUint32(MAGIC.length, manifest.byteLength);
    const audio = recitations.flatMap(group => group.recordings.map(recording => recording.audio));
    const size = audio.reduce((total, clip) => total + clip.size, header.length + manifest.length);
    if (manifest.length > BACKUP_JSON_MAX_BYTES || size > BACKUP_MAX_BYTES) throw new PersonalBackupSizeError('Backup too large');
    return new File([header, manifest, ...audio], 'mushaf-personal-backup.mushaf-backup', { type: 'application/octet-stream' });
}

export async function readPersonalBackupFile(file: File): Promise<PersonalBackup> {
    if (file.size > BACKUP_MAX_BYTES) throw new PersonalBackupSizeError('Backup too large');
    const header = new Uint8Array(await file.slice(0, HEADER_BYTES).arrayBuffer());
    if (header.length < HEADER_BYTES || !MAGIC.every((byte, index) => byte === header[index])) {
        if (file.size > BACKUP_JSON_MAX_BYTES) throw new PersonalBackupSizeError('Backup too large');
        return parsePersonalBackup(await file.text(), file.lastModified);
    }
    const manifestSize = new DataView(header.buffer).getUint32(MAGIC.length);
    let offset = HEADER_BYTES + manifestSize;
    if (!manifestSize || manifestSize > BACKUP_JSON_MAX_BYTES || offset >= file.size) return invalid();
    const manifest = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(await file.slice(HEADER_BYTES, offset).arrayBuffer()));
    const backup = validatePersonalBackup(manifest);
    if (!Array.isArray(manifest.recitations) || !manifest.recitations.length) return invalid();
    const identities = new Set<string>();
    const ids = new Set<string>();
    const recitations = manifest.recitations.map((group: ReturnType<typeof audioManifest>[number]): BackupReciter => {
        if (!group || typeof group.id !== 'string' || ids.has(group.id) || !stamp(group.updatedAt) ||
            !Array.isArray(group.recordings) || !group.recordings.length || group.recordings.length > 6236) return invalid();
        if (group.id === OWN_RECITER_ID) {
            if (group.name !== '' || group.authorId !== undefined) return invalid();
        } else {
            const id = /^local:(?:import:)?(.+)$/.exec(group.id)?.[1];
            if (!isRecitationAuthorId(id) || !validReaderName(group.name) ||
                (group.authorId !== undefined && !isRecitationAuthorId(group.authorId))) return invalid();
            if (group.authorId) {
                const identity = `${group.authorId}:${group.name.trim().normalize('NFC')}`;
                if (identities.has(identity)) return invalid();
                identities.add(identity);
            }
        }
        ids.add(group.id);
        const ordinals = new Set<number>();
        const recordings = group.recordings.map((clip): RecitationRecording => {
            if (!clip || typeof clip.type !== 'string' || !stamp(clip.updatedAt) ||
                !inRange(clip.bytes, 12, MAX_RECITATION_BYTES) || offset + clip.bytes > file.size) return invalid();
            const type = recitationAudioType(clip.type);
            const ordinal = recitationOrdinal(clip.surah, clip.ayah);
            if (!type || ordinals.has(ordinal)) return invalid();
            ordinals.add(ordinal);
            const audio = file.slice(offset, offset + clip.bytes, type);
            offset += clip.bytes;
            return { surah: clip.surah, ayah: clip.ayah, updatedAt: clip.updatedAt, audio };
        });
        return { id: group.id, name: group.name, authorId: group.authorId, updatedAt: group.updatedAt, recordings };
    });
    if (offset !== file.size) return invalid();
    for (const { recordings } of recitations) {
        for (let index = 0; index < recordings.length; index += 20) {
            const containers = await Promise.all(recordings.slice(index, index + 20).map(({ audio }) => matchesAudioContainer(audio)));
            if (containers.includes(false)) return invalid();
        }
    }
    return { ...backup, recitations };
}

export function personalBackupCount(data: PersonalData & Pick<PersonalBackup, 'recitations'>) {
    return data.pageBookmarks.length + data.verseBookmarks.length + data.ayahRatings.length +
        data.surahRatings.length + data.wordReviews.length + data.notes.length +
        (data.recitations?.reduce((count, group) => count + group.recordings.length, 0) ?? 0);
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
    const audioAdded = await restoreBackupRecitations(backup.recitations ?? []).catch(cause => {
        throw new BackupAudioRestoreError('Review data restored, audio restore failed', { cause });
    });
    return updated.pageBookmarks.length - local.pageBookmarks.length +
        updated.verseBookmarks.length - local.verseBookmarks.length + updated.ayahRatings.length - local.ayahRatings.length +
        updated.surahRatings.length - local.surahRatings.length + words.length - local.wordReviews.length + notesAdded + audioAdded;
}

export async function savePersonalBackupFile(selection = NO_BACKUP_RECITATIONS) {
    const [data, recitations] = await Promise.all([readPersonalData(), readBackupRecitations(selection)]);
    return saveRecitationFile(encodeBackupFile({ data, recitations }));
}
