import {
    MAX_RECITATION_BYTES,
    getRecitationAuthorId,
    inspectImportedRecitationTarget,
    isRecitationAuthorId,
    listImportedReciterRecitations,
    mergeImportedRecitations,
    readOwnRecitations,
    recitationAudioType,
    recitationOrdinal,
    type LocalReciter,
    type RecitationSelection,
    type RecitationRecording,
    type RecitationVerse,
} from './personalRecitations';
import { recitationExportFileStem } from './personalRecitationNames';

export const RECITATION_PACKAGE_EXTENSION = '.mushaf-recitation';
export const RECITATION_PACKAGE_MAX_BYTES = 256 * 1024 * 1024;
export const RECITATION_READER_NAME_MAX_LENGTH = 80;
export const RECITATION_PACKAGE_MIME = 'application/octet-stream';

const MAGIC = new TextEncoder().encode('MSHFREC1');
const HEADER_BYTES = MAGIC.length + 4;
const MAX_MANIFEST_BYTES = 1024 * 1024;

interface RecordingDescriptor {
    surah: number;
    ayah: number;
    updatedAt: number;
    type: string;
    size: number;
}

interface PackageManifest {
    authorId: string;
    authorName: string;
    createdAt: number;
    recordings: RecordingDescriptor[];
}

export interface RecitationImport {
    authorName: string;
    verseCount: number;
}

// A preview returned from readRecitationPackage is required to authorize a write.
const validated = new WeakMap<RecitationImport, {
    authorId: string;
    authorName: string;
    createdAt: number;
    recordings: RecitationRecording[];
}>();

