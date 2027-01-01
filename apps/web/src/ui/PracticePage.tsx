import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { FLUTE_HIGHEST_NOTE, FLUTE_LOWEST_NOTE, intonation } from '@notes/domain';
import { BackIcon, MinusIcon, PauseIcon, PlayIcon, PlusIcon } from './icons';
import { usePlayerSettings } from './PlayerSettings';
import { SegmentedControl } from './SegmentedControl';
import { CONCERT_PITCHES, TUNING_TOLERANCES } from './settings';
import {
  controlClass,
  iconButtonClass,
  labelClass,
  plainIconButtonClass,
  primaryButtonClass,
  textButtonClass,
} from './styles';
import { TuningMeter } from './TuningMeter';
import { useNoteName } from './useNoteName';
import { usePractice, type PracticeResult } from './usePractice';
import { useWakeLock } from './useWakeLock';

const NOTES = Array.from(
  { length: FLUTE_HIGHEST_NOTE - FLUTE_LOWEST_NOTE + 1 },
  (_, i) => FLUTE_LOWEST_NOTE + i,
);

function ResultCard({ result: { target, summary } }: { result: PracticeResult }) {
  const { t, i18n } = useTranslation();
  const noteName = useNoteName();
  const number = new Intl.NumberFormat(i18n.resolvedLanguage);
  const percent = new Intl.NumberFormat(i18n.resolvedLanguage, { style: 'percent' });
  const cents = summary && Math.round(summary.averageCents);

  return (
    <section
      aria-label={t('practice.result.label')}
      className="flex flex-col gap-1 rounded-lg border border-stone-300 bg-white p-4 dark:border-stone-600 dark:bg-stone-800"
    >
      <h2 className="text-lg font-semibold">
        {t('practice.result.heading', { note: noteName.short(target.note) })}
      </h2>
      {summary === undefined || cents === undefined ? (
        <p>{t('practice.result.nothing')}</p>
      ) : (
        <>
          <p className="text-2xl font-bold">
            {t('practice.result.inTune', { share: percent.format(summary.inTuneShare) })}
          </p>
          <p>
            {cents === 0
              ? t('practice.result.averageExact')
              : t(
                  `practice.result.average.${intonation(cents, 0) === 'sharp' ? 'sharp' : 'flat'}`,
                  {
                    count: Math.abs(cents),
                  },
                )}
          </p>
          <p className="text-stone-700 dark:text-stone-300">
            {t('practice.result.played', {
              seconds: number.format(Math.round(summary.playedMs / 1000)),
            })}
          </p>
        </>
      )}
    </section>
  );
}

/** Long tones with a tuner: hold one note and see how well it stays in tune (ADR 13). */
export function PracticePage({ homeHref }: { homeHref: string }) {
  const { t } = useTranslation();
  const noteName = useNoteName();
  const selectId = useId();
  const { settings, update } = usePlayerSettings();
  const { practiceNote: note, concertPitch, tuningTolerance: tolerance } = settings;
  const practice = usePractice({ note, concertPitch, tolerance });
  useWakeLock();

  const listening = practice.status === 'listening';

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-2xl flex-col gap-5 px-4 pt-1 pb-8 sm:px-8">
      <header className="-ml-3 flex min-w-0 items-center gap-1">
        <a href={homeHref} aria-label={t('tune.back')} className={plainIconButtonClass}>
          <BackIcon />
        </a>
        <h1 className="min-w-0 truncate text-xl font-bold tracking-tight">{t('practice.title')}</h1>
      </header>

      <div className="flex items-end gap-2">
        <button
          type="button"
          aria-label={t('practice.lower')}
          disabled={note <= FLUTE_LOWEST_NOTE}
          onClick={() => update({ practiceNote: note - 1 })}
          className={iconButtonClass}
        >
          <MinusIcon />
        </button>
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <label htmlFor={selectId} className={labelClass}>
            {t('practice.note')}
          </label>
          <select
            id={selectId}
            value={note}
            onChange={(event) => update({ practiceNote: Number(event.target.value) })}
            className={[controlClass, 'w-full text-xl font-bold'].join(' ')}
          >
            {NOTES.map((option) => (
              <option key={option} value={option}>
                {noteName.full(option)}
              </option>
            ))}
          </select>
        </div>
        <button
          type="button"
          aria-label={t('practice.higher')}
          disabled={note >= FLUTE_HIGHEST_NOTE}
          onClick={() => update({ practiceNote: note + 1 })}
          className={iconButtonClass}
        >
          <PlusIcon />
        </button>
      </div>

      <TuningMeter
        reading={practice.reading}
        tolerance={tolerance}
        idleText={
          practice.tonePlaying
            ? t('practice.tonePlaying')
            : listening
              ? t('practice.playNow', { note: noteName.short(note) })
              : t('practice.ready')
        }
      />

      <div className="flex flex-col gap-3">
        <button
          type="button"
          disabled={practice.status === 'starting'}
          onClick={listening ? practice.stop : practice.start}
          className={primaryButtonClass}
        >
          {listening ? t('practice.stop') : t('practice.start')}
        </button>
        <button
          type="button"
          onClick={practice.tonePlaying ? practice.stopTone : practice.playTone}
          className={[textButtonClass, 'justify-center'].join(' ')}
        >
          {practice.tonePlaying ? <PauseIcon /> : <PlayIcon />}
          {practice.tonePlaying ? t('practice.stopTone') : t('practice.playTone')}
        </button>
      </div>

      {practice.error && (
        <p role="alert" className="text-red-800 dark:text-red-300">
          {t(`practice.error.${practice.error}`)}
        </p>
      )}
      <div role="status">{practice.result && <ResultCard result={practice.result} />}</div>

      <div className="flex flex-col gap-5">
        <SegmentedControl
          label={t('practice.tolerance')}
          options={TUNING_TOLERANCES}
          value={tolerance}
          optionLabel={(cents) => t('practice.toleranceOption', { cents })}
          onChange={(tuningTolerance) => update({ tuningTolerance })}
        />
        <SegmentedControl
          label={t('practice.concertPitch')}
          options={CONCERT_PITCHES}
          value={concertPitch}
          optionLabel={(hertz) => t('practice.hertz', { hertz })}
          onChange={(next) => update({ concertPitch: next })}
        />
      </div>

      <p className="text-sm text-stone-700 dark:text-stone-300">{t('practice.privacy')}</p>
    </main>
  );
}
