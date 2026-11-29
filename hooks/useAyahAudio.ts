import { useState, useRef, useCallback, useEffect } from 'react';
import { buildAudioUrl } from '../services/reciterService';
import { getRecitationAudio, isLocalReciter } from '../services/personalRecitations';
import { getAyahFromGlobalNumber } from '../utils/quranUtils';
import { cacheAudioBlob, getAudioBlob } from '../services/audioCacheService';
import { softenAudioEdges } from '../services/audioEdgeSmoothing';
import { Capacitor } from '@capacitor/core';
import { BufferedVerseAudio, prepareBufferedVerse, preparePitchPreservedVerse, primeVerseOutput } from '../services/bufferedVerseAudio';
type VerseAudio = HTMLAudioElement | BufferedVerseAudio;


export interface PlayerSettings {
    startGlobalAyah: number;
    endGlobalAyah: number;
    reciterId: string;
    groupRepetitions: number; // -1 for infinity
    ayahRepetitions: number;  // -1 for infinity
    playbackRate: number;
}

export interface UseAyahAudioProps {
    onAudioError?: (msg: string) => void;
    onMissingRecording?: (globalAyahNumber: number) => void;
}

type AudioSource =
    | { key: string; url: string; kind: 'remote' }
    | { key: string; readerId: string; surah: number; ayah: number; kind: 'local' };

function getAudioSource(reciterId: string, globalAyahNumber: number): AudioSource | null {
    if (isLocalReciter(reciterId)) {
        const verse = getAyahFromGlobalNumber(globalAyahNumber);
        return verse ? {
            key: JSON.stringify([reciterId, globalAyahNumber]),
            readerId: reciterId,
            surah: verse.surahNumber,
            ayah: verse.ayahNumber,
            kind: 'local',
        } : null;
    }
    const url = buildAudioUrl(reciterId, globalAyahNumber);
    return url ? { key: url, url, kind: 'remote' } : null;
}

// Preloading preserves duration; edge and signal-onset envelopes are applied in memory.
interface PreparedAudio {
    audio: VerseAudio;
    objectUrl?: string;
    fromNetwork: boolean;
    disconnect?: () => void;
}
interface PendingAudio {
    key: string;
    playbackRate: number;
    cancelled: boolean;
    controller: AbortController;
    prepared?: PreparedAudio;
    promise: Promise<PreparedAudio | null>;
}
function disposeAudio(prepared?: PreparedAudio | null) {
    if (!prepared) return;
    const { audio, objectUrl } = prepared;
    audio.onended = null;
    audio.onerror = null;
    audio.onplaying = null;
    audio.pause();
    audio.removeAttribute('src');
    audio.load();
    prepared.disconnect?.();
    if (objectUrl) URL.revokeObjectURL(objectUrl);
}
function cancelPreparation(pending: PendingAudio | null) {
    if (!pending) return;
    pending.cancelled = true;
    pending.controller.abort();
    disposeAudio(pending.prepared);
}
function prepareAudio(source: AudioSource, playbackRate: number): PendingAudio {
    const pending: PendingAudio = {
        key: source.key, playbackRate, cancelled: false, controller: new AbortController(), promise: Promise.resolve(null),
    };
    pending.promise = (async () => {
        const storedBlob = source.kind === 'local'
            ? await getRecitationAudio(source.readerId, source.surah, source.ayah)
            : await getAudioBlob(source.url).catch(() => null);
        if (pending.cancelled || (source.kind === 'local' && !storedBlob)) return null;
        let blob = storedBlob;
        const fromNetwork = source.kind === 'remote' && !storedBlob;
        // Process decoded samples, not timeupdate events/timers, so the 3 ms
        // envelope is accurate and remains present after pause/resume/repeat.
        // Keep only current + next prepared audio; never replace the raw cache.
        const timeout = setTimeout(() => pending.controller.abort(), 12000);
        try {
            if (!blob && source.kind === 'remote') {
                const response = await fetch(source.url, { signal: pending.controller.signal, mode: 'cors' });
                if (!response.ok) throw new Error(`Audio download failed: ${response.status}`);
                blob = await response.blob();
            }
            if (blob) blob = await softenAudioEdges(blob, pending.controller.signal);
        } catch (error) {
            if (pending.cancelled) return null;
            // If decoding/CORS is unavailable, retain ordinary playback rather
            // than leaving a reading session silent. Original cache stays intact.
            console.warn('[useAyahAudio] Edge smoothing unavailable; using original audio', error);
        } finally {
            clearTimeout(timeout);
        }
        if (pending.cancelled) return null;
        if (blob && Capacitor.isNativePlatform()) {
            try {
                if (playbackRate !== 1) {
                    const media = preparePitchPreservedVerse(blob);
                    pending.prepared = { ...media, fromNetwork };
                    return pending.prepared;
                }
                const audio = await prepareBufferedVerse(blob);
                if (pending.cancelled) { audio.removeAttribute('src'); return null; }
                pending.prepared = { audio, fromNetwork };
                return pending.prepared;
            } catch { /* Retain ordinary playback if Web Audio decoding fails. */ }
        }
        const objectUrl = blob ? URL.createObjectURL(blob) : undefined;
        const audio = new Audio(objectUrl ?? (source.kind === 'remote' ? source.url : undefined));
        pending.prepared = { audio, objectUrl, fromNetwork };
        audio.preservesPitch = true;
        audio.preload = 'auto';
        audio.load();
        return pending.prepared;
    })();
    return pending;
}

