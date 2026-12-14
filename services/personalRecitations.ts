import { SURAHS } from '../constants/surahData';
import { getAyahFromGlobalNumber, getGlobalAyahNumber } from '../utils/quranUtils';

export const OWN_RECITER_ID = 'local:own';
export const MAX_RECITATION_BYTES = 12 * 1024 * 1024;

export interface LocalReciter {
    id: string;
    name: string;
}

export interface ImportedReciterStorage extends LocalReciter {
    bytes: number;
}

export interface RecitationVerse {
    surah: number;
    ayah: number;
}

export interface ImportedRecitationTarget {
    reader: LocalReciter | null;
    sameNameElsewhere: boolean;
    verses: RecitationVerse[];
}

export interface RecitationImportGuard {
    expectedReaderId: string | null;
    expectedSameNameElsewhere?: boolean;
    uniqueName?: boolean;
}

export class RecitationImportTargetChangedError extends Error {
    constructor() {
        super('The imported recitation target has changed');
        this.name = 'RecitationImportTargetChangedError';
    }
}

export interface RecitationRange {
    startSurah: number;
    startAyah: number;
    endSurah: number;
    endAyah: number;
}

export type RecitationSelection = RecitationRange | { surahs: readonly number[] };

export interface RecitationRecording extends RecitationVerse {
    audio: Blob;
    updatedAt: number;
}

export interface BackupRecitationSelection {
    own: boolean;
    imported: boolean;
}

export interface BackupReciter extends LocalReciter {
    authorId?: string;
    updatedAt: number;
    recordings: RecitationRecording[];
}

interface StoredRecording extends RecitationRecording {
    readerId: string;
    ordinal: number;
}

interface StoredReciter extends LocalReciter {
    updatedAt: number;
}

const DATABASE_NAME = 'MushafPersonalRecitations';
const RECORDINGS = 'recordings';
const RECORDING_VERSION = 'version-by-verse';
const READERS = 'readers';
const METADATA = 'metadata';
const LEGACY_AUTHOR_ID = 'author-id';
const AUTHOR_IDS_BY_NAME = 'author-ids-by-name';
const IMPORTED_READERS_KEY_PREFIX = 'imported-reader-ids:';
const LOCAL_PREFIX = 'local:';
const AUDIO_TYPES = new Set(['audio/mp4', 'audio/webm', 'audio/ogg', 'audio/wav', 'audio/mpeg']);
const changes = new EventTarget();

export function isLocalReciter(id: string): boolean {
    return id.startsWith(LOCAL_PREFIX);
}

function isImportedReciter(id: unknown): id is string {
    return typeof id === 'string' && isLocalReciter(id) && id !== OWN_RECITER_ID;
}

function recitationNameKey(name: string): string {
    return name.trim().normalize('NFC');
}

export function isRecitationAuthorId(id: unknown): id is string {
    return typeof id === 'string' && /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(id);
}

export function recitationOrdinal(surah: number, ayah: number): number {
    const chapter = Number.isInteger(surah) ? SURAHS[surah - 1] : undefined;
    if (!chapter || !Number.isInteger(ayah) || ayah < 1 || ayah > chapter.ayahCount) {
        throw new Error('Invalid recording verse');
    }
    return getGlobalAyahNumber(surah, ayah);
}

export function recitationAudioType(value: string): string | undefined {
    const type = value.split(';', 1)[0].trim().toLowerCase();
    return AUDIO_TYPES.has(type) ? type : undefined;
}

function openDatabase(): Promise<IDBDatabase> {
    return new Promise((resolve, reject) => {
        const request = indexedDB.open(DATABASE_NAME, 2);
        request.onupgradeneeded = () => {
            const database = request.result;
            const transaction = request.transaction!;
            if (!database.objectStoreNames.contains(RECORDINGS)) {
                database.createObjectStore(RECORDINGS, { keyPath: ['readerId', 'ordinal'] });
                database.createObjectStore(READERS, { keyPath: 'id' });
                database.createObjectStore(METADATA);
            }
            transaction.objectStore(RECORDINGS).createIndex(RECORDING_VERSION, ['readerId', 'ordinal', 'updatedAt']);
        };
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
    });
}

