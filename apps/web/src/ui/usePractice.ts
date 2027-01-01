import { useEffect, useRef, useState } from 'react';
import {
  addMeasurement,
  NEW_PRACTICE,
  noteFrequency,
  summarizePractice,
  type PracticeReading,
  type PracticeState,
  type PracticeSummary,
  type PracticeTarget,
} from '@notes/domain';
import { practiceAudio } from './audio/practiceAudio';
import { MicrophoneUnavailable, type MicrophoneError } from './audio/types';

/** Measuring resumes this long after the reference tone, when the room has gone quiet. */
const ECHO_MS = 300;

const SILENT: PracticeReading = NEW_PRACTICE.reading;

/** A finished round, with the target it was played against. */
export interface PracticeResult {
  target: PracticeTarget;
  /** `undefined` if the note was hardly heard. */
  summary: PracticeSummary | undefined;
}

/**
 * One practice round at a time: the microphone, the reference tone and the running result. The
 * microphone closes when the round ends, the page is left or the app goes to the background.
 * Changing the target during a round starts counting afresh.
 */
export function usePractice(target: PracticeTarget) {
  const [status, setStatus] = useState<'idle' | 'starting' | 'listening'>('idle');
  const [tonePlaying, setTonePlaying] = useState(false);
  const [reading, setReading] = useState<PracticeReading>(SILENT);
  const [error, setError] = useState<MicrophoneError>();
  const [result, setResult] = useState<PracticeResult>();

  const targetRef = useRef(target);
  const round = useRef<PracticeState>(NEW_PRACTICE);
  const closeMicrophone = useRef<(() => void) | undefined>(undefined);
  const stopTone = useRef<(() => void) | undefined>(undefined);
  const mutedUntil = useRef(0);
  /** Changes when a start is cancelled, so a microphone that opens late is closed at once. */
  const attempt = useRef(0);

  const { note, concertPitch, tolerance } = target;
  useEffect(() => {
    targetRef.current = { note, concertPitch, tolerance };
    round.current = NEW_PRACTICE;
    return () => stopTone.current?.();
  }, [note, concertPitch, tolerance]);

  const stop = () => {
    attempt.current += 1;
    if (closeMicrophone.current) {
      closeMicrophone.current();
      closeMicrophone.current = undefined;
      setResult({ target: targetRef.current, summary: summarizePractice(round.current) });
    }
    setReading(SILENT);
    setStatus('idle');
  };

  const stopRef = useRef(stop);
  useEffect(() => {
    stopRef.current = stop;
  });
  useEffect(() => {
    const onVisibilityChange = () => {
      if (document.visibilityState !== 'hidden') return;
      stopTone.current?.();
      // The permission question can hide the page on some phones; keep waiting for the answer.
      if (closeMicrophone.current) stopRef.current();
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange);
      attempt.current += 1;
      closeMicrophone.current?.();
      closeMicrophone.current = undefined;
      stopTone.current?.();
    };
  }, []);

  const start = async () => {
    const current = ++attempt.current;
    round.current = NEW_PRACTICE;
    setError(undefined);
    setResult(undefined);
    setStatus('starting');
    try {
      const close = await practiceAudio.listen({
        onPitch: (frequency, time) => {
          const muted = stopTone.current !== undefined || time < mutedUntil.current;
          const next = addMeasurement(
            round.current,
            targetRef.current,
            time,
            muted ? undefined : frequency,
          );
          round.current = next;
          setReading(next.reading);
        },
        onEnded: () => stopRef.current(),
      });
      if (attempt.current !== current) {
        close();
        return;
      }
      closeMicrophone.current = close;
      setStatus('listening');
    } catch (cause) {
      if (attempt.current !== current) return;
      setError(cause instanceof MicrophoneUnavailable ? cause.reason : 'failed');
      setStatus('idle');
    }
  };

  const playTone = () => {
    if (stopTone.current) return;
    setTonePlaying(true);
    stopTone.current = practiceAudio.playTone(noteFrequency(note, concertPitch), () => {
      stopTone.current = undefined;
      mutedUntil.current = performance.now() + ECHO_MS;
      setTonePlaying(false);
    });
  };

  return {
    status,
    reading,
    error,
    result,
    tonePlaying,
    start: () => void start(),
    stop,
    playTone,
    stopTone: () => stopTone.current?.(),
  };
}
