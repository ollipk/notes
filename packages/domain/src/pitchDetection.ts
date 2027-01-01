/** Searched range in Hz: a flute's C4–C7 with a margin on both sides. */
const MIN_FREQUENCY = 200;
const MAX_FREQUENCY = 2400;

/** Quieter than this (root mean square, full scale = 1) is silence. */
const SILENCE_LEVEL = 0.003;

/** How periodic the sound must be, 0–1. Room noise and breath stay well below. */
const MIN_CLARITY = 0.8;

/** The first peak this close to the highest one is the period, not a multiple of it. */
const PEAK_RATIO = 0.9;

interface Peak {
  lag: number;
  value: number;
}

/**
 * The frequency of a single sustained note in Hz, or `undefined` for silence and noise.
 *
 * Uses the McLeod pitch method: the normalised autocorrelation peaks where the sound repeats. A high
 * note's period is only about 20 samples, too few for cents accuracy, so the period is then measured
 * over ever more periods. Give it at least 2048 samples.
 */
export function detectPitch(samples: ArrayLike<number>, sampleRate: number): number | undefined {
  const sound = withoutOffset(samples);
  const level = Math.sqrt(sound.reduce((sum, x) => sum + x * x, 0) / sound.length);
  if (!(level >= SILENCE_LEVEL)) return undefined;

  const first = findPeriod(sound, sampleRate);
  if (first === undefined || first.value < MIN_CLARITY) return undefined;
  const frequency = sampleRate / refinePeriod(sound, first.lag);
  return frequency >= MIN_FREQUENCY && frequency <= MAX_FREQUENCY ? frequency : undefined;
}

function withoutOffset(samples: ArrayLike<number>): Float64Array {
  const sound = Float64Array.from(samples);
  const mean = sound.reduce((sum, x) => sum + x, 0) / sound.length;
  return sound.map((x) => x - mean);
}

/** Normalised autocorrelation at a lag: 1 = repeats exactly, 0 = unrelated, −1 = inverted. */
function similarity(sound: Float64Array, lag: number): number {
  let product = 0;
  let energy = 0;
  for (let i = 0; i + lag < sound.length; i++) {
    const a = sound[i] ?? 0;
    const b = sound[i + lag] ?? 0;
    product += a * b;
    energy += a * a + b * b;
  }
  return energy === 0 ? 0 : (2 * product) / energy;
}

/** The top of the parabola through three neighbouring values, the middle one the largest. */
function interpolate(lag: number, before: number, top: number, after: number): Peak {
  const curvature = before - 2 * top + after;
  const shift = curvature === 0 ? 0 : (before - after) / (2 * curvature);
  return { lag: lag + shift, value: top - ((before - after) * shift) / 4 };
}

function findPeriod(sound: Float64Array, sampleRate: number): Peak | undefined {
  const maxLag = Math.min(Math.ceil(sampleRate / MIN_FREQUENCY) + 1, sound.length >> 1);
  const values: number[] = [];
  for (let lag = 0; lag <= maxLag; lag++) values.push(similarity(sound, lag));
  const at = (lag: number) => values[lag] ?? 0;

  // Everything before the first dip below zero belongs to the peak at lag 0.
  let lag = values.findIndex((value) => value < 0);
  if (lag < 0) return undefined;
  const peaks: Peak[] = [];
  for (; lag < maxLag; lag++) {
    if (at(lag) > 0 && at(lag) > at(lag - 1) && at(lag) >= at(lag + 1)) {
      peaks.push(interpolate(lag, at(lag - 1), at(lag), at(lag + 1)));
    }
  }
  const highest = Math.max(...peaks.map(({ value }) => value));
  return peaks.find(({ value }) => value >= highest * PEAK_RATIO);
}

/** Measures the period over 2, 4, 8, … periods, up to half of the samples. */
function refinePeriod(sound: Float64Array, firstPeriod: number): number {
  let period = firstPeriod;
  for (let count = 2; count * period < sound.length / 2; count *= 2) {
    const reach = Math.max(2, Math.floor(period / 4));
    const centre = Math.round(count * period);
    let best = centre;
    let top = -Infinity;
    for (let lag = centre - reach; lag <= centre + reach; lag++) {
      const value = similarity(sound, lag);
      if (value > top) {
        best = lag;
        top = value;
      }
    }
    // The note is changing: the longer measurement no longer describes one pitch.
    if (top < MIN_CLARITY || Math.abs(best - centre) === reach) break;
    const peak = interpolate(best, similarity(sound, best - 1), top, similarity(sound, best + 1));
    period = peak.lag / count;
  }
  return period;
}
