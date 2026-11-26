import { Capacitor, registerPlugin } from '@capacitor/core';
import type { PluginListenerHandle } from '@capacitor/core';

export const AYAH_RECORDING_LIMIT_MS = 15 * 60 * 1000;
const AUDIO_BIT_RATE = 64_000;
const INPUT_NOISE_FLOOR = 0.015;
const MIME_TYPES = ['audio/mp4;codecs=mp4a.40.2', 'audio/webm;codecs=opus', 'audio/ogg;codecs=opus', 'audio/mp4'];
let recordingSequence = 0;

type RecordingErrorCode = 'permission' | 'unavailable' | 'interrupted' | 'failed';

export class AyahVoiceRecordingError extends Error {
    constructor(public readonly code: RecordingErrorCode) {
        super(code);
    }
}

interface Recording {
    stop(): Promise<Blob>;
    cancel(): void;
    getInputLevel(): Promise<number>;
}

const nativeRecorder = registerPlugin<{
    start(options: { id: string }): Promise<void>;
    stop(options: { id: string }): Promise<{ audio: string; mimeType: string }>;
    cancel(options: { id: string }): Promise<void>;
    getInputLevel(options: { id: string }): Promise<{ level: number }>;
    addListener(event: 'interrupted', listener: (event: { id: string }) => void): Promise<PluginListenerHandle>;
}>('AyahVoiceRecorder');

function checkAborted(signal: AbortSignal) {
    if (signal.aborted) throw new DOMException('Recording cancelled', 'AbortError');
}

function bridgeError(error: unknown): AyahVoiceRecordingError {
    const code = (error as { code?: string })?.code;
    if (code === 'MIC_PERMISSION') return new AyahVoiceRecordingError('permission');
    if (code === 'MIC_UNAVAILABLE') return new AyahVoiceRecordingError('unavailable');
    if (code === 'RECORDING_INTERRUPTED') return new AyahVoiceRecordingError('interrupted');
    return new AyahVoiceRecordingError('failed');
}

function normalizeInputLevel(peak: number): number {
    return Number.isFinite(peak) && peak >= INPUT_NOISE_FLOOR ? Math.min(1, peak) : 0;
}

async function startNativeRecording(signal: AbortSignal, onInterrupted: () => void): Promise<Recording> {
    const options = { id: `${Date.now()}-${++recordingSequence}` };
    let listener: PluginListenerHandle | undefined;
    let started = false;
    let measuring = false;
    const dispose = () => {
        measuring = false;
        signal.removeEventListener('abort', cancel);
        void listener?.remove().catch(() => {});
        listener = undefined;
    };
    const cancel = () => {
        if (started) void nativeRecorder.cancel(options).catch(() => {});
        dispose();
    };
    signal.addEventListener('abort', cancel, { once: true });
    try {
        listener = await nativeRecorder.addListener('interrupted', event => {
            if (event.id === options.id) {
                measuring = false;
                onInterrupted();
            }
        });
        checkAborted(signal);
        started = true;
        await nativeRecorder.start(options);
        checkAborted(signal);
        measuring = true;
    } catch (error) {
        dispose();
        checkAborted(signal);
        throw bridgeError(error);
    }

    return {
        async stop() {
            measuring = false;
            try {
                const { audio, mimeType } = await nativeRecorder.stop(options);
                checkAborted(signal);
                const decoded = atob(audio);
                if (!decoded.length) throw new AyahVoiceRecordingError('failed');
                const bytes = new Uint8Array(decoded.length);
                for (let index = 0; index < decoded.length; index++) bytes[index] = decoded.charCodeAt(index);
                return new Blob([bytes], { type: mimeType });
            } catch (error) {
                checkAborted(signal);
                throw bridgeError(error);
            } finally {
                dispose();
            }
        },
        cancel,
        async getInputLevel() {
            if (!measuring || signal.aborted) return 0;
            try {
                const { level } = await nativeRecorder.getInputLevel(options);
                return measuring && !signal.aborted ? normalizeInputLevel(level) : 0;
            } catch {
                measuring = false;
                return 0;
            }
        },
    };
}

