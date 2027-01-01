import { detectPitch } from '@notes/domain';
import { MicrophoneUnavailable, type MicrophoneError, type PracticeAudio } from './types';

/** About 85 ms of sound at 48 kHz: long enough for accuracy, short enough to follow the player. */
const WINDOW_SIZE = 4096;
const INTERVAL_MS = 50;

const TONE_SECONDS = 3;
const TONE_LEVEL = 0.3;
const FADE_SECONDS = 0.05;
/** A soft flute-like sound. The upper partials make low notes audible on a phone speaker. */
const PARTIALS = [0, 1, 0.4, 0.15, 0.05];

// Calls made for speech change the pitch and level of a held note, so they are turned off.
const MICROPHONE: MediaStreamConstraints = {
  audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
};

const errorReason = (error: unknown): MicrophoneError => {
  const name = error instanceof Error ? error.name : '';
  if (name === 'NotAllowedError' || name === 'SecurityError') return 'denied';
  if (name === 'NotFoundError') return 'notFound';
  return 'failed';
};

// Browsers allow only a few audio contexts per page, so there is one, made on the first tap.
let shared: AudioContext | undefined;
function audioContext(): AudioContext {
  shared ??= new AudioContext();
  if (shared.state !== 'running') void shared.resume().catch(() => {});
  return shared;
}

export const practiceAudio: PracticeAudio = {
  async listen({ onPitch, onEnded }) {
    const devices = (navigator as Partial<Navigator>).mediaDevices;
    if (!devices || typeof AudioContext === 'undefined') {
      throw new MicrophoneUnavailable('unsupported');
    }
    let stream: MediaStream | undefined;
    try {
      // Before the permission question, while the tap still counts as a user gesture.
      const context = audioContext();
      stream = await devices.getUserMedia(MICROPHONE);
      const source = context.createMediaStreamSource(stream);
      const analyser = context.createAnalyser();
      analyser.fftSize = WINDOW_SIZE;
      source.connect(analyser);

      const samples = new Float32Array(WINDOW_SIZE);
      const timer = setInterval(() => {
        // Some phones suspend the context when the permission question or a call interrupts it.
        if (context.state !== 'running') void context.resume().catch(() => {});
        analyser.getFloatTimeDomainData(samples);
        onPitch(detectPitch(samples, context.sampleRate), performance.now());
      }, INTERVAL_MS);

      const tracks = stream.getTracks();
      const close = () => {
        clearInterval(timer);
        source.disconnect();
        for (const track of tracks) track.stop();
      };
      for (const track of tracks) {
        // Not fired by our own `stop()`.
        track.addEventListener('ended', () => {
          close();
          onEnded();
        });
      }
      return close;
    } catch (error) {
      for (const track of stream?.getTracks() ?? []) track.stop();
      throw new MicrophoneUnavailable(errorReason(error));
    }
  },

  playTone(frequency, onEnded) {
    const context = audioContext();
    const oscillator = context.createOscillator();
    oscillator.setPeriodicWave(
      context.createPeriodicWave(new Float32Array(PARTIALS.length), new Float32Array(PARTIALS)),
    );
    oscillator.frequency.value = frequency;
    const volume = context.createGain();
    const start = context.currentTime;
    const end = start + TONE_SECONDS;
    volume.gain.setValueAtTime(0, start);
    volume.gain.linearRampToValueAtTime(TONE_LEVEL, start + FADE_SECONDS);
    volume.gain.setValueAtTime(TONE_LEVEL, end - FADE_SECONDS);
    volume.gain.linearRampToValueAtTime(0, end);
    oscillator.connect(volume).connect(context.destination);
    oscillator.onended = () => {
      volume.disconnect();
      onEnded();
    };
    oscillator.start(start);
    oscillator.stop(end);

    return () => {
      const now = context.currentTime;
      volume.gain.cancelScheduledValues(now);
      volume.gain.setTargetAtTime(0, now, FADE_SECONDS / 4);
      oscillator.stop(now + FADE_SECONDS);
    };
  },
};
