import type { NoteAssessment } from '@missa/chords';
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

describe('resultOfNotes', () => {
  it('counts the notes in place, by the tolerance of the level', () => {
    expect(resultOfNotes(notes(10, -45, 60), 50)).toMatchObject({ inPlace: 2, heard: 3 });
    expect(resultOfNotes(notes(10, -45, 60), 20)).toMatchObject({ inPlace: 1, heard: 3 });
  });

  it('says to which side the notes out of place went, when there is one', () => {
    expect(resultOfNotes(notes(-60, -70, 55, 0), 50)).toMatchObject({ tendency: 'below' });
    expect(resultOfNotes(notes(60, 0), 50)).toMatchObject({ tendency: 'above' });
    expect(resultOfNotes(notes(-60, 60), 50)).toMatchObject({ tendency: null });
  });

  it('does not judge what it barely heard', () => {
    expect(resultOfNotes(notes(null, null, 0), 50)).toEqual({ kind: 'unheard' });
    expect(resultOfNotes([], 50)).toEqual({ kind: 'unheard' });
    expect(resultOfNotes(notes(null, 0, 0), 50)).toMatchObject({ inPlace: 2, heard: 2 });
  });

  it('notices who sang in another octave', () => {
    const low = notes(0, 5, 0).map((note) => ({ ...note, octaves: -1 }));
    expect(resultOfNotes(low, 50)).toMatchObject({ inPlace: 3, octave: 'below' });
  });
});

describe('resultOfHeldNote', () => {
  it('says how steady the note was', () => {
    const steadiness = (wander: number) =>
      resultOfHeldNote({ wander, vibrato: null }, 'steadiness');
    expect(steadiness(8)).toEqual({ kind: 'steadiness', wander: 8, level: 'firm' });
    expect(steadiness(30)).toMatchObject({ level: 'almost' });
    expect(steadiness(80)).toMatchObject({ level: 'wavering' });
    expect(resultOfHeldNote(null, 'steadiness')).toEqual({ kind: 'unheard' });
  });

  it('says how fast the vibrato was, or that there is none yet', () => {
    const vibrato = (rate: number) =>
      resultOfHeldNote({ wander: 5, vibrato: { rate, extent: 60 } }, 'vibrato');
    expect(vibrato(5.5)).toEqual({ kind: 'vibrato', rate: 5.5, extent: 60, pace: 'usual' });
    expect(vibrato(3.8)).toMatchObject({ pace: 'slow' });
    expect(vibrato(7.6)).toMatchObject({ pace: 'fast' });
    expect(resultOfHeldNote({ wander: 5, vibrato: null }, 'vibrato')).toEqual({
      kind: 'no-vibrato',
    });
  });
});

describe('addToTotals', () => {
  it('adds up the notes of each key, and ignores what is not counted in notes', () => {
    const first = addToTotals({ inPlace: 0, heard: 0 }, resultOfNotes(notes(0, 0, 90), 50));
    expect(first).toEqual({ inPlace: 2, heard: 3 });
    expect(addToTotals(first, { kind: 'unheard' })).toBe(first);
  });
});

describe('describeVoiceResult', () => {
  it.each<[VoiceResult, string]>([
    [
      { kind: 'notes', inPlace: 6, heard: 9, tendency: 'below', octave: null },
      '6 de 9 notas no lugar. As outras ficaram um pouco abaixo.',
    ],
    [
      { kind: 'notes', inPlace: 1, heard: 1, tendency: null, octave: 'below' },
      '1 de 1 nota no lugar, uma oitava abaixo do som.',
    ],
    [{ kind: 'unheard' }, 'Não ouvi bem. Chegue perto do aparelho ou procure um lugar silencioso.'],
    [{ kind: 'steadiness', wander: 8.4, level: 'firm' }, 'Nota firme: variou 8 cents.'],
    [
      { kind: 'vibrato', rate: 5.46, extent: 61.7, pace: 'usual' },
      'Vibrato de 5,5 ondas por segundo, com 62 cents para cada lado. Está na faixa comum.',
    ],
    [{ kind: 'no-vibrato' }, 'Ainda sem uma onda regular. Tudo bem: não force.'],
  ])('puts %j in words, without judging the voice', (result, text) => {
    expect(describeVoiceResult(result, ptBR)).toBe(text);
  });
});
