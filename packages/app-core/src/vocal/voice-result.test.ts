import type { HeldNote, NoteAssessment } from '@missa/chords';
import { ptBR } from '@missa/i18n';
import { describe, expect, it } from 'vitest';
import {
  addToTotals,
  describeVoiceResult,
  resultOfHeldNote,
  resultOfNotes,
  type VoiceResult,
} from './voice-result';

const notes = (...cents: readonly (number | null)[]): NoteAssessment[] =>
  cents.map((value) => ({ midi: 60, cents: value, octaves: 0 }));

const judge = (assessed: readonly NoteAssessment[], tolerance: number, asked = assessed.length) =>
  resultOfNotes(assessed, { tolerance, asked });
const held = (note: Partial<HeldNote>): HeldNote => ({
  center: 60,
  wander: 5,
  vibrato: null,
  ...note,
});
const judgeHeld = (
  note: HeldNote | null,
  check: 'steadiness' | 'straight' | 'vibrato',
  tolerance = 50,
) => resultOfHeldNote(note, { check, tolerance, target: 60 });

describe('resultOfNotes', () => {
  it('counts the notes in place, by the tolerance of the level', () => {
    expect(judge(notes(10, -45, 60), 50)).toMatchObject({ inPlace: 2, heard: 3 });
    expect(judge(notes(10, -45, 60), 20)).toMatchObject({ inPlace: 1, heard: 3 });
  });

  it('says to which side the notes out of place went, when there is one', () => {
    expect(judge(notes(-60, -70, 55, 0), 50)).toMatchObject({ tendency: 'below' });
    expect(judge(notes(60, 0), 50)).toMatchObject({ tendency: 'above' });
    expect(judge(notes(-60, 60), 50)).toMatchObject({ tendency: null });
  });

  it('tells a slip from another note', () => {
    expect(judge(notes(300), 50)).toMatchObject({ tendency: 'far-above' });
    expect(judge(notes(-160, -200, 60), 50)).toMatchObject({ tendency: 'far-below' });
    expect(judge(notes(-149), 50)).toMatchObject({ tendency: 'below' });
  });

  it('knows when some notes were too quick to measure', () => {
    expect(judge(notes(0), 50, 9)).toMatchObject({ heard: 1, partial: true });
    expect(judge(notes(0), 50)).toMatchObject({ partial: false });
  });

  it('does not judge what it barely heard', () => {
    expect(judge(notes(null, null, 0), 50)).toEqual({ kind: 'unheard' });
    expect(judge([], 50)).toEqual({ kind: 'unheard' });
    expect(judge(notes(null, 0, 0), 50)).toMatchObject({ inPlace: 2, heard: 2 });
  });

  it('notices who sang in another octave', () => {
    const low = notes(0, 5, 0).map((note) => ({ ...note, octaves: -1 }));
    expect(judge(low, 50)).toMatchObject({ inPlace: 3, octave: 'below' });
  });
});

describe('resultOfHeldNote', () => {
  it('says how steady the note was', () => {
    const steadiness = (wander: number) => judgeHeld(held({ wander }), 'steadiness');
    expect(steadiness(8)).toEqual({
      kind: 'steadiness',
      wander: 8,
      level: 'firm',
      wave: null,
      drift: null,
    });
    expect(steadiness(30)).toMatchObject({ level: 'almost' });
    expect(steadiness(80)).toMatchObject({ level: 'wavering' });
    expect(judgeHeld(null, 'steadiness')).toEqual({ kind: 'unheard' });
  });

  it('says how fast the vibrato was, or that there is none yet', () => {
    const vibrato = (rate: number) => judgeHeld(held({ vibrato: { rate, extent: 60 } }), 'vibrato');
    expect(vibrato(5.5)).toEqual({
      kind: 'vibrato',
      rate: 5.5,
      extent: 60,
      pace: 'usual',
      drift: null,
    });
    expect(vibrato(3.8)).toMatchObject({ pace: 'slow' });
    expect(vibrato(7.6)).toMatchObject({ pace: 'fast' });
    expect(judgeHeld(held({}), 'vibrato')).toEqual({
      kind: 'no-vibrato',
    });
  });
});