async function withStore<T>(
    names: string | string[],
    mode: IDBTransactionMode,
    use: (transaction: IDBTransaction, abort: (reason: Error) => void) => () => T,
): Promise<T> {
    const database = await openDatabase();
    try {
        return await new Promise<T>((resolve, reject) => {
            const transaction = database.transaction(names, mode);
            let abortReason: Error | undefined;
            transaction.onabort = () => reject(abortReason ?? transaction.error ?? new Error('Recording storage operation cancelled'));
            let result: () => T;
            try {
                result = use(transaction, reason => {
                    abortReason = reason;
                    transaction.abort();
                });
            } catch (error) {
                transaction.abort();
                reject(error);
                return;
            }
            transaction.oncomplete = () => {
                try {
                    resolve(result());
                } catch (error) {
                    reject(error);
                }
            };
        });
    } finally {
        database.close();
    }
}

function recordingKeys(readerId: string, range?: RecitationRange): IDBKeyRange {
    const first = range ? recitationOrdinal(range.startSurah, range.startAyah) : 1;
    const last = range ? recitationOrdinal(range.endSurah, range.endAyah) : 6236;
    if (first > last) throw new Error('Invalid recording range');
    return IDBKeyRange.bound([readerId, first], [readerId, last]);
}

function importedReaderMappingKeys(): IDBKeyRange {
    return IDBKeyRange.bound(IMPORTED_READERS_KEY_PREFIX, `${IMPORTED_READERS_KEY_PREFIX}\uffff`);
}

function ownRecordingKeys(range?: RecitationRange): IDBKeyRange {
    return recordingKeys(OWN_RECITER_ID, range);
}

function versesFromRecordingKeys(keys: IDBValidKey[]): RecitationVerse[] {
    return (keys as [string, number][]).flatMap(([, ordinal]) => {
        const verse = getAyahFromGlobalNumber(ordinal);
        return verse ? [{ surah: verse.surahNumber, ayah: verse.ayahNumber }] : [];
    });
}

function readImportedReaderIds(
    transaction: IDBTransaction,
    authorId: string,
    onReady: (ids: Map<string, string>, legacyReaderId: string) => void,
): void {
    const legacyReaderId = `${LOCAL_PREFIX}${authorId}`;
    const legacy = transaction.objectStore(READERS).get(legacyReaderId);
    const saved = transaction.objectStore(METADATA).get(IMPORTED_READERS_KEY_PREFIX + authorId);
    saved.onsuccess = () => {
        const ids: Map<string, string> = saved.result instanceof Map ? saved.result : new Map();
        const reader = legacy.result as StoredReciter | undefined;
        // Upgrade existing identities without moving or reassigning their recordings.
        if (reader && ![...ids.values()].includes(legacyReaderId)) {
            const key = recitationNameKey(reader.name);
            if (!ids.has(key)) ids.set(key, legacyReaderId);
        }
        onReady(ids, legacyReaderId);
    };
}

function notify(): void {
    changes.dispatchEvent(new Event('changed'));
}

export function subscribeLocalRecitations(listener: () => void): () => void {
    changes.addEventListener('changed', listener);
    return () => changes.removeEventListener('changed', listener);
}

export function listLocalReciters(): Promise<LocalReciter[]> {
    return withStore(READERS, 'readonly', transaction => {
        const request = transaction.objectStore(READERS).getAll();
        return () => (request.result as StoredReciter[])
            .map(({ id, name }) => ({ id, name }))
            .sort((first, second) => first.name.localeCompare(second.name));
    });
}

