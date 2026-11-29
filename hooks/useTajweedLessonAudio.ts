import { useEffect, useRef, useState } from 'react';

// Verified stop on «دِينًا» in Al-Shatri's recording. The later reading also
// breaks before «فَمَنِ», so it is unsuitable for the joining demonstration.
const recording = 'https://verses.quran.com/Shatri/mp3/005003.mp3';
const stopStart = 46.55;
const stopEnd = 57.15;

type Playback = 'idle' | 'loading' | 'playing' | 'error';

export function useTajweedLessonAudio() {
    const context = useRef<AudioContext | null>(null);
    const buffer = useRef<AudioBuffer | null>(null);
    const active = useRef<(() => void) | null>(null);
    const [playback, setPlayback] = useState<Playback>('idle');

    useEffect(() => () => {
        active.current?.();
        void context.current?.close().catch(() => {});
        context.current = null;
        buffer.current = null;
    }, []);

    const stop = () => {
        active.current?.();
        setPlayback('idle');
    };

    const listen = () => {
        if (active.current) {
            stop();
            return;
        }
        setPlayback('loading');
        const request = new AbortController();
        let source: AudioBufferSourceNode | undefined;
        let timer: ReturnType<typeof setTimeout>;

        const cancel = () => {
            active.current = null;
            clearTimeout(timer);
            request.abort();
            if (source) {
                source.onended = null;
                source.stop();
                source.disconnect();
            }
        };
        const finish = (status: Playback) => {
            if (active.current !== cancel) return;
            cancel();
            setPlayback(status);
        };
        active.current = cancel;
        timer = setTimeout(() => finish('error'), 15000);

        void (async () => {
            const audio = context.current ??= new AudioContext();
            const decoded = buffer.current ?? fetch(recording, { signal: request.signal, cache: 'no-store' })
                .then(response => {
                    if (!response.ok) throw new Error('Recording unavailable');
                    return response.arrayBuffer();
                })
                .then(bytes => audio.decodeAudioData(bytes));
            const [, track] = await Promise.all([audio.resume(), decoded]);
            if (request.signal.aborted) return;
            if (track.duration < stopEnd) throw new Error('Incomplete recording');
            buffer.current = track;
            const clip = audio.createBufferSource();
            clip.buffer = track;
            clip.connect(audio.destination);
            clip.onended = () => finish('idle');
            clip.start(0, stopStart, stopEnd - stopStart);
            source = clip;
            clearTimeout(timer);
            setPlayback('playing');
        })().catch(() => finish('error'));
    };

    return { playback, listen, stop };
}