export function validReaderName(name: unknown): string | undefined {
    if (typeof name !== 'string') return undefined;
    const text = name.trim();
    if (!text || text.length > RECITATION_READER_NAME_MAX_LENGTH || /[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/.test(text)) {
        return undefined;
    }
    return text;
}

function validateReaderName(name: unknown): string {
    const text = validReaderName(name);
    if (!text) throw new Error('Invalid reader name');
    return text;
}

function validTimestamp(value: unknown): value is number {
    return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
}

export async function matchesAudioContainer(audio: Blob): Promise<boolean> {
    const bytes = new Uint8Array(await audio.slice(0, 12).arrayBuffer());
    if (bytes.length < 12) return false;
    const prefix = String.fromCharCode(...bytes.subarray(0, 4));
    switch (audio.type) {
        case 'audio/mp4': return String.fromCharCode(...bytes.subarray(4, 8)) === 'ftyp';
        case 'audio/webm': return bytes[0] === 0x1a && bytes[1] === 0x45 && bytes[2] === 0xdf && bytes[3] === 0xa3;
        case 'audio/ogg': return prefix === 'OggS';
        case 'audio/wav': return prefix === 'RIFF' && String.fromCharCode(...bytes.subarray(8, 12)) === 'WAVE';
        case 'audio/mpeg': return prefix.startsWith('ID3') || (bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0);
        default: return false;
    }
}

export async function createRecitationPackage(
    authorName: string,
    selection?: RecitationSelection,
    language = 'en',
    previousExportName?: string,
): Promise<File> {
    const name = validateReaderName(authorName);
    const recordings = await readOwnRecitations(selection);
    if (!recordings.length) throw new Error('No recordings in range');
    const manifest: PackageManifest = {
        authorId: await getRecitationAuthorId(name, validReaderName(previousExportName)),
        authorName: name,
        createdAt: Date.now(),
        recordings: recordings.map(({ surah, ayah, audio, updatedAt }) => ({
            surah, ayah, updatedAt, type: audio.type, size: audio.size,
        })),
    };
    const encodedManifest = new TextEncoder().encode(JSON.stringify(manifest));
    const totalBytes = recordings.reduce((sum, { audio }) => sum + audio.size, HEADER_BYTES + encodedManifest.length);
    if (encodedManifest.length > MAX_MANIFEST_BYTES || totalBytes > RECITATION_PACKAGE_MAX_BYTES) {
        throw new Error('Recording package is too large');
    }

    // Leave the audio in its original container so export does not re-encode it.
    // The manifest lists the byte lengths of the blobs that follow it.
    const header = new Uint8Array(HEADER_BYTES);
    header.set(MAGIC);
    new DataView(header.buffer).setUint32(MAGIC.length, encodedManifest.length);
    return new File(
        [header, encodedManifest, ...recordings.map(({ audio }) => audio)],
        `${recitationExportFileStem(name, language, recordings)}${RECITATION_PACKAGE_EXTENSION}`,
        { type: RECITATION_PACKAGE_MIME },
    );
}

export async function readRecitationPackage(file: Blob): Promise<RecitationImport> {
    if (file.size <= HEADER_BYTES || file.size > RECITATION_PACKAGE_MAX_BYTES) throw new Error('Invalid recording package size');
    const header = await file.slice(0, HEADER_BYTES).arrayBuffer();
    const magic = new Uint8Array(header, 0, MAGIC.length);
    if (!MAGIC.every((byte, index) => byte === magic[index])) throw new Error('Unknown recording package format');
    const manifestBytes = new DataView(header).getUint32(MAGIC.length);
    let offset = HEADER_BYTES + manifestBytes;
    if (!manifestBytes || manifestBytes > MAX_MANIFEST_BYTES || offset >= file.size) throw new Error('Invalid recording package manifest');

    const manifestEncoded = await file.slice(HEADER_BYTES, offset).arrayBuffer();
    const manifest = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(manifestEncoded)) as Partial<PackageManifest> | null;
    if (!manifest || !isRecitationAuthorId(manifest.authorId) || !validTimestamp(manifest.createdAt)
        || !Array.isArray(manifest.recordings) || manifest.recordings.length < 1 || manifest.recordings.length > 6236) {
        throw new Error('Invalid recording package manifest');
    }
    const authorName = validateReaderName(manifest.authorName);
    const verses = new Set<number>();
    const recordings = manifest.recordings.map(descriptor => {
        if (!descriptor || !Number.isSafeInteger(descriptor.size) || !validTimestamp(descriptor.updatedAt)
            || descriptor.size < 12 || descriptor.size > MAX_RECITATION_BYTES || offset + descriptor.size > file.size) {
            throw new Error('Invalid recording size or date');
        }
        const type = typeof descriptor.type === 'string' && recitationAudioType(descriptor.type);
        if (!type) throw new Error('Invalid recording audio type');
        const { surah, ayah, updatedAt } = descriptor;
        const ordinal = recitationOrdinal(surah, ayah);
        if (verses.has(ordinal)) throw new Error('Duplicate recording verse');
        verses.add(ordinal);
        const audio = file.slice(offset, offset + descriptor.size, type);
        offset += descriptor.size;
        return { surah, ayah, updatedAt, audio };
    });
    if (offset !== file.size) throw new Error('Invalid recording package length');

    // Validate a few container headers at a time even if the package has thousands of verses.
    for (let index = 0; index < recordings.length; index += 20) {
        const block = recordings.slice(index, index + 20);
        const results = await Promise.all(block.map(({ audio }) => matchesAudioContainer(audio)));
        if (results.includes(false)) throw new Error('Invalid recording audio format');
    }
    const preview = { authorName, verseCount: recordings.length };
    validated.set(preview, { authorId: manifest.authorId, authorName, createdAt: manifest.createdAt, recordings });
    return preview;
}

export function saveRecitationPackage(
    parsed: RecitationImport,
    destination?: { expectedReaderId: string | null; expectedSameNameElsewhere?: boolean; newName?: string },
): Promise<LocalReciter> {
    const source = validated.get(parsed);
    if (!source) return Promise.reject(new Error('Recording package has not been validated'));
    const name = destination?.newName === undefined ? source.authorName : validReaderName(destination.newName);
    if (!name) return Promise.reject(new Error('Invalid reader name'));
    const guard = destination && {
        expectedReaderId: destination.expectedReaderId,
        expectedSameNameElsewhere: destination.expectedSameNameElsewhere,
        uniqueName: destination.newName !== undefined,
    };
    return mergeImportedRecitations(source.authorId, name, source.createdAt, source.recordings, guard);
}

export function getRecitationPackageVerses(parsed: RecitationImport): RecitationVerse[] {
    return validated.get(parsed)?.recordings.map(({ surah, ayah }) => ({ surah, ayah })) ?? [];
}

export function listStoredVersesForRecitationPackage(parsed: RecitationImport): Promise<RecitationVerse[]> {
    const source = validated.get(parsed);
    if (!source) return Promise.reject(new Error('Recording package has not been validated'));
    return listImportedReciterRecitations(source.authorId, source.authorName);
}

export function inspectRecitationPackageTarget(parsed: RecitationImport) {
    const source = validated.get(parsed);
    if (!source) return Promise.reject(new Error('Recording package has not been validated'));
    return inspectImportedRecitationTarget(source.authorId, source.authorName);
}
