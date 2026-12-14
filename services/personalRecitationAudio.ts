import { Capacitor } from '@capacitor/core';
import { readOwnRecitations, recitationOrdinal, type RecitationRange } from './personalRecitations';
import { mergeAndroidRecitationAudio, type RecitationShareFile } from './personalRecitationSharing';

const WAV_SAMPLE_RATE = 24_000;
const WAV_HEADER_BYTES = 44;
const WAV_SAMPLE_BYTES = 2;
const MAX_WAV_BYTES = 128 * 1024 * 1024;
const MAX_SOURCE_BYTES = 256 * 1024 * 1024;

export class RecitationAudioError extends Error {
    constructor(readonly code: 'incomplete' | 'too_large' | 'unsupported') {
        super(code);
        this.name = 'RecitationAudioError';
    }
}

function makeWavHeader(sampleBytes: number): ArrayBuffer {
    const bytes = new ArrayBuffer(WAV_HEADER_BYTES);
    const view = new DataView(bytes);
    const text = new TextEncoder();
    const header = new Uint8Array(bytes);
    header.set(text.encode('RIFF'), 0);
    view.setUint32(4, WAV_HEADER_BYTES - 8 + sampleBytes, true);
    header.set(text.encode('WAVEfmt '), 8);
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true); // PCM
    view.setUint16(22, 1, true); // Mono
    view.setUint32(24, WAV_SAMPLE_RATE, true);
    view.setUint32(28, WAV_SAMPLE_RATE * WAV_SAMPLE_BYTES, true);
    view.setUint16(32, WAV_SAMPLE_BYTES, true);
    view.setUint16(34, WAV_SAMPLE_BYTES * 8, true);
    header.set(text.encode('data'), 36);
    view.setUint32(40, sampleBytes, true);
    return bytes;
}

async function decodeRecording(context: OfflineAudioContext, clip: Blob): Promise<AudioBuffer> {
    try {
        // Decoding through the same context resamples each recording to the WAV rate.
        return await context.decodeAudioData(await clip.arrayBuffer());
    } catch {
        throw new RecitationAudioError('unsupported');
    }
}

function encodeMonoSamples(buffer: AudioBuffer): Blob {
    const bytes = new ArrayBuffer(buffer.length * WAV_SAMPLE_BYTES);
    const samples = new DataView(bytes);
    const channels = Array.from({ length: buffer.numberOfChannels }, (_, channel) => buffer.getChannelData(channel));
    for (let frame = 0; frame < buffer.length; frame++) {
        let sum = 0;
        for (const channel of channels) sum += channel[frame];
        const sample = Math.max(-1, Math.min(1, sum / channels.length));
        const pcm = Math.round(sample * (sample < 0 ? 32768 : 32767));
        samples.setInt16(frame * WAV_SAMPLE_BYTES, pcm, true);
    }
    return new Blob([bytes]);
}

async function prepareWav(clips: Blob[], name: string): Promise<File> {
    if (typeof OfflineAudioContext !== 'function') throw new RecitationAudioError('unsupported');
    const context = new OfflineAudioContext(1, 1, WAV_SAMPLE_RATE);
    const parts: Blob[] = [];
    let sampleBytes = 0;
    for (const clip of clips) {
        // Keep only one decoded clip at a time and only retain its smaller PCM blob.
        const decoded = await decodeRecording(context, clip);
        sampleBytes += decoded.length * WAV_SAMPLE_BYTES;
        if (WAV_HEADER_BYTES + sampleBytes > MAX_WAV_BYTES) throw new RecitationAudioError('too_large');
        parts.push(encodeMonoSamples(decoded));
    }
    return new File([makeWavHeader(sampleBytes), ...parts], name, { type: 'audio/wav' });
}

export async function prepareRecitationAudio(range: RecitationRange, fileNameStem: string): Promise<RecitationShareFile> {
    const first = recitationOrdinal(range.startSurah, range.startAyah);
    const last = recitationOrdinal(range.endSurah, range.endAyah);
    const recordings = await readOwnRecitations(range);
    if (recordings.length !== last - first + 1 || !recordings.length || recordings.some(
        ({ surah, ayah }, index) => recitationOrdinal(surah, ayah) !== first + index,
    )) {
        throw new RecitationAudioError('incomplete');
    }

    const clips = recordings.map(({ audio }) => audio);
    if (clips.reduce((total, clip) => total + clip.size, 0) > MAX_SOURCE_BYTES) {
        throw new RecitationAudioError('too_large');
    }
    if (Capacitor.getPlatform() === 'android' && clips.every(clip => clip.type === 'audio/mp4')) {
        try {
            return await mergeAndroidRecitationAudio(clips, `${fileNameStem}.m4a`);
        } catch (error) {
            if ((error as { code?: string } | null)?.code !== 'RECITATION_INCOMPATIBLE') throw error;
        }
    }
    return prepareWav(clips, `${fileNameStem}.wav`);
}
