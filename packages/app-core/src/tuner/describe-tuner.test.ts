import type { TunerMode, TunerReading } from '@missa/chords';
import { ptBR } from '@missa/i18n';
import { describe, expect, it } from 'vitest';
import { describeMicrophoneFailure, describeTunerReading } from './describe-tuner';

const guitar: TunerMode = { kind: 'instrument', tuning: 'guitar', lockedString: null };
const chromatic: TunerMode = { kind: 'chromatic' };

function note(midi: number, cents: number, inTune = false, sounding = true): TunerReading {
  return { kind: 'note', note: midi, string: null, cents, inTune, sounding };
}

describe('describeTunerReading', () => {
  it('asks for a string or for a note while waiting', () => {
    expect(describeTunerReading({ kind: 'waiting' }, guitar, ptBR)).toEqual({
      kind: 'waiting',
      prompt: 'Toque uma corda',
    });
    expect(describeTunerReading({ kind: 'waiting' }, chromatic, ptBR)).toEqual({
      kind: 'waiting',
      prompt: 'Toque uma nota',
    });
  });

  it('tells the person to tighten a flat string, in words a screen reader says', () => {
    expect(describeTunerReading(note(40, -12.4), guitar, ptBR)).toEqual({
      kind: 'note',
      note: 'E2',
      deviation: '−12 cents',
      action: 'raise',
      actionLabel: 'Aperte a corda',
      announcement: 'Mi 2, 12 cents abaixo. Aperte a corda.',
      sounding: true,
    });
  });

  it('tells the person to loosen a sharp string', () => {
    expect(describeTunerReading(note(45, 20.6), guitar, ptBR)).toMatchObject({
      deviation: '+21 cents',
      action: 'lower',
      actionLabel: 'Afrouxe a corda',
      announcement: 'Lá 2, 21 cents acima. Afrouxe a corda.',
    });
  });

  it('says in tune, with the deviation still in sight', () => {
    expect(describeTunerReading(note(64, 3.6, true), guitar, ptBR)).toMatchObject({
      deviation: '+4 cents',
      action: 'in-tune',
      actionLabel: 'Afinado',
      announcement: 'Mi 4, 4 cents acima. Afinado.',
    });
  });

  it('says below or above the note in the chromatic mode, where not every instrument has strings', () => {
    expect(describeTunerReading(note(61, -30), chromatic, ptBR)).toMatchObject({
      note: 'C#4',
      actionLabel: 'Abaixo da nota',
      announcement: 'Dó sustenido 4, 30 cents abaixo. Abaixo da nota.',
    });
    expect(describeTunerReading(note(70, 30), chromatic, ptBR)).toMatchObject({
      note: 'A#4',
      actionLabel: 'Acima da nota',
    });
  });

  it('rounds to whole cents without a minus zero, and says one cent in the singular', () => {
    expect(describeTunerReading(note(69, -0.4, true), chromatic, ptBR)).toMatchObject({
      deviation: '0 cents',
      announcement: 'Lá 4, na nota. Afinado.',
    });
    expect(describeTunerReading(note(69, 1.2, true), chromatic, ptBR)).toMatchObject({
      deviation: '+1 cent',
      announcement: 'Lá 4, 1 cent acima. Afinado.',
    });
  });

  it('keeps the last reading when the sound stops', () => {
    expect(describeTunerReading(note(40, -2, true, false), guitar, ptBR)).toMatchObject({
      note: 'E2',
      sounding: false,
    });
  });
});

describe('describeMicrophoneFailure', () => {
  it.each([
    ['denied', 'Permitir microfone'],
    ['blocked', 'Tentar de novo'],
    ['no-microphone', 'Tentar de novo'],
    ['busy', 'Tentar de novo'],
    ['unsupported', null],
    ['needs-gesture', 'Começar a afinar'],
  ] as const)('explains %s and offers %s', (failure, retryLabel) => {
    const description = describeMicrophoneFailure(failure, ptBR);

    expect(description.message.length).toBeGreaterThan(0);
    expect(description.retryLabel).toBe(retryLabel);
  });

  it('gives each failure its own explanation', () => {
    const failures = ['denied', 'blocked', 'no-microphone', 'busy', 'unsupported', 'needs-gesture'];
    const messages = failures.map(
      (failure) => describeMicrophoneFailure(failure as never, ptBR).message,
    );

    expect(new Set(messages).size).toBe(failures.length);
  });
});
