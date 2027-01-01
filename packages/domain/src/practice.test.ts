import { describe, expect, it } from 'vitest';
import {
  addMeasurement,
  intonation,
  NEW_PRACTICE,
  summarizePractice,
  type PracticeState,
  type PracticeTarget,
} from './practice';
import { noteFrequency } from './tuning';

const C_SHARP_5 = 73;
const target: PracticeTarget = { note: C_SHARP_5, concertPitch: 440, tolerance: 10 };
const STEP_MS = 50;

const at = (cents: number, note = C_SHARP_5) => noteFrequency(note, 440) * 2 ** (cents / 1200);

/** Plays frequencies one after another, one measurement every 50 ms. */
function play(frequencies: readonly (number | undefined)[], from = NEW_PRACTICE, start = 0) {
  return frequencies.reduce<PracticeState>(
    (state, frequency, i) => addMeasurement(state, target, start + i * STEP_MS, frequency),
    from,
  );
}
const held = (cents: number, seconds: number) =>
  Array.from({ length: (seconds * 1000) / STEP_MS }, () => at(cents));

describe('intonation', () => {
  it('judges the whole cents shown to the player', () => {
    expect(intonation(10.4, 10)).toBe('inTune');
    expect(intonation(10.6, 10)).toBe('sharp');
    expect(intonation(-10.6, 10)).toBe('flat');
  });
});

describe('a practice round', () => {
  it('starts silent with nothing to summarise', () => {
    expect(NEW_PRACTICE.reading).toEqual({ kind: 'silent' });
    expect(summarizePractice(NEW_PRACTICE)).toBeUndefined();
  });

  it('shows how sharp the note is', () => {
    expect(play(held(20, 1)).reading).toEqual({
      kind: 'target',
      cents: expect.closeTo(20, 5) as number,
      intonation: 'sharp',
    });
  });

  it('summarises time in tune and the average deviation', () => {
    const summary = summarizePractice(play([...held(0, 2), ...held(20, 2)]));

    expect(summary?.playedMs).toBeGreaterThan(3500);
    expect(summary?.inTuneShare).toBeCloseTo(0.5, 1);
    expect(summary?.averageCents).toBeCloseTo(10, -1);
  });

  it('does not count the attack of a note', () => {
    const attack = [at(-45), at(-40), at(-35)];
    const summary = summarizePractice(play([...attack, ...held(0, 2)]));

    expect(summary?.inTuneShare).toBe(1);
    expect(summary?.averageCents).toBeCloseTo(0, 1);
  });

  it('names another note and leaves it out of the result', () => {
    const first = play(held(0, 1));
    const other = play(
      Array.from({ length: 20 }, () => at(0, 74)),
      first,
      1000,
    );

    expect(other.reading).toEqual({ kind: 'otherNote', note: 74 });
    // The smoothing takes two more measurements to notice the change.
    expect(other.playedMs - first.playedMs).toBeLessThanOrEqual(2 * STEP_MS);
  });

  it('ignores a single wrong measurement', () => {
    const state = play([...held(0, 1), at(0, 85), at(0)]);
    expect(state.reading).toMatchObject({ kind: 'target', intonation: 'inTune' });
  });

  it('bridges a missed measurement but not a pause', () => {
    const played = play(held(0, 1));
    expect(play([undefined], played, 1000).reading.kind).toBe('target');
    expect(play([undefined, undefined, undefined, undefined], played, 1000).reading.kind).toBe(
      'silent',
    );
  });

  it('does not count pauses between notes as playing', () => {
    const pause = Array.from({ length: 100 }, () => undefined);
    const summary = summarizePractice(play([...held(0, 1), ...pause, ...held(0, 1)]));
    expect(summary?.playedMs).toBeLessThan(2000);
  });
});
