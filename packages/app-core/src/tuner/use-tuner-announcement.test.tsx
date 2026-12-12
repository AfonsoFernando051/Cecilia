import type { TunerMode, TunerReading } from '@missa/chords';
import { ptBR } from '@missa/i18n';
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { describeTunerReading, type TunerDescription } from './describe-tuner';
import { useTunerAnnouncement } from './use-tuner-announcement';

const guitar: TunerMode = { kind: 'instrument', tuning: 'guitar', lockedString: null };
const A2 = 45;
const E2 = 40;

function reading(midi: number, cents: number, inTune = false, sounding = true): TunerDescription {
  const value: TunerReading = { kind: 'note', note: midi, string: null, cents, inTune, sounding };
  return describeTunerReading(value, guitar, ptBR);
}

const waiting = describeTunerReading({ kind: 'waiting' }, guitar, ptBR);

function announcer(initial: TunerDescription | null = null) {
  const hook = renderHook(({ description }) => useTunerAnnouncement(description), {
    initialProps: { description: initial },
  });
  return {
    show: (description: TunerDescription | null) => hook.rerender({ description }),
    text: () => hook.result.current,
    unmount: hook.unmount,
  };
}

const wait = (milliseconds: number) => act(() => vi.advanceTimersByTime(milliseconds));

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('useTunerAnnouncement', () => {
  it('says nothing before there is a note', () => {
    const tuner = announcer(waiting);

    expect(tuner.text()).toBe('');
  });

  it('announces the first note at once', () => {
    const tuner = announcer(waiting);

    tuner.show(reading(A2, -12));

    expect(tuner.text()).toBe('Lá 2, 12 cents abaixo. Aperte a corda.');
  });

  it('does not announce again while only the cents move', () => {
    const tuner = announcer(reading(A2, -12));
    wait(5000);

    tuner.show(reading(A2, -20));

    expect(tuner.text()).toBe('Lá 2, 12 cents abaixo. Aperte a corda.');
  });

  it('announces a new action once 1.5 s have passed since the last announcement', () => {
    const tuner = announcer(reading(A2, -12));
    wait(1500);

    tuner.show(reading(A2, 3, true));

    expect(tuner.text()).toBe('Lá 2, 3 cents acima. Afinado.');
  });

  it('holds a change that comes too soon and announces the latest one when 1.5 s are up', () => {
    const tuner = announcer(reading(A2, -12));
    wait(400);
    tuner.show(reading(A2, 4, true));
    wait(400);
    tuner.show(reading(A2, 2, true));
    expect(tuner.text()).toBe('Lá 2, 12 cents abaixo. Aperte a corda.');

    wait(699);
    expect(tuner.text()).toBe('Lá 2, 12 cents abaixo. Aperte a corda.');
    wait(1);

    expect(tuner.text()).toBe('Lá 2, 2 cents acima. Afinado.');
  });

  it('drops a held change when the reading goes back to what was announced', () => {
    const tuner = announcer(reading(A2, -12));
    wait(400);
    tuner.show(reading(A2, 4, true));
    tuner.show(reading(A2, -15));

    wait(5000);

    expect(tuner.text()).toBe('Lá 2, 12 cents abaixo. Aperte a corda.');
  });

  it('announces a new note, as long as 1.5 s have passed', () => {
    const tuner = announcer(reading(A2, -12));
    wait(1500);

    tuner.show(reading(E2, 7));

    expect(tuner.text()).toBe('Mi 2, 7 cents acima. Afrouxe a corda.');
  });

  it('does not announce a reading that stayed on screen after the sound stopped', () => {
    const tuner = announcer(reading(A2, -12));
    wait(1500);

    tuner.show(reading(E2, 7, false, false));

    expect(tuner.text()).toBe('Lá 2, 12 cents abaixo. Aperte a corda.');
  });

  it('clears after silence, so playing the same string again is announced again', () => {
    const tuner = announcer(reading(A2, 2, true));
    wait(1500);

    tuner.show(waiting);
    expect(tuner.text()).toBe('');
    tuner.show(reading(A2, 1, true));

    expect(tuner.text()).toBe('Lá 2, 1 cent acima. Afinado.');
  });

  it('still waits 1.5 s after silence before the next announcement', () => {
    const tuner = announcer(reading(A2, 2, true));
    wait(500);

    tuner.show(null);
    tuner.show(reading(A2, 1, true));
    expect(tuner.text()).toBe('');
    wait(1000);

    expect(tuner.text()).toBe('Lá 2, 1 cent acima. Afinado.');
  });

  it('stops counting once nothing is waiting to be announced', () => {
    const tuner = announcer(reading(A2, -12));
    wait(400);
    tuner.show(reading(A2, 4, true));
    wait(1100);
    expect(tuner.text()).toBe('Lá 2, 4 cents acima. Afinado.');

    wait(1500);

    expect(vi.getTimerCount()).toBe(0);
  });

  it('leaves no timer behind when it goes away', () => {
    const tuner = announcer(reading(A2, -12));
    tuner.show(reading(A2, 3, true));

    tuner.unmount();

    expect(vi.getTimerCount()).toBe(0);
  });
});
