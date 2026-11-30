import { useEffect, useRef, useState } from 'react';
import type { LessonPassage } from '../i18n/tajweedLessonTypes';

function shatriVerseUrl(verse: LessonPassage['verse']) {
    const file = verse.split(':').map(value => value.padStart(3, '0')).join('');
    return `https://verses.quran.com/Shatri/mp3/${file}.mp3`;
}

// Verified stop on «دِينًا» in Al-Shatri's recording. The later reading also
// breaks before «فَمَنِ», so it is unsuitable for the joining demonstration.
const recording = shatriVerseUrl('5:3');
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

export function useTajweedFullVerseAudio() {
    type Verse = LessonPassage['verse'];
    const active = useRef<{ verse: Verse; cancel: () => void } | null>(null);
    const [playback, setPlayback] = useState<{ verse: Verse; status: Exclude<Playback, 'idle'> } | null>(null);
    useEffect(() => () => active.current?.cancel(), []);

    function listen(verse: Verse) {
        const toggleOff = active.current?.verse === verse;
        active.current?.cancel();
        if (toggleOff) {
            setPlayback(null);
            return;
        }

        const audio = new Audio(shatriVerseUrl(verse));
        const timeout = setTimeout(() => finish('error'), 15000);
        function cancel() {
            active.current = null;
            clearTimeout(timeout);
            audio.onended = audio.onerror = audio.onplaying = null;
            audio.pause();
            audio.removeAttribute('src');
            audio.load();
        }
        function finish(status: 'idle' | 'error') {
            if (active.current?.cancel !== cancel) return;
            cancel();
            setPlayback(status === 'idle' ? null : { verse, status });
        }
        active.current = { verse, cancel };
        audio.onplaying = () => {
            if (active.current?.cancel !== cancel) return;
            clearTimeout(timeout);
            setPlayback({ verse, status: 'playing' });
        };
        audio.onended = () => finish('idle');
        audio.onerror = () => finish('error');
        setPlayback({ verse, status: 'loading' });
        void audio.play().catch(() => finish('error'));
    }

    return { playback, listen };
}
