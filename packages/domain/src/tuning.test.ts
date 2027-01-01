import { describe, expect, it } from 'vitest';
import { centsFromNote, nearestNote, noteFrequency, noteOctave, spellNote } from './tuning';

describe('noteFrequency', () => {
  it.each([
    [69, 440, 440],
    [60, 440, 261.626],
    [73, 440, 554.365],
    [96, 440, 2093.005],
    [69, 442, 442],
  ])('note %i with A = %i Hz is %f Hz', (note, concertPitch, expected) => {
    expect(noteFrequency(note, concertPitch)).toBeCloseTo(expected, 2);
  });
});

describe('centsFromNote', () => {
  it('is positive when sharp and negative when flat', () => {
    expect(centsFromNote(442, 69, 440)).toBeCloseTo(7.85, 2);
    expect(centsFromNote(438, 69, 440)).toBeCloseTo(-7.89, 2);
  });

  it('follows the concert pitch', () => {
    expect(centsFromNote(442, 69, 442)).toBeCloseTo(0);
  });
});

describe('nearestNote', () => {
  it('finds the closest note', () => {
    expect(nearestNote(560, 440)).toBe(73);
    expect(nearestNote(590, 440)).toBe(74);
  });
});

describe('note names', () => {
  it.each([
    [60, 'C', 0, 4],
    [71, 'B', 0, 4],
    [73, 'C', 1, 5],
    [75, 'E', -1, 5],
    [82, 'B', -1, 5],
    [96, 'C', 0, 7],
  ])('spells note %i as %s, accidental %i, octave %i', (note, letter, accidental, octave) => {
    expect(spellNote(note)).toEqual({ letter, accidental });
    expect(noteOctave(note)).toBe(octave);
  });
});
