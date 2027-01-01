import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import en from '../locales/en.json';
import { MicrophoneUnavailable, type ListenOptions, type PracticeAudio } from '../ui/audio/types';
import { SETTINGS_STORAGE_KEY } from '../ui/settings';
import { App } from './App';
import i18n from './i18n';

// jsdom has no audio, so the microphone and the tone are replaced with fakes the tests control.
const fake = vi.hoisted(() => ({
  listen: vi.fn<PracticeAudio['listen']>(),
  playTone: vi.fn<PracticeAudio['playTone']>(),
  closeMicrophone: vi.fn(),
  stopTone: vi.fn(),
}));
vi.mock('../ui/audio/practiceAudio', () => ({
  practiceAudio: { listen: fake.listen, playTone: fake.playTone },
}));

const C_SHARP_5 = 554.365;
const D_5 = 587.33;
const sharpBy = (cents: number) => C_SHARP_5 * 2 ** (cents / 1200);

let clock = 0;
const microphone = () => fake.listen.mock.lastCall?.[0] as ListenOptions;
/** Two seconds of one pitch at the microphone, or of silence. */
const hear = (frequency: number | undefined) =>
  act(() => {
    for (let i = 0; i < 40; i++) microphone().onPitch(frequency, (clock += 50));
  });

const button = (name: string) => screen.getByRole('button', { name });
const press = (name: string) =>
  act(async () => {
    fireEvent.click(button(name));
  });
const meter = () => screen.getByRole('meter', { name: en.practice.meter });
const noteSelect = () => screen.getByRole('combobox', { name: en.practice.note });
const result = () => screen.queryByRole('region', { name: en.practice.result.label });

