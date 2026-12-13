import { useCallback, useEffect, useRef, useState } from 'react';
import type { RecordingState, SubtitleCue, TranscriptionEngine } from '../types/studio';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
  confidence: number;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: SpeechRecognitionResultLike;
  };
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: ((ev: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionLike;

function getSpeechRecognitionConstructor(): SpeechRecognitionConstructor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

interface UseSpeechDictationParams {
  enabled: boolean;
  engine: TranscriptionEngine;
  language: string;
  recordingState: RecordingState;
  getElapsedMs: () => number;
}

export function useSpeechDictation({
  enabled,
  engine,
  language,
  recordingState,
  getElapsedMs,
}: UseSpeechDictationParams) {
  const isSupported = getSpeechRecognitionConstructor() !== null;
  const [cues, setCues] = useState<SubtitleCue[]>([]);
  const [interimText, setInterimText] = useState<string>('');
  const [dictationError, setDictationError] = useState<string | null>(null);

  const cuesRef = useRef<SubtitleCue[]>([]);
  const interimRef = useRef<string>('');
  const utteranceStartMsRef = useRef<number | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const shouldBeListeningRef = useRef<boolean>(false);
  const getElapsedRef = useRef(getElapsedMs);

  useEffect(() => {
    getElapsedRef.current = getElapsedMs;
  }, [getElapsedMs]);

  const commitSegment = useCallback((rawText: string, endMsOverride?: number) => {
    const text = rawText.trim();
    if (!text) return;
    const nowMs = endMsOverride ?? getElapsedRef.current();
    const startMs = Math.max(
      0,
      Math.min(nowMs - 300, utteranceStartMsRef.current ?? Math.max(0, nowMs - 1600))
    );
    const endMs = Math.max(startMs + 450, nowMs);

    // Split overly long dictated blocks (> 11 words) so captions stay crisp
    const words = text.split(/\s+/);
    const newCues: SubtitleCue[] = [];
    if (words.length <= 11) {
      newCues.push({
        id: `dic-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        startMs,
        endMs,
        text,
      });
    } else {
      const chunksCount = Math.ceil(words.length / 9);
      const totalSpan = Math.max(600, endMs - startMs);
      for (let i = 0; i < chunksCount; i++) {
        const slice = words.slice(i * 9, (i + 1) * 9);
        const s = Math.round(startMs + (totalSpan * i) / chunksCount);
        const e = Math.round(startMs + (totalSpan * (i + 1)) / chunksCount);
        newCues.push({
          id: `dic-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 6)}`,
          startMs: s,
          endMs: Math.max(s + 400, e),
          text: slice.join(' '),
        });
      }
    }

    cuesRef.current = [...cuesRef.current, ...newCues];
    setCues(cuesRef.current);
    utteranceStartMsRef.current = null;
    interimRef.current = '';
    setInterimText('');
  }, []);

  const resetDictation = useCallback(() => {
    cuesRef.current = [];
    interimRef.current = '';
    utteranceStartMsRef.current = null;
    setCues([]);
    setInterimText('');
    setDictationError(null);
  }, []);

  const flushAndGetCues = useCallback(
    (finalElapsedMs?: number): SubtitleCue[] => {
      if (interimRef.current.trim()) {
        commitSegment(interimRef.current, finalElapsedMs);
      }
      const snapshot = [...cuesRef.current];
      return snapshot;
    },
    [commitSegment]
  );

  // Manage SpeechRecognition lifecycle synced with recordingState
  useEffect(() => {
    const active = enabled && engine === 'dictation' && recordingState === 'recording';
    shouldBeListeningRef.current = active;

    if (!active) {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.onend = null;
          recognitionRef.current.stop();
        } catch {
          // ignore
        }
        recognitionRef.current = null;
      }
      if (recordingState === 'paused' && interimRef.current.trim()) {
        commitSegment(interimRef.current);
      }
      return;
    }

    const SpeechRec = getSpeechRecognitionConstructor();
    if (!SpeechRec) {
      setDictationError(
        'El dictado directo requiere Google Chrome o Edge. Puedes usar IA Local (Whisper) en su lugar.'
      );
      return;
    }

    setDictationError(null);

    const startInstance = () => {
      if (!shouldBeListeningRef.current) return;
      const rec = new SpeechRec();
      rec.continuous = true;
      rec.interimResults = true;
      rec.lang = language;

      rec.onresult = (event) => {
        let currentInterim = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const result = event.results[i];
          const transcript = result[0]?.transcript ?? '';
          if (result.isFinal) {
            commitSegment(transcript);
          } else {
            if (utteranceStartMsRef.current === null && transcript.trim()) {
              utteranceStartMsRef.current = getElapsedRef.current();
            }
            currentInterim += transcript;
          }
        }
        interimRef.current = currentInterim.trim();
        setInterimText(interimRef.current);
      };

      rec.onerror = (ev) => {
        if (ev.error === 'not-allowed' || ev.error === 'service-not-allowed') {
          setDictationError(
            'Permiso de dictado denegado en el navegador. Activa el micrófono o usa IA Local Whisper.'
          );
          shouldBeListeningRef.current = false;
        } else if (ev.error === 'network') {
          setDictationError(
            'El dictado directo no está disponible en este Chromium/red; se usará IA Local Whisper al finalizar.'
          );
          shouldBeListeningRef.current = false;
        } else if (ev.error !== 'no-speech' && ev.error !== 'aborted') {
          setDictationError(`Dictado: ${ev.error}`);
        }
      };

      rec.onend = () => {
        if (interimRef.current.trim()) {
          commitSegment(interimRef.current);
        }
        if (shouldBeListeningRef.current) {
          setTimeout(() => {
            if (shouldBeListeningRef.current) {
              try {
                startInstance();
              } catch {
                // ignore restart race
              }
            }
          }, 150);
        }
      };

      recognitionRef.current = rec;
      try {
        rec.start();
      } catch {
        // ignore already started
      }
    };

    startInstance();

    return () => {
      shouldBeListeningRef.current = false;
      if (recognitionRef.current) {
        try {
          recognitionRef.current.onend = null;
          recognitionRef.current.stop();
        } catch {
          // ignore
        }
        recognitionRef.current = null;
      }
    };
  }, [commitSegment, enabled, engine, language, recordingState]);

  return {
    isSupported,
    cues,
    interimText,
    dictationError,
    resetDictation,
    flushAndGetCues,
  };
}