export function listImportedReciterStorage(): Promise<{ readers: ImportedReciterStorage[]; totalBytes: number }> {
    return withStore([READERS, RECORDINGS], 'readonly', transaction => {
        const request = transaction.objectStore(READERS).getAll() as IDBRequest<StoredReciter[]>;
        const recordings = transaction.objectStore(RECORDINGS);
        const readers: ImportedReciterStorage[] = [];
        let totalBytes = 0;
        request.onsuccess = () => {
            for (const { id, name } of request.result) {
                if (isImportedReciter(id)) readers.push({ id, name, bytes: 0 });
            }
            let next = 0;
            const readNext = () => {
                const reader = readers[next++];
                if (!reader) return;
                const entries = recordings.openCursor(recordingKeys(reader.id));
                entries.onsuccess = () => {
                    const cursor = entries.result;
                    if (!cursor) {
                        totalBytes += reader.bytes;
                        readNext();
                        return;
                    }
                    reader.bytes += (cursor.value as StoredRecording).audio.size;
                    cursor.continue();
                };
            };
            readNext();
        };
        return () => ({
            readers: readers.sort((first, second) => first.name.localeCompare(second.name)),
            totalBytes,
        });
    });
}

export async function deleteImportedReciter(readerId: string): Promise<void> {
    if (!isImportedReciter(readerId)) throw new Error('Invalid imported reciter');
    await withStore([READERS, RECORDINGS, METADATA], 'readwrite', transaction => {
        transaction.objectStore(READERS).delete(readerId);
        transaction.objectStore(RECORDINGS).delete(recordingKeys(readerId));
        const mappings = transaction.objectStore(METADATA).openCursor(importedReaderMappingKeys());
        mappings.onsuccess = () => {
            const cursor = mappings.result;
            if (!cursor) return;
            const ids = cursor.value;
            if (ids instanceof Map) {
                const previousSize = ids.size;
                for (const [name, id] of ids) {
                    if (id === readerId) ids.delete(name);
                }
                if (ids.size === 0) cursor.delete();
                else if (ids.size !== previousSize) cursor.update(ids);
            }
            cursor.continue();
        };
        return () => undefined;
    });
    notify();
}

export async function deleteImportedReciterSurah(readerId: string, surah: number): Promise<void> {
    if (!isImportedReciter(readerId)) throw new Error('Invalid imported reciter');
    const chapter = Number.isInteger(surah) ? SURAHS[surah - 1] : undefined;
    if (!chapter) throw new Error('Invalid recording surah');

    await withStore(RECORDINGS, 'readwrite', transaction => {
        const keys = recordingKeys(readerId, { startSurah: surah, startAyah: 1, endSurah: surah, endAyah: chapter.ayahCount });
        transaction.objectStore(RECORDINGS).delete(keys);
        return () => undefined;
    });
    notify();
}

export async function deleteAllImportedReciters(): Promise<void> {
    await withStore([READERS, RECORDINGS, METADATA], 'readwrite', transaction => {
        const readers = transaction.objectStore(READERS);
        const recordings = transaction.objectStore(RECORDINGS);
        const keys = readers.getAllKeys();
        keys.onsuccess = () => {
            for (const id of keys.result) {
                if (!isImportedReciter(id)) continue;
                readers.delete(id);
                recordings.delete(recordingKeys(id));
            }
        };
        transaction.objectStore(METADATA).delete(importedReaderMappingKeys());
        return () => undefined;
    });
    notify();
}

export async function getRecitationAudio(readerId: string, surah: number, ayah: number): Promise<Blob | null> {
    const ordinal = recitationOrdinal(surah, ayah);
    return withStore(RECORDINGS, 'readonly', transaction => {
        const request = transaction.objectStore(RECORDINGS).get([readerId, ordinal]);
        return () => (request.result as StoredRecording | undefined)?.audio ?? null;
    });
}

export async function hasOwnRecitation(surah: number, ayah: number): Promise<boolean> {
    const ordinal = recitationOrdinal(surah, ayah);
    return withStore(RECORDINGS, 'readonly', transaction => {
        const request = transaction.objectStore(RECORDINGS).getKey([OWN_RECITER_ID, ordinal]);
        return () => request.result !== undefined;
    });
}