describe('practice', () => {
  beforeEach(async () => {
    clock = performance.now() + 10_000;
    vi.clearAllMocks();
    fake.listen.mockResolvedValue(fake.closeMicrophone);
    fake.playTone.mockReturnValue(fake.stopTone);
    window.location.hash = '#/practice';
    await act(() => i18n.changeLanguage('en'));
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('opens from the home page', async () => {
    window.location.hash = '#/';
    render(<App />);
    expect(screen.getByRole('link', { name: en.practice.title })).toHaveAttribute(
      'href',
      '#/practice',
    );
  });

  it('starts on C♯5 and does not touch the microphone before Start', () => {
    render(<App />);
    expect(noteSelect()).toHaveDisplayValue('C♯5');
    expect(fake.listen).not.toHaveBeenCalled();
  });

  it.each([
    [3, en.practice.intonation.inTune, '+3 cents'],
    [20, en.practice.intonation.sharp, '+20 cents'],
    [-20, en.practice.intonation.flat, '-20 cents'],
  ])('shows a note %i cents off', async (cents, verdict, shown) => {
    render(<App />);
    await press(en.practice.start);
    hear(sharpBy(cents));

    expect(screen.getByText(verdict)).toBeInTheDocument();
    expect(meter()).toHaveAttribute('aria-valuenow', String(cents));
    expect(screen.getByText(shown)).toBeInTheDocument();
  });

  it('names another note instead of showing its tuning', async () => {
    render(<App />);
    await press(en.practice.start);
    hear(D_5);

    expect(screen.getByText('You are playing D5')).toBeInTheDocument();
  });

  it('closes the microphone on Stop and shows the result', async () => {
    render(<App />);
    await press(en.practice.start);
    hear(sharpBy(0));
    hear(sharpBy(20));
    await press(en.practice.stop);

    expect(fake.closeMicrophone).toHaveBeenCalledOnce();
    const card = within(result() as HTMLElement);
    expect(card.getByText(/^In tune \d\d% of the time$/)).toBeInTheDocument();
    expect(card.getByText(/^On average 1\d cents sharp$/)).toBeInTheDocument();
  });

  it('says so when the note was not heard', async () => {
    render(<App />);
    await press(en.practice.start);
    hear(undefined);
    await press(en.practice.stop);

    expect(screen.getByText(en.practice.result.nothing)).toBeInTheDocument();
  });

  it('starts counting afresh when the note changes', async () => {
    render(<App />);
    await press(en.practice.start);
    hear(sharpBy(0));
    await press(en.practice.higher);
    await press(en.practice.stop);

    expect(screen.getByText('Your D5')).toBeInTheDocument();
    expect(screen.getByText(en.practice.result.nothing)).toBeInTheDocument();
  });

  it.each(['denied', 'notFound', 'unsupported', 'failed'] as const)(
    'explains a microphone that is %s',
    async (reason) => {
      fake.listen.mockRejectedValue(new MicrophoneUnavailable(reason));
      render(<App />);
      await press(en.practice.start);

      expect(screen.getByRole('alert')).toHaveTextContent(en.practice.error[reason]);
      expect(button(en.practice.start)).toBeEnabled();
    },
  );

  it('does not measure its own reference tone', async () => {
    render(<App />);
    await press(en.practice.start);
    await press(en.practice.playTone);
    expect(fake.playTone.mock.lastCall?.[0]).toBeCloseTo(C_SHARP_5, 2);
    hear(C_SHARP_5);
    expect(screen.getByText(en.practice.tonePlaying)).toBeInTheDocument();

    act(() => fake.playTone.mock.lastCall?.[1]());
    hear(C_SHARP_5);
    expect(screen.getByText(en.practice.intonation.inTune)).toBeInTheDocument();
  });

  it('closes the microphone when the page is left', async () => {
    const { unmount } = render(<App />);
    await press(en.practice.start);
    unmount();
    expect(fake.closeMicrophone).toHaveBeenCalledOnce();
  });

  it('closes a microphone that opens after the page was left', async () => {
    let open: (close: () => void) => void = () => {};
    fake.listen.mockReturnValue(new Promise((resolve) => (open = resolve)));
    const { unmount } = render(<App />);
    await press(en.practice.start);
    unmount();
    await act(async () => open(fake.closeMicrophone));
    expect(fake.closeMicrophone).toHaveBeenCalledOnce();
  });

  it('closes the microphone in the background and keeps the result', async () => {
    render(<App />);
    await press(en.practice.start);
    hear(sharpBy(0));
    vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
    act(() => void document.dispatchEvent(new Event('visibilitychange')));

    expect(fake.closeMicrophone).toHaveBeenCalledOnce();
    expect(result()).toBeInTheDocument();
  });

  it('remembers the note, tolerance and concert pitch on the device, not in the URL', async () => {
    const { unmount } = render(<App />);
    fireEvent.change(noteSelect(), { target: { value: '85' } });
    fireEvent.click(screen.getByRole('radio', { name: '±5 cents' }));
    fireEvent.click(screen.getByRole('radio', { name: '442 Hz' }));
    unmount();
    render(<App />);

    expect(noteSelect()).toHaveDisplayValue('C♯6');
    expect(screen.getByRole('radio', { name: '±5 cents' })).toBeChecked();
    expect(screen.getByRole('radio', { name: '442 Hz' })).toBeChecked();
    expect(window.location.hash).toBe('#/practice');
    expect(localStorage.getItem(SETTINGS_STORAGE_KEY)).toContain('"practiceNote":85');
  });

  it('uses Finnish note names with the international name beside them', async () => {
    await act(() => i18n.changeLanguage('fi'));
    render(<App />);
    const names = within(screen.getByRole('combobox')).getAllByRole('option');

    expect(screen.getByRole('combobox')).toHaveDisplayValue('cis2 (C♯5)');
    expect(names[0]).toHaveTextContent('c1 (C4)');
    expect(names[10]).toHaveTextContent('b1 (B♭4)');
    expect(names[11]).toHaveTextContent('h1 (B4)');
    expect(names.at(-1)).toHaveTextContent('c4 (C7)');
  });
});
