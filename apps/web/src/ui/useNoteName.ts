import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { noteOctave, semitonesUp, spellNote, type NoteNumber } from '@notes/domain';
import { tonicName } from './useKeyName';

/** Locale keys of the twelve notes, from C up. */
const NOTE_KEYS = [
  'c',
  'cSharp',
  'd',
  'eFlat',
  'e',
  'f',
  'fSharp',
  'g',
  'gSharp',
  'a',
  'bFlat',
  'b',
] as const;

/** The one-lined octave (c1 in Finnish) is octave 4 in scientific notation. */
const LINED_OCTAVE_OFFSET = 3;

/**
 * Names a note with its octave the way players say it in the current language: "C♯5" in English,
 * "cis2" in Finnish. `full` adds the international name where it differs: "cis2 (C♯5)".
 */
export function useNoteName(): {
  short: (note: NoteNumber) => string;
  full: (note: NoteNumber) => string;
} {
  const { t } = useTranslation();
  const international = (note: NoteNumber) => `${tonicName(spellNote(note))}${noteOctave(note)}`;
  const short = useCallback(
    (note: NoteNumber) =>
      t(`practice.noteName.${NOTE_KEYS[semitonesUp(0, note)] ?? 'c'}`, {
        octave: noteOctave(note),
        linedOctave: noteOctave(note) - LINED_OCTAVE_OFFSET,
      }),
    [t],
  );
  return {
    short,
    full: (note) =>
      t('practice.fullNoteName', { name: short(note), international: international(note) }),
  };
}
