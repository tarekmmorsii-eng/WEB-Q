import { SURAHS } from '../constants/surahData';
import { getAyahFromGlobalNumber, getGlobalAyahNumber } from '../utils/quranUtils';

export const OWN_RECITER_ID = 'local:own';
export const MAX_RECITATION_BYTES = 12 * 1024 * 1024;

export interface LocalReciter {
    id: string;
    name: string;
}

export interface RecitationVerse {
    surah: number;
    ayah: number;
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
    use: (transaction: IDBTransaction) => () => T,
): Promise<T> {
    const database = await openDatabase();
    try {
        return await new Promise<T>((resolve, reject) => {
            const transaction = database.transaction(names, mode);
            transaction.onabort = () => reject(transaction.error ?? new Error('Recording storage operation cancelled'));
            let result: () => T;
            try {
                result = use(transaction);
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
): Promise<LocalReciter> {
    const nameKey = recitationNameKey(name);
    const imported = recordings.map(recording => ({
        ...recording,
        ordinal: recitationOrdinal(recording.surah, recording.ayah),
    }));
    const reader = await withStore([METADATA, READERS, RECORDINGS], 'readwrite', transaction => {
        const readers = transaction.objectStore(READERS);
        const store = transaction.objectStore(RECORDINGS);
        const versions = store.index(RECORDING_VERSION);
        let reader: LocalReciter;
        readImportedReaderIds(transaction, authorId, (ids, legacyReaderId) => {
            // Older packages can share one wire ID even when their reader names differ.
            const id = ids.get(nameKey) ?? (ids.size ? `${LOCAL_PREFIX}import:${crypto.randomUUID()}` : legacyReaderId);
            ids.set(nameKey, id);
            transaction.objectStore(METADATA).put(ids, IMPORTED_READERS_KEY_PREFIX + authorId);
            reader = { id, name };
            const currentReader = readers.get(id);
            currentReader.onsuccess = () => {
                const previous = currentReader.result as StoredReciter | undefined;
                if (previous && recitationNameKey(previous.name) === nameKey && previous.updatedAt > createdAt) {
                    reader = { id, name: previous.name };
                } else {
                    readers.put({ ...reader, updatedAt: createdAt });
                }
            };
            for (const recording of imported) {
                const newerOrEqual = IDBKeyRange.bound(
                    [id, recording.ordinal, recording.updatedAt],
                    [id, recording.ordinal, Number.MAX_SAFE_INTEGER],
                );
                const current = versions.getKey(newerOrEqual);
                current.onsuccess = () => {
                    if (current.result === undefined) store.put({ ...recording, readerId: id });
                };
            }
        });
        return () => reader;
    });
    notify();
    return reader;
}
