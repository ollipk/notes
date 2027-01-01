import { spellPitchClass, type Key, type Tonic } from './key';
import { SEMITONES_PER_OCTAVE, semitonesUp } from './pitch';

/** A note of the equal-tempered scale as its MIDI number: 60 = C4 (middle C), 69 = A4. */
export type NoteNumber = number;

const A4: NoteNumber = 69;
const CENTS_PER_SEMITONE = 100;

/** The range of a concert (Böhm) flute, C4–C7. */
export const FLUTE_LOWEST_NOTE: NoteNumber = 60;
export const FLUTE_HIGHEST_NOTE: NoteNumber = 96;

/** Frequency of a note in Hz when A4 is `concertPitch` Hz. */
export function noteFrequency(note: NoteNumber, concertPitch: number): number {
  return concertPitch * 2 ** ((note - A4) / SEMITONES_PER_OCTAVE);
}

/** How far a frequency is from a note, in cents: positive = sharp, negative = flat. */
export function centsFromNote(frequency: number, note: NoteNumber, concertPitch: number): number {
  const octaves = Math.log2(frequency / noteFrequency(note, concertPitch));
  return octaves * SEMITONES_PER_OCTAVE * CENTS_PER_SEMITONE;
}

/** The equal-tempered note closest to a frequency. */
export function nearestNote(frequency: number, concertPitch: number): NoteNumber {
  return A4 + Math.round(SEMITONES_PER_OCTAVE * Math.log2(frequency / concertPitch));
}

/** Octave number in scientific pitch notation: C4 is middle C. */
export function noteOctave(note: NoteNumber): number {
  return Math.floor(note / SEMITONES_PER_OCTAVE) - 1;
}

const SHARP_KEY: Key = { tonic: { letter: 'C', accidental: 0 }, mode: 'major' };
const FLAT_KEY: Key = { tonic: { letter: 'B', accidental: -1 }, mode: 'major' };

/** The usual spelling of a note outside any key: C♯, E♭, F♯, G♯ and B♭. */
export function spellNote(note: NoteNumber): Tonic {
  const pitchClass = semitonesUp(0, note);
  const isFlat = pitchClass === 3 || pitchClass === 10;
  return spellPitchClass(pitchClass, isFlat ? FLAT_KEY : SHARP_KEY);
}