export function useAyahAudio({ onAudioError, onMissingRecording }: UseAyahAudioProps = {}) {
  const audioRef = useRef<VerseAudio | null>(null);
  const currentAudioRef = useRef<PreparedAudio | null>(null);
  const preloadRef = useRef<PendingAudio | null>(null);
  const loadingRef = useRef<PendingAudio | null>(null);
  const requestRef = useRef(0);
  const sequenceRef = useRef(0);
  const pausedRef = useRef(false);
  const [isPlayingSeq, setIsPlayingSeq] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const isPlayingRef = useRef(false);
  const [currentGlobalAyah, setCurrentGlobalAyah] = useState<number | null>(null);
  
  // New Ref to handle live-updatable settings during a sequence
  const runtimeSettingsRef = useRef<PlayerSettings | null>(null);

  // مرجع لتتبع دالة الحل النشطة لوعد تشغيل الآية، حتى نتمكن من حلها يدوياً عند الإيقاف
  const activeResolveRef = useRef<(() => void) | null>(null);

  // Helper: show error message
  const showError = useCallback((msg: string) => {
    if (onAudioError) {
        onAudioError(msg);
    } else {
        window.dispatchEvent(new CustomEvent('showToast', { 
            detail: { message: msg, type: 'error' } 
        }));
    }
  }, [onAudioError]);

  // Helper: reset play state
  const resetPlayState = useCallback(() => {
    setIsPlayingSeq(false);
    isPlayingRef.current = false;
    setIsPaused(false);
  }, []);

  const clearPreload = useCallback(() => {
    cancelPreparation(preloadRef.current);
    preloadRef.current = null;
  }, []);

  const playAyahAudio = useCallback((
    globalAyahNumber: number,
    reciterID: string,
    playbackRate: number = 1.0,
    nextGlobalAyahNumber?: number,
    onPlaybackStart?: () => void,
  ): Promise<void> => {
    if (Capacitor.isNativePlatform()) {
        try { primeVerseOutput(); } catch { /* HTML audio remains available. */ }
    }
    const request = ++requestRef.current;
    activeResolveRef.current?.();
    cancelPreparation(loadingRef.current);
    loadingRef.current = null;
    disposeAudio(currentAudioRef.current);
    currentAudioRef.current = null;
    audioRef.current = null;

    return new Promise(resolve => {
      const finish = () => {
        if (activeResolveRef.current === finish) activeResolveRef.current = null;
        resolve();
      };
      activeResolveRef.current = finish;
      const source = getAudioSource(reciterID, globalAyahNumber);
      const nextSource = nextGlobalAyahNumber ? getAudioSource(reciterID, nextGlobalAyahNumber) : null;
      const fail = (error: unknown) => {
        if (request !== requestRef.current) return;
        console.warn('[useAyahAudio] Playback failed:', error);
        clearPreload();
        resetPlayState();
        showError(source?.kind === 'local'
          ? 'تعذّر تشغيل التسجيل.'
          : 'عذراً، تعذّر تشغيل التلاوة، تحقق من اتصالك بالإنترنت أو جرّب قارئاً آخر.');
        finish();
      };
      if (!source) {
        fail('Missing audio source');
        return;
      }

      const run = async () => {
        // The source key identifies both the reader and the verse. Reuse its preload
        // before doing another storage lookup.
        let pending = preloadRef.current;
        preloadRef.current = null;
        if (!pending || pending.key !== source.key || (pending.playbackRate === 1) !== (playbackRate === 1) || pending.prepared?.audio.error) {
          cancelPreparation(pending);
          pending = prepareAudio(source, playbackRate);
        }
        loadingRef.current = pending;
        const prepared = await pending.promise;
        if (loadingRef.current === pending) loadingRef.current = null;
        if (request !== requestRef.current) {
          disposeAudio(prepared);
          finish();
          return;
        }
        if (!prepared) {
          if (source.kind === 'local' && !pending.cancelled) {
            resetPlayState();
            onMissingRecording?.(globalAyahNumber);
          }
          finish();
          return;
        }
        const audio = prepared.audio;
        currentAudioRef.current = prepared;
        audioRef.current = audio;
        audio.playbackRate = playbackRate;
        audio.onended = () => {
          if (request !== requestRef.current) return;
          const hasDuration = Number.isFinite(audio.duration) && audio.duration > 0;
          // Some browser recordings omit duration metadata even after successful playback.
          if (hasDuration || (source.kind === 'local' && audio.currentTime > 0)) {
            finish();
          } else {
            fail('Invalid audio duration');
          }
        };
        audio.onerror = () => fail(audio.error);
        audio.onplaying = () => {
          if (request !== requestRef.current) return;
          audio.onplaying = null;
          onPlaybackStart?.();
          if (nextSource) {
            clearPreload();
            const next = prepareAudio(nextSource, runtimeSettingsRef.current?.playbackRate ?? playbackRate);
            preloadRef.current = next;
            void next.promise.catch(() => {
              if (preloadRef.current === next) clearPreload();
            });
          }
          if (source.kind === 'remote' && prepared.fromNetwork) void cacheAudioBlob(source.url).catch(() => {});
        };
        if (!pausedRef.current) {
          try {
            await audio.play();
          } catch (error) {
            // A deliberate pause/stop may reject an in-flight play request.
            if (request === requestRef.current && !pausedRef.current) fail(error);
          }
        }
      };
      void run().catch(fail);
    });
  }, [clearPreload, showError, resetPlayState, onMissingRecording]);

  const pauseAudio = useCallback(() => {
    pausedRef.current = true;
    audioRef.current?.pause();
    setIsPaused(true);
  }, []);

  const resumeAudio = useCallback(() => {
    pausedRef.current = false;
    if (audioRef.current?.paused) audioRef.current.play().catch(console.error);
    setIsPaused(false);
  }, []);

  const stopAudio = useCallback(() => {
    ++requestRef.current;
    ++sequenceRef.current;
    activeResolveRef.current?.();
    activeResolveRef.current = null;
    cancelPreparation(loadingRef.current);
    loadingRef.current = null;
    clearPreload();
    disposeAudio(currentAudioRef.current);
    currentAudioRef.current = null;
    audioRef.current = null;
    pausedRef.current = false;
    isPlayingRef.current = false;
    setIsPlayingSeq(false);
    setIsPaused(false);
    setCurrentGlobalAyah(null);
    runtimeSettingsRef.current = null;
  }, [clearPreload]);

  useEffect(() => () => {
    ++requestRef.current;
    ++sequenceRef.current;
    isPlayingRef.current = false;
    activeResolveRef.current?.();
    cancelPreparation(loadingRef.current);
    clearPreload();
    disposeAudio(currentAudioRef.current);
  }, [clearPreload]);

  const updateRuntimeSettings = useCallback((partialSettings: Partial<PlayerSettings>) => {
    if (runtimeSettingsRef.current) {
      // دمج الإعدادات الجديدة مع الحالية بدلاً من الاستبدال
      runtimeSettingsRef.current = { ...runtimeSettingsRef.current, ...partialSettings };
    }
  }, []);

  const playSequence = useCallback(async (
      settings: PlayerSettings,
      onAyahChange?: (globalNum: number) => void
  ) => {
    if (isPlayingRef.current) return;
    
    const sequence = ++sequenceRef.current;
    pausedRef.current = false;
    isPlayingRef.current = true;
    setIsPlayingSeq(true);
    setIsPaused(false);
    runtimeSettingsRef.current = settings;

    let groupRep = 0;
    while (isPlayingRef.current && sequence === sequenceRef.current) {
        // قراءة الإعدادات الحية في كل دورة
        const liveGroupSettings = runtimeSettingsRef.current || settings;
        if (liveGroupSettings.groupRepetitions !== -1 && groupRep >= liveGroupSettings.groupRepetitions) break;

        for (let current = settings.startGlobalAyah; isPlayingRef.current && sequence === sequenceRef.current && current <= liveGroupSettings.endGlobalAyah; current++) {
            let ayahRep = 0;
            while (isPlayingRef.current && sequence === sequenceRef.current) {
                // قراءة إعدادات التكرار الحية في كل تكرار
                const liveSettings = runtimeSettingsRef.current || settings;
                if (liveSettings.ayahRepetitions !== -1 && ayahRep >= liveSettings.ayahRepetitions) break;

                const isLocal = isLocalReciter(liveSettings.reciterId);
                const highlightAyah = () => {
                    setCurrentGlobalAyah(current);
                    onAyahChange?.(current);
                };
                if (!isLocal) highlightAyah();

                let nextAyah: number | undefined;
                if (liveSettings.ayahRepetitions === -1 || ayahRep + 1 < liveSettings.ayahRepetitions) {
                    nextAyah = current;
                } else if (current < liveSettings.endGlobalAyah) {
                    nextAyah = current + 1;
                } else {
                    if (liveSettings.groupRepetitions === -1 || groupRep + 1 < liveSettings.groupRepetitions) {
                        nextAyah = liveSettings.startGlobalAyah;
                    }
                }

                await playAyahAudio(
                    current, liveSettings.reciterId, liveSettings.playbackRate, nextAyah,
                    isLocal ? highlightAyah : undefined,
                );
                ayahRep++;
            }
        }
        groupRep++;
    }
    
    if (sequence !== sequenceRef.current) return;
    clearPreload();
    disposeAudio(currentAudioRef.current);
    currentAudioRef.current = null;
    audioRef.current = null;
    setIsPlayingSeq(false);
    isPlayingRef.current = false;
    setIsPaused(false);
    setCurrentGlobalAyah(null);
    runtimeSettingsRef.current = null;
  }, [playAyahAudio, clearPreload]);

  const preCacheAudio = useCallback(async (
      ayahGlobalNumbers: number[],
      reciterID: string,
      onProgress?: (percent: number, message?: string) => void
  ) => {
      // Use IndexedDB Blob Storage — works on mobile browsers
      const total = ayahGlobalNumbers.length;
      let completed = 0;

      for (const num of ayahGlobalNumbers) {
          const url = buildAudioUrl(reciterID, num);
          if (!url) {
              completed++;
              continue;
          }
          await cacheAudioBlob(url);
          completed++;

          // إبلاغ التقدم
          if (onProgress) {
              const percent = Math.round((completed / total) * 100);
              onProgress(percent, `${completed} / ${total}`);
          }
      }
  }, []);

  return { 
      playAyahAudio, 
      playSequence, 
      pauseAudio, 
      resumeAudio, 
      stopAudio, 
      updateRuntimeSettings,
      preCacheAudio, 
      isPlayingSeq, 
      isPaused,
      setIsPlayingSeq, 
      isPlayingRef, 
      currentGlobalAyah 
  };
}
