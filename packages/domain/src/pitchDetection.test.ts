import { describe, expect, it } from 'vitest';
import { detectPitch } from './pitchDetection';
import { centsFromNote, FLUTE_HIGHEST_NOTE, FLUTE_LOWEST_NOTE, noteFrequency } from './tuning';

const SIZE = 4096;

/** Repeatable noise in −1…1. */
function noise(seed = 1) {
  let state = seed;
  return () => {
    state = (state * 16807) % 2147483647;
    return (state / 2147483647) * 2 - 1;
  };
}

interface Tone {
  level?: number;
  noiseLevel?: number;
  /** Relative strength of each partial, the fundamental first. */
  partials?: readonly number[];
}

function tone(
  frequency: number,
  sampleRate: number,
  { level = 0.1, noiseLevel = 0, partials = [1, 0.5, 0.25, 0.1] }: Tone = {},
): Float32Array {
  const random = noise();
  return Float32Array.from({ length: SIZE }, (_, i) => {
    const phase = (2 * Math.PI * frequency * i) / sampleRate;
    const sum = partials.reduce(
      (total, gain, n) => total + gain * Math.sin((n + 1) * phase + n),
      0,
    );
    return level * sum + noiseLevel * random();
  });
}

const notes = Array.from(
  { length: FLUTE_HIGHEST_NOTE - FLUTE_LOWEST_NOTE + 1 },
  (_, i) => FLUTE_LOWEST_NOTE + i,
);

/** The largest error over the flute's range, for notes in tune, sharp and flat. */
function worstError(sampleRate: number, options?: Tone): number {
  return Math.max(
    ...notes.flatMap((note) =>
      [-30, 0, 17].map((cents) => {
        const frequency = noteFrequency(note, 440) * 2 ** (cents / 1200);
        const detected = detectPitch(tone(frequency, sampleRate, options), sampleRate);
        return detected === undefined
          ? Infinity
          : Math.abs(centsFromNote(detected, note, 440) - cents);
      }),
    ),
  );
}

describe('detectPitch', () => {
  it.each([44100, 48000])('is within 1 cent over the whole flute range at %i Hz', (rate) => {
    expect(worstError(rate)).toBeLessThan(1);
  });

  it('finds the right octave when the second partial is stronger', () => {
    expect(worstError(48000, { partials: [0.6, 1, 0.3] })).toBeLessThan(2);
  });

  it('tolerates breath and room noise', () => {
    expect(worstError(48000, { noiseLevel: 0.04 })).toBeLessThan(3);
  });

  it('hears a quiet note', () => {
    expect(worstError(48000, { level: 0.008 })).toBeLessThan(1);
  });

  it('follows vibrato around the true pitch', () => {
    const rate = 48000;
    const depth = 15; // cents to either side, 5 times a second
    let phase = 0;
    const second = Float32Array.from({ length: rate }, (_, i) => {
      const cents = depth * Math.sin((2 * Math.PI * 5 * i) / rate);
      phase += (2 * Math.PI * noteFrequency(73, 440) * 2 ** (cents / 1200)) / rate;
      return 0.1 * (Math.sin(phase) + 0.4 * Math.sin(2 * phase));
    });
    const heard: number[] = [];
    for (let start = 0; start + SIZE <= rate; start += 2400) {
      const frequency = detectPitch(second.subarray(start, start + SIZE), rate);
      heard.push(frequency === undefined ? NaN : centsFromNote(frequency, 73, 440));
    }
    const average = heard.reduce((sum, cents) => sum + cents, 0) / heard.length;

    expect(Math.abs(average)).toBeLessThan(2);
    expect(Math.max(...heard.map(Math.abs))).toBeLessThan(depth + 1);
  });

  it('ignores a constant offset in the signal', () => {
    const shifted = tone(554.365, 48000).map((x) => x + 0.3);
    expect(detectPitch(shifted, 48000)).toBeCloseTo(554.4, 0);
  });

  it('hears nothing in silence, noise or an empty buffer', () => {
    const random = noise(7);
    expect(detectPitch(new Float32Array(SIZE), 48000)).toBeUndefined();
    expect(detectPitch(new Float32Array(SIZE).map(random), 48000)).toBeUndefined();
    expect(detectPitch([], 48000)).toBeUndefined();
  });

  it('ignores hum below the flute', () => {
    expect(detectPitch(tone(50, 48000, { partials: [1] }), 48000)).toBeUndefined();
  });
});