describe('a held note, against the one asked for', () => {
  it('is steady but out of place when it is another note', () => {
    expect(judgeHeld(held({ center: 63 }), 'straight')).toMatchObject({
      level: 'firm',
      drift: 'far-above',
    });
    expect(judgeHeld(held({ center: 59.6 }), 'steadiness', 30)).toMatchObject({ drift: 'below' });
    expect(judgeHeld(held({ center: 59.6 }), 'steadiness', 50)).toMatchObject({ drift: null });
  });

  it('may be sung in another octave', () => {
    expect(judgeHeld(held({ center: 48.1 }), 'straight')).toMatchObject({ drift: null });
  });

  it('counts the wave only when the note should be straight', () => {
    const waving = held({ wander: 2, vibrato: { rate: 5.5, extent: 60 } });
    expect(judgeHeld(waving, 'straight')).toMatchObject({ level: 'wavering', wave: 60 });
    expect(judgeHeld(waving, 'steadiness')).toMatchObject({ level: 'firm', wave: null });
  });

  it('forgives a wave that barely shows', () => {
    const slight = held({ wander: 2, vibrato: { rate: 5.5, extent: 20 } });
    expect(judgeHeld(slight, 'straight')).toMatchObject({ level: 'firm', wave: null });
  });
});

describe('addToTotals', () => {
  it('adds up the notes of each key, and ignores what is not counted in notes', () => {
    const first = addToTotals({ inPlace: 0, heard: 0 }, judge(notes(0, 0, 90), 50));
    expect(first).toEqual({ inPlace: 2, heard: 3 });
    expect(addToTotals(first, { kind: 'unheard' })).toBe(first);
  });
});

describe('describeVoiceResult', () => {
  it.each<[VoiceResult, string]>([
    [
      { kind: 'notes', inPlace: 6, heard: 9, tendency: 'below', octave: null, partial: false },
      '6 de 9 notas no lugar. As outras ficaram um pouco abaixo.',
    ],
    [
      { kind: 'notes', inPlace: 1, heard: 1, tendency: null, octave: 'below', partial: false },
      '1 de 1 nota no lugar, uma oitava abaixo do som.',
    ],
    [{ kind: 'unheard' }, 'Não ouvi bem. Chegue perto do aparelho ou procure um lugar silencioso.'],
    [
      { kind: 'steadiness', wander: 8.4, level: 'firm', wave: null, drift: null },
      'Nota firme: variou 8 cents.',
    ],
    [
      { kind: 'vibrato', rate: 5.46, extent: 61.7, pace: 'usual', drift: null },
      'Vibrato de 5,5 ondas por segundo, com 62 cents para cada lado. Está na faixa comum.',
    ],
    [
      {
        kind: 'notes',
        inPlace: 0,
        heard: 1,
        tendency: 'far-above',
        octave: null,
        partial: false,
      },
      '0 de 1 nota no lugar. Ela ficou bem acima.',
    ],
    [
      { kind: 'notes', inPlace: 2, heard: 3, tendency: 'above', octave: null, partial: false },
      '2 de 3 notas no lugar. A outra ficou um pouco acima.',
    ],
    [
      { kind: 'notes', inPlace: 0, heard: 3, tendency: 'below', octave: null, partial: true },
      '0 de 3 notas no lugar. Elas ficaram um pouco abaixo. As notas rápidas não entram na conta.',
    ],
    [
      { kind: 'steadiness', wander: 3, level: 'firm', wave: null, drift: 'far-above' },
      'Nota firme: variou 3 cents. A nota ficou bem acima da pedida.',
    ],
    [
      { kind: 'steadiness', wander: 42, level: 'wavering', wave: 60, drift: null },
      'A nota ondulou 60 cents para cada lado. Aqui, tente deixá-la reta.',
    ],
    [{ kind: 'no-vibrato' }, 'Ainda sem uma onda regular. Tudo bem: não force.'],
  ])('puts %j in words, without judging the voice', (result, text) => {
    expect(describeVoiceResult(result, ptBR)).toBe(text);
  });
});