export async function saveOwnRecitation(surah: number, ayah: number, audio: Blob): Promise<void> {
    const ordinal = recitationOrdinal(surah, ayah);
    const type = recitationAudioType(audio.type);
    if (!type || audio.size < 1 || audio.size > MAX_RECITATION_BYTES) throw new Error('Invalid recording audio');
    const normalizedAudio = type === audio.type ? audio : audio.slice(0, audio.size, type);
    await withStore(RECORDINGS, 'readwrite', transaction => {
        const store = transaction.objectStore(RECORDINGS);
        const current = store.get([OWN_RECITER_ID, ordinal]);
        current.onsuccess = () => {
            const previous = current.result as StoredRecording | undefined;
            const updatedAt = Math.max(Date.now(), (previous?.updatedAt ?? 0) + 1);
            const recording: StoredRecording = { readerId: OWN_RECITER_ID, ordinal, surah, ayah, audio: normalizedAudio, updatedAt };
            store.put(recording);
        };
        return () => undefined;
    });
    notify();
}

export async function deleteOwnRecitation(surah: number, ayah: number): Promise<void> {
    const ordinal = recitationOrdinal(surah, ayah);
    await withStore(RECORDINGS, 'readwrite', transaction => {
        transaction.objectStore(RECORDINGS).delete([OWN_RECITER_ID, ordinal]);
        return () => undefined;
    });
    notify();
}

export async function deleteOwnRecitationSurah(surah: number): Promise<void> {
    const chapter = Number.isInteger(surah) ? SURAHS[surah - 1] : undefined;
    if (!chapter) throw new Error('Invalid recording surah');

    await withStore(RECORDINGS, 'readwrite', transaction => {
        const keys = ownRecordingKeys({ startSurah: surah, startAyah: 1, endSurah: surah, endAyah: chapter.ayahCount });
        transaction.objectStore(RECORDINGS).delete(keys);
        return () => undefined;
    });
    notify();
}

export async function deleteAllOwnRecitations(): Promise<void> {
    await withStore(RECORDINGS, 'readwrite', transaction => {
        transaction.objectStore(RECORDINGS).delete(ownRecordingKeys());
        return () => undefined;
    });
    notify();
}

export function listOwnRecitationStorage(): Promise<{
    verses: RecitationVerse[];
    totalBytes: number;
    bytesBySurah: Map<number, number>;
}> {
    return withStore(RECORDINGS, 'readonly', transaction => {
        const entries = transaction.objectStore(RECORDINGS).openCursor(ownRecordingKeys());
        const verses: RecitationVerse[] = [];
        const bytesBySurah = new Map<number, number>();
        let totalBytes = 0;
        entries.onsuccess = () => {
            const cursor = entries.result;
            if (!cursor) return;
            const { surah, ayah, audio } = cursor.value as StoredRecording;
            const bytes = audio.size;
            verses.push({ surah, ayah });
            totalBytes += bytes;
            bytesBySurah.set(surah, (bytesBySurah.get(surah) ?? 0) + bytes);
            cursor.continue();
        };
        return () => ({ verses, totalBytes, bytesBySurah });
    });
}

export function listOwnRecitations(): Promise<RecitationVerse[]> {
    return listReciterRecitations(OWN_RECITER_ID);
}

export function listReciterRecitations(readerId: string): Promise<RecitationVerse[]> {
    return withStore(RECORDINGS, 'readonly', transaction => {
        const request = transaction.objectStore(RECORDINGS).getAllKeys(recordingKeys(readerId));
        return () => versesFromRecordingKeys(request.result);
    });
}