function createWebInputMeter(stream: MediaStream) {
    if (typeof AudioContext !== 'function') return undefined;
    let context: AudioContext | undefined;
    const close = () => {
        if (context && context.state !== 'closed') void context.close().catch(() => {});
        context = undefined;
    };
    try {
        context = new AudioContext();
        const analyser = context.createAnalyser();
        analyser.fftSize = 1024;
        const samples = new Float32Array(analyser.fftSize);
        const silentOutput = context.createGain();
        silentOutput.gain.value = 0;
        context.createMediaStreamSource(stream).connect(analyser);
        analyser.connect(silentOutput);
        silentOutput.connect(context.destination);
        if (context.state === 'suspended') void context.resume().catch(() => {});
        return {
            read() {
                if (context?.state !== 'running') return 0;
                try {
                    analyser.getFloatTimeDomainData(samples);
                } catch {
                    close();
                    return 0;
                }
                let peak = 0;
                for (const sample of samples) peak = Math.max(peak, Math.abs(sample));
                return normalizeInputLevel(peak);
            },
            close,
        };
    } catch {
        close();
        return undefined;
    }
}

async function startWebRecording(signal: AbortSignal, onInterrupted: () => void): Promise<Recording> {
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
        throw new AyahVoiceRecordingError('unavailable');
    }

    let stream: MediaStream;
    try {
        stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1 } });
    } catch (error) {
        checkAborted(signal);
        const name = (error as DOMException)?.name;
        if (name === 'NotAllowedError' || name === 'SecurityError') throw new AyahVoiceRecordingError('permission');
        if (name === 'NotFoundError') throw new AyahVoiceRecordingError('unavailable');
        throw new AyahVoiceRecordingError('failed');
    }

    const release = () => stream.getTracks().forEach(track => track.stop());
    let recorder: MediaRecorder;
    try {
        checkAborted(signal);
        const mimeType = MIME_TYPES.find(type => MediaRecorder.isTypeSupported(type));
        recorder = new MediaRecorder(stream, { audioBitsPerSecond: AUDIO_BIT_RATE, ...(mimeType && { mimeType }) });
    } catch (error) {
        release();
        checkAborted(signal);
        throw new AyahVoiceRecordingError('unavailable');
    }

    const chunks: Blob[] = [];
    let stopRequested = false;
    let cancelled = false;
    let disposed = false;
    const meter = createWebInputMeter(stream);
    let resolveRecording!: (audio: Blob) => void;
    let rejectRecording!: (error: AyahVoiceRecordingError) => void;
    const completion = new Promise<Blob>((resolve, reject) => {
        resolveRecording = resolve;
        rejectRecording = reject;
    });
    // An interruption can precede the user's stop action.
    void completion.catch(() => {});

    const dispose = () => {
        if (disposed) return;
        disposed = true;
        signal.removeEventListener('abort', cancel);
        meter?.close();
        release();
    };
    const cancel = () => {
        cancelled = true;
        try {
            if (recorder.state !== 'inactive') recorder.stop();
        } catch { /* Tracks still have to be released. */ }
        dispose();
        rejectRecording(new AyahVoiceRecordingError('interrupted'));
    };

    recorder.ondataavailable = event => {
        if (!cancelled && event.data.size) chunks.push(event.data);
    };
    recorder.onstop = () => {
        dispose();
        if (cancelled) return;
        if (!stopRequested) {
            rejectRecording(new AyahVoiceRecordingError('interrupted'));
            onInterrupted();
            return;
        }
        const type = (recorder.mimeType || chunks[0]?.type || '').split(';')[0];
        const audio = new Blob(chunks, { type });
        if (audio.size && type) resolveRecording(audio);
        else rejectRecording(new AyahVoiceRecordingError('failed'));
    };
    recorder.onerror = () => {
        cancel();
        if (!stopRequested) onInterrupted();
    };

    try {
        recorder.start();
    } catch {
        cancel();
        throw new AyahVoiceRecordingError('failed');
    }
    signal.addEventListener('abort', cancel, { once: true });

    return {
        stop() {
            if (recorder.state !== 'inactive') {
                stopRequested = true;
                try { recorder.stop(); } catch { cancel(); }
            }
            return completion;
        },
        cancel,
        async getInputLevel() {
            if (disposed || signal.aborted || stopRequested || recorder.state !== 'recording') return 0;
            return meter?.read() ?? 0;
        },
    };
}

export function startAyahVoiceRecording(signal: AbortSignal, onInterrupted: () => void): Promise<Recording> {
    checkAborted(signal);
    return Capacitor.getPlatform() === 'android'
        ? startNativeRecording(signal, onInterrupted)
        : startWebRecording(signal, onInterrupted);
}
