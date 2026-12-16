import { describeTunerReading } from '@missa/app-core';
import type { TunerMode } from '@missa/chords';
import { ptBR } from '@missa/i18n';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { TunerReadingView } from './tuner-reading';

const guitar: TunerMode = { kind: 'instrument', tuning: 'guitar', lockedString: null };
const A2 = 45;

function show(cents: number, { inTune = false, sounding = true } = {}) {
  const description = describeTunerReading(
    { kind: 'note', note: A2, string: 1, cents, inTune, sounding },
    guitar,
    ptBR,
  );
  return render(<TunerReadingView description={description} cents={cents} />);
}

const needle = () => screen.getByTestId('tuner-needle');

describe('TunerReadingView', () => {
  it.each([
    [0, 'rotate(0deg)'],
    [-25, 'rotate(-45deg)'],
    [12.5, 'rotate(22.5deg)'],
    [50, 'rotate(90deg)'],
  ])('turns the needle of %d cents to %s on the dial', (cents, turn) => {
    show(cents, { inTune: cents === 0 });

    expect(needle().style.transform).toBe(turn);
  });

  it.each([
    [-80, 'rotate(-90deg)'],
    [120, 'rotate(90deg)'],
  ])('keeps the needle at the end of the dial beyond 50 cents (%d)', (cents, turn) => {
    show(cents);

    expect(needle().style.transform).toBe(turn);
    expect(screen.getByText(cents < 0 ? '−80 cents' : '+120 cents')).toBeTruthy();
  });

  it('lights the dial when the note is in tune', () => {
    const { container } = show(2, { inTune: true });

    expect(container.querySelector('.tuner-dial')?.getAttribute('data-action')).toBe('in-tune');
    expect(needle().getAttribute('data-action')).toBe('in-tune');
  });

  it.each([
    [-12, false, 'Aperte a corda', 'lucide-arrow-up'],
    [12, false, 'Afrouxe a corda', 'lucide-arrow-down'],
    [2, true, 'Afinado', 'lucide-check'],
  ])('gives the action of %d cents a shape besides the color', (cents, inTune, label, shape) => {
    show(cents, { inTune });

    const action = screen.getByText(label);
    expect(action.querySelector('svg')?.classList.contains(shape)).toBe(true);
  });

  it('says when the reading on screen is from a sound that stopped', () => {
    show(-12, { sounding: false });

    expect(screen.getByText('Sem som')).toBeTruthy();
    expect(screen.getByText('A2')).toBeTruthy();
  });

  it('asks for a string and shows no needle while waiting', () => {
    render(
      <TunerReadingView
        description={describeTunerReading({ kind: 'waiting' }, guitar, ptBR)}
        cents={0}
      />,
    );

    expect(screen.getByText('Toque uma corda')).toBeTruthy();
    expect(screen.queryByTestId('tuner-needle')).toBeNull();
    expect(screen.queryByText('Sem som')).toBeNull();
  });
});