export function listImportedReciterRecitations(authorId: string, authorName: string): Promise<RecitationVerse[]> {
    const nameKey = recitationNameKey(authorName);
    return withStore([METADATA, READERS, RECORDINGS], 'readonly', transaction => {
        let request: IDBRequest<IDBValidKey[]> | undefined;
        readImportedReaderIds(transaction, authorId, ids => {
            const readerId = ids.get(nameKey);
            if (readerId) request = transaction.objectStore(RECORDINGS).getAllKeys(recordingKeys(readerId));
        });
        return () => versesFromRecordingKeys(request?.result ?? []);
    });
}

export function inspectImportedRecitationTarget(authorId: string, name: string): Promise<ImportedRecitationTarget> {
    const nameKey = recitationNameKey(name);
    return withStore([METADATA, READERS, RECORDINGS], 'readonly', transaction => {
        const request = transaction.objectStore(READERS).getAll() as IDBRequest<StoredReciter[]>;
        let target: LocalReciter | null = null;
        let sameNameElsewhere = false;
        let verseKeys: IDBRequest<IDBValidKey[]> | undefined;
        readImportedReaderIds(transaction, authorId, ids => {
            const mappedId = ids.get(nameKey);
            for (const { id, name: readerName } of request.result) {
                if (!isImportedReciter(id) || recitationNameKey(readerName) !== nameKey) continue;
                if (id === mappedId) target = { id, name: readerName };
                else sameNameElsewhere = true;
            }
            if (target) verseKeys = transaction.objectStore(RECORDINGS).getAllKeys(recordingKeys(target.id));
        });
        return () => ({ reader: target, sameNameElsewhere, verses: versesFromRecordingKeys(verseKeys?.result ?? []) });
    });
}

export function readOwnRecitations(selection?: RecitationSelection): Promise<RecitationRecording[]> {
    return withStore(RECORDINGS, 'readonly', transaction => {
        let ranges: IDBKeyRange[];
        if (!selection) {
            ranges = [ownRecordingKeys()];
        } else if ('surahs' in selection) {
            ranges = [...new Set(selection.surahs)].sort((first, second) => first - second).map(surah => {
                const chapter = SURAHS[surah - 1];
                if (!Number.isInteger(surah) || !chapter) throw new Error('Invalid recording surah');
                return ownRecordingKeys({ startSurah: surah, startAyah: 1, endSurah: surah, endAyah: chapter.ayahCount });
            });
        } else {
            ranges = [ownRecordingKeys(selection)];
        }
        const store = transaction.objectStore(RECORDINGS);
        const requests = ranges.map(range => store.getAll(range) as IDBRequest<StoredRecording[]>);
        return () => requests.flatMap(({ result }) => result)
            .map(({ surah, ayah, audio, updatedAt }) => ({ surah, ayah, audio, updatedAt }));
    });
}

export function readBackupRecitations(selection: BackupRecitationSelection): Promise<BackupReciter[]> {
    if (!selection.own && !selection.imported) return Promise.resolve([]);
    return withStore([READERS, RECORDINGS, METADATA], 'readonly', transaction => {
        const recordings = transaction.objectStore(RECORDINGS).getAll(selection.imported ? undefined : ownRecordingKeys()) as IDBRequest<StoredRecording[]>;
        const readers = selection.imported ? transaction.objectStore(READERS).getAll() as IDBRequest<StoredReciter[]> : undefined;
        const authorIds = new Map<string, string>();
        if (selection.imported) {
            const mapping = transaction.objectStore(METADATA).openCursor(importedReaderMappingKeys());
            mapping.onsuccess = () => {
                const cursor = mapping.result;
                if (!cursor) return;
                const authorId = String(cursor.key).slice(IMPORTED_READERS_KEY_PREFIX.length);
                if (isRecitationAuthorId(authorId) && cursor.value instanceof Map) {
                    for (const id of cursor.value.values()) authorIds.set(id, authorId);
                }
                cursor.continue();
            };
        }
        return () => {
            const groups = new Map<string, BackupReciter>();
            if (selection.own) groups.set(OWN_RECITER_ID, { id: OWN_RECITER_ID, name: '', updatedAt: 0, recordings: [] });
            for (const reader of readers?.result ?? []) {
                if (!isImportedReciter(reader.id)) continue;
                const legacyAuthor = reader.id.slice(LOCAL_PREFIX.length);
                const authorId = authorIds.get(reader.id) ?? (isRecitationAuthorId(legacyAuthor) ? legacyAuthor : undefined);
                groups.set(reader.id, { ...reader, authorId, recordings: [] });
            }
            for (const { readerId, surah, ayah, audio, updatedAt } of recordings.result) {
                groups.get(readerId)?.recordings.push({ surah, ayah, audio, updatedAt });
            }
            return [...groups.values()].filter(group => group.recordings.length);
        };
    });
}

