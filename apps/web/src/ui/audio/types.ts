/** Why the microphone could not be opened. */
export type MicrophoneError = 'unsupported' | 'denied' | 'notFound' | 'failed';

export interface ListenOptions {
  /** Called about 20 times a second with the heard frequency in Hz; `undefined` = no note. */
  onPitch: (frequency: number | undefined, timeMs: number) => void;
  /** Called if the microphone goes away on its own, e.g. it is unplugged or permission is withdrawn. */
  onEnded: () => void;
}

/**
 * Microphone and reference tone for the practice page (ADR 13). Call both from a user gesture, or
 * the browser keeps the sound off. Sound is analysed on the device and never stored or sent.
 */
export interface PracticeAudio {
  /** Opens the microphone. Resolves to a function that closes it; rejects with the reason. */
  listen: (options: ListenOptions) => Promise<() => void>;
  /** Plays a steady tone. Returns a function that stops it; `onEnded` is called once, either way. */
  playTone: (frequency: number, onEnded: () => void) => () => void;
}

export class MicrophoneUnavailable extends Error {
  readonly reason: MicrophoneError;

  constructor(reason: MicrophoneError) {
    super(`Microphone unavailable: ${reason}`);
    this.reason = reason;
  }
}
