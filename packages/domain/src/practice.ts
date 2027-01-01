import { centsFromNote, nearestNote, type NoteNumber } from './tuning';

/** What to aim for: one note, and how close counts as in tune. */
export interface PracticeTarget {
  note: NoteNumber;
  /** Frequency of A4 in Hz. */
  concertPitch: number;
  /** Cents to either side that still count as in tune. */
  tolerance: number;
}

export type Intonation = 'inTune' | 'sharp' | 'flat';

/** What the player is doing right now. */
export type PracticeReading =
  | { kind: 'silent' }
  | { kind: 'target'; cents: number; intonation: Intonation }
  | { kind: 'otherNote'; note: NoteNumber };

/** Running state of one practice round. Treat it as opaque; start from `NEW_PRACTICE`. */
export interface PracticeState {
  reading: PracticeReading;
  /** The latest detected frequencies, newest last. */
  recent: readonly number[];
  /** When the current unbroken stretch of the target note began, in ms. */
  targetSince: number | undefined;
  lastSoundAt: number | undefined;
  playedMs: number;
  inTuneMs: number;
  /** Cents weighted by time, for the average. */
  centsMs: number;
}

export interface PracticeSummary {
  /** Time on the target note, without attacks, in ms. */
  playedMs: number;
  /** Share of that time in tune, 0–1. */
  inTuneShare: number;
  /** Average deviation in cents: positive = sharp. */
  averageCents: number;
}

export const NEW_PRACTICE: PracticeState = {
  reading: { kind: 'silent' },
  recent: [],
  targetSince: undefined,
  lastSoundAt: undefined,
  playedMs: 0,
  inTuneMs: 0,
  centsMs: 0,
};

/** Detected frequencies the median is taken over, which hides single wrong readings. */
const SMOOTHING = 5;
/** The start of a note is unsteady on every flute, so it is shown but not counted. */
const ATTACK_MS = 200;
/** A shorter break is a missed reading, not the end of the note. */
const MAX_GAP_MS = 150;
/** Less than this is too little to summarise. */
const MIN_PLAYED_MS = 500;

export function intonation(cents: number, tolerance: number): Intonation {
  // Judged as shown, in whole cents.
  const shown = Math.round(cents);
  if (Math.abs(shown) <= tolerance) return 'inTune';
  return shown > 0 ? 'sharp' : 'flat';
}

const median = (values: readonly number[]): number =>
  [...values].sort((a, b) => a - b)[values.length >> 1] ?? NaN;

/** The state after one more measurement; `frequency` is `undefined` when no note was heard. */
export function addMeasurement(
  state: PracticeState,
  target: PracticeTarget,
  time: number,
  frequency: number | undefined,
): PracticeState {
  const gap = state.lastSoundAt === undefined ? Infinity : time - state.lastSoundAt;
  const broken = gap > MAX_GAP_MS;
  if (frequency === undefined) {
    return broken
      ? { ...state, reading: { kind: 'silent' }, recent: [], targetSince: undefined }
      : state;
  }

  const recent = [...(broken ? [] : state.recent), frequency].slice(-SMOOTHING);
  const pitch = median(recent);
  const heard = nearestNote(pitch, target.concertPitch);
  if (heard !== target.note) {
    return {
      ...state,
      reading: { kind: 'otherNote', note: heard },
      recent,
      targetSince: undefined,
      lastSoundAt: time,
    };
  }

  const cents = centsFromNote(pitch, target.note, target.concertPitch);
  const verdict = intonation(cents, target.tolerance);
  const targetSince = broken ? time : (state.targetSince ?? time);
  const counted = time - targetSince > ATTACK_MS ? gap : 0;
  return {
    reading: { kind: 'target', cents, intonation: verdict },
    recent,
    targetSince,
    lastSoundAt: time,
    playedMs: state.playedMs + counted,
    inTuneMs: state.inTuneMs + (verdict === 'inTune' ? counted : 0),
    centsMs: state.centsMs + cents * counted,
  };
}

/** The round's result, or `undefined` if the target note was hardly played. */
export function summarizePractice(state: PracticeState): PracticeSummary | undefined {
  const { playedMs, inTuneMs, centsMs } = state;
  if (playedMs < MIN_PLAYED_MS) return undefined;
  return { playedMs, inTuneShare: inTuneMs / playedMs, averageCents: centsMs / playedMs };
}