export async function restoreBackupRecitations(groups: BackupReciter[]): Promise<number> {
    if (!groups.length) return 0;
    const added = await withStore([READERS, RECORDINGS, METADATA], 'readwrite', transaction => {
        const readers = transaction.objectStore(READERS);
        const recordings = transaction.objectStore(RECORDINGS);
        const metadata = transaction.objectStore(METADATA);
        const existingReaders = readers.getAll() as IDBRequest<StoredReciter[]>;
        const mappings = new Map<string, Map<string, string>>();
        const scan = metadata.openCursor(importedReaderMappingKeys());
        let count = 0;
        scan.onsuccess = () => {
            const cursor = scan.result;
            if (cursor) {
                if (cursor.value instanceof Map) mappings.set(String(cursor.key), cursor.value);
                cursor.continue();
                return;
            }

            const knownReaders = new Map(existingReaders.result.map(reader => [reader.id, reader]));
            const scheduled = new Set<string>();
            for (const group of groups) {
                let id = group.id;
                if (id !== OWN_RECITER_ID) {
                    const name = recitationNameKey(group.name);
                    const metadataKey = group.authorId ? IMPORTED_READERS_KEY_PREFIX + group.authorId : undefined;
                    const mapping = metadataKey ? mappings.get(metadataKey) ?? new Map<string, string>() : undefined;
                    const savedId = mapping?.get(name);
                    const matchingReader = savedId ? knownReaders.get(savedId) : undefined;
                    if (matchingReader && recitationNameKey(matchingReader.name) === name) {
                        id = matchingReader.id;
                    } else if (knownReaders.has(id) && recitationNameKey(knownReaders.get(id)!.name) !== name) {
                        id = `${LOCAL_PREFIX}import:${crypto.randomUUID()}`;
                    }
                    if (!knownReaders.has(id)) {
                        const reader = { id, name: group.name, updatedAt: group.updatedAt };
                        readers.add(reader);
                        knownReaders.set(id, reader);
                    }
                    if (metadataKey && mapping) {
                        mapping.set(name, id);
                        mappings.set(metadataKey, mapping);
                        metadata.put(mapping, metadataKey);
                    }
                }

                for (const recording of group.recordings) {
                    const ordinal = recitationOrdinal(recording.surah, recording.ayah);
                    const key = `${id}/${ordinal}`;
                    if (scheduled.has(key)) continue;
                    scheduled.add(key);
                    const existing = recordings.getKey([id, ordinal]);
                    existing.onsuccess = () => {
                        if (existing.result !== undefined) return;
                        recordings.add({ ...recording, readerId: id, ordinal });
                        count++;
                    };
                }
            }
        };
        return () => count;
    });
    if (added) notify();
    return added;
}

