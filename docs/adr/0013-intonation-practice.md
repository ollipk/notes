# 13. Intonation practice

Status: Accepted

Builds on [ADR 10](0010-chords-and-player-settings.md) (device settings) and
[ADR 11](0011-monorepo-shared-domain.md) (the domain package).

## Context

Some notes are hard to keep in tune. On a concert flute C♯5 is the usual example: it tends to play
sharp. A tuner shows the pitch of the moment, but not how a held note behaved overall, or which way
it drifted. Players asked for a place to practise single notes.

## Decision

- **One note at a time**, on its own page, `/#/practice`, linked from the home page header. The
  player picks a note in the concert flute's range (C4–C7), may listen to it, presses Start and
  holds it. Stop shows the share of time in tune, the average deviation and the time played.
- **Equal temperament**, with A4 at 440–443 Hz, as on an ordinary tuner. In tune means within ±5, ±10
  (default) or ±20 cents. The verdict uses the same whole cents that are shown.
- **Pitch detection is domain code** (`detectPitch` in `packages/domain/src/pitchDetection.ts`), with
  no dependency. It is the McLeod pitch method: the first strong peak of the normalised
  autocorrelation. At C7 a period is only about 23 samples, so the period is then measured over 2, 4,
  8, … periods. Tests require an error below 1 cent over the whole range for a clean tone.
- **Rounds are domain code** too (`practice.ts`). A median of five readings hides single errors. The
  first 200 ms of a note are shown but not counted, and other notes are named and left out.
- **The microphone** is opened with echo cancellation, noise suppression and automatic gain off,
  because they are made for speech and distort a held note.
  - It opens only on Start, and closes on Stop, on leaving the page and when the page is hidden.
  - Sound is analysed on the device. Nothing is recorded or sent.
- **The reference tone** is synthesised, so it needs no download. Measuring pauses while it sounds and
  for 300 ms after, so the app never measures itself.
- **Web Audio and the microphone** are used only in `apps/web/src/ui/audio/practiceAudio.ts`, behind
  the `PracticeAudio` interface. Component tests replace it.
- **Settings:** the note, concert pitch and tolerance are device settings. New fields get their
  defaults, so the stored version stays 1.
- **Note names** follow the language. Finnish uses "cis2" and "h1", with the international name beside
  it, because the rest of the app calls that note B, which is a different note in Finnish.

## Consequences

- No history is kept: a round's result disappears when the next one starts.
- The silence and clarity limits are set from synthetic tones. A real flute, phone microphone and
  room may need them adjusted.
- Other instruments need only another note range, if they stay within about 200–2400 Hz. Lower ones
  also need a wider search range.
- Possible next steps: approaching a note from its neighbours, playing against a drone, and history.
