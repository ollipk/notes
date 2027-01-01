import { useTranslation } from 'react-i18next';
import type { PracticeReading } from '@notes/domain';
import { useNoteName } from './useNoteName';

/** The scale ends half a semitone away, where the next note begins. */
const MIN_CENTS = -50;
const MAX_CENTS = 50;

const position = (cents: number) => `${((cents - MIN_CENTS) / (MAX_CENTS - MIN_CENTS)) * 100}%`;

const verdictClass = {
  inTune: 'text-emerald-800 dark:text-emerald-300',
  sharp: 'text-amber-800 dark:text-amber-300',
  flat: 'text-sky-800 dark:text-sky-300',
} as const;

const neutralClass = 'text-stone-700 dark:text-stone-300';

/** Flat on the left, sharp on the right. The words say the same as the needle and the colour. */
export function TuningMeter({
  reading,
  tolerance,
  idleText,
}: {
  reading: PracticeReading;
  tolerance: number;
  /** Shown while no note is heard. */
  idleText: string;
}) {
  const { t, i18n } = useTranslation();
  const noteName = useNoteName();
  const signed = new Intl.NumberFormat(i18n.resolvedLanguage, { signDisplay: 'exceptZero' });
  const onTarget = reading.kind === 'target' ? reading : undefined;
  const cents = onTarget && Math.max(MIN_CENTS, Math.min(MAX_CENTS, Math.round(onTarget.cents)));

  const verdict =
    reading.kind === 'target'
      ? t(`practice.intonation.${reading.intonation}`)
      : reading.kind === 'otherNote'
        ? t('practice.otherNote', { note: noteName.short(reading.note) })
        : idleText;
  const centsText = cents === undefined ? '' : t('practice.cents', { cents: signed.format(cents) });

  return (
    <div className="flex flex-col gap-3">
      <div className="flex min-h-24 flex-col items-center justify-center text-center">
        <p
          className={[
            'text-3xl font-bold',
            onTarget ? verdictClass[onTarget.intonation] : neutralClass,
          ].join(' ')}
        >
          {verdict}
        </p>
        <p className="min-h-8 text-2xl tabular-nums">{centsText}</p>
      </div>
      <div
        role="meter"
        aria-label={t('practice.meter')}
        aria-valuemin={MIN_CENTS}
        aria-valuemax={MAX_CENTS}
        aria-valuenow={cents ?? 0}
        aria-valuetext={[verdict, centsText].join(' ').trim()}
        className="relative h-16 overflow-hidden rounded-lg border border-stone-300 bg-white dark:border-stone-600 dark:bg-stone-800"
      >
        <div
          className="absolute inset-y-0 bg-emerald-200 dark:bg-emerald-900"
          style={{ left: position(-tolerance), right: position(-tolerance) }}
        />
        <div className="absolute inset-y-0 left-1/2 w-px bg-stone-500 dark:bg-stone-400" />
        {cents !== undefined && (
          <div
            className="absolute inset-y-1 w-1.5 -translate-x-1/2 rounded-full bg-stone-900 transition-[left] duration-100 motion-reduce:transition-none dark:bg-white"
            style={{ left: position(cents) }}
          />
        )}
      </div>
      <div
        aria-hidden="true"
        className="flex justify-between text-sm text-stone-700 dark:text-stone-300"
      >
        <span>{t('practice.flatEnd')}</span>
        <span>{t('practice.sharpEnd')}</span>
      </div>
    </div>
  );
}