export function getRecitationAuthorId(authorName: string, previousExportName?: string): Promise<string> {
    const name = recitationNameKey(authorName);
    const previousName = previousExportName ? recitationNameKey(previousExportName) : undefined;
    return withStore(METADATA, 'readwrite', transaction => {
        const store = transaction.objectStore(METADATA);
        const legacyId = store.get(LEGACY_AUTHOR_ID);
        const request = store.get(AUTHOR_IDS_BY_NAME);
        let id: string;
        request.onsuccess = () => {
            try {
                const stored = request.result instanceof Map ? request.result as Map<string, string> : undefined;
                const ids = stored ?? new Map<string, string>();
                // The first profile lookup claims the legacy ID only for the
                // name remembered before the upgrade.
                if (!stored && previousName && isRecitationAuthorId(legacyId.result)) {
                    ids.set(previousName, legacyId.result);
                }
                const existing = ids.get(name);
                if (isRecitationAuthorId(existing)) {
                    id = existing;
                    if (stored) return;
                } else {
                    id = crypto.randomUUID();
                    ids.set(name, id);
                }
                store.put(ids, AUTHOR_IDS_BY_NAME);
            } catch {
                transaction.abort();
            }
        };
        return () => id;
    });
}

export async function mergeImportedRecitations(
    authorId: string,
    name: string,
    createdAt: number,
    recordings: RecitationRecording[],
    guard?: RecitationImportGuard,
): Promise<LocalReciter> {
    if (!isImportedReciter(`${LOCAL_PREFIX}${authorId}`)) throw new Error('Invalid imported reciter');
    const nameKey = recitationNameKey(name);
    const imported = recordings.map(recording => ({
        ...recording,
        ordinal: recitationOrdinal(recording.surah, recording.ayah),
    }));
    const reader = await withStore([METADATA, READERS, RECORDINGS], 'readwrite', (transaction, abort) => {
        const readers = transaction.objectStore(READERS);
        const store = transaction.objectStore(RECORDINGS);
        const versions = store.index(RECORDING_VERSION);
        let reader: LocalReciter;
        readImportedReaderIds(transaction, authorId, (ids, legacyReaderId) => {
            // Older packages can share one wire ID even when their reader names differ.
            const mappedId = ids.get(nameKey);
            const current = isImportedReciter(mappedId) ? readers.get(mappedId) : undefined;
            const checkNames = guard?.uniqueName || guard?.expectedSameNameElsewhere !== undefined;
            const allReaders = checkNames ? readers.getAll() as IDBRequest<StoredReciter[]> : undefined;
            const commitImport = () => {
                const mappedReader = current?.result as StoredReciter | undefined;
                const previous = mappedReader && recitationNameKey(mappedReader.name) === nameKey ? mappedReader : undefined;
                const sameNameElsewhere = allReaders?.result.some(candidate => (
                    candidate.id !== previous?.id && isImportedReciter(candidate.id) && recitationNameKey(candidate.name) === nameKey
                ));
                if (guard && ((previous?.id ?? null) !== guard.expectedReaderId
                    || (guard.uniqueName && sameNameElsewhere)
                    || (guard.expectedSameNameElsewhere !== undefined && sameNameElsewhere !== guard.expectedSameNameElsewhere))) {
                    abort(new RecitationImportTargetChangedError());
                    return;
                }

                const id = isImportedReciter(mappedId) && (!mappedReader || previous)
                    ? mappedId
                    : ids.size ? `${LOCAL_PREFIX}import:${crypto.randomUUID()}` : legacyReaderId;
                ids.set(nameKey, id);
                transaction.objectStore(METADATA).put(ids, IMPORTED_READERS_KEY_PREFIX + authorId);
                if (previous && previous.updatedAt > createdAt) {
                    reader = { id, name: previous.name };
                } else {
                    reader = { id, name };
                    readers.put({ ...reader, updatedAt: createdAt });
                }
                for (const recording of imported) {
                    const newerOrEqual = IDBKeyRange.bound(
                        [id, recording.ordinal, recording.updatedAt],
                        [id, recording.ordinal, Number.MAX_SAFE_INTEGER],
                    );
                    const latest = versions.getKey(newerOrEqual);
                    latest.onsuccess = () => {
                        if (latest.result === undefined) store.put({ ...recording, readerId: id });
                    };
                }
            };
            if (allReaders) allReaders.onsuccess = commitImport;
            else if (current) current.onsuccess = commitImport;
            else commitImport();
        });
        return () => reader;
    });
    notify();
    return reader;
}
