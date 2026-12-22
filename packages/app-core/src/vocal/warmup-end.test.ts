import { ptBR } from '@missa/i18n';
import { describe, expect, it } from 'vitest';
import { describeWarmupEnd } from './warmup-end';

const ended = (practiced: number, exercises: number, totals = { inPlace: 0, heard: 0 }) => ({
  practiced,
  exercises,
  voice: { totals },
});

describe('describeWarmupEnd', () => {
  it('says the voice is warm when most of the routine was practiced', () => {
    expect(describeWarmupEnd('quick', ended(100, 3), ptBR)).toMatchObject({
      complete: true,
      title: 'Voz aquecida',
      summary: '2 min · 3 exercícios',
      notes: null,
    });
  });

  it.each(['before-event', 'cool-down', 'scales'] as const)(
    'does not say the voice is warm or rested when %s was skipped',
    (id) => {
      expect(describeWarmupEnd(id, ended(0, 0), ptBR)).toMatchObject({
        complete: false,
        title: 'Você pulou a maior parte',
        summary: 'Menos de 1 min · 0 exercícios',
      });
    },
  );

  it('adds up the notes heard', () => {
    const { notes } = describeWarmupEnd('scales', ended(60, 1, { inPlace: 30, heard: 36 }), ptBR);
    expect(notes).toBe('30 de 36 notas no lugar');
  });
});
