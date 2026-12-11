import { describe, expect, it } from 'vitest';
import { spellNote } from '../note';
import { frequencyOfNote, noteOfMidi } from './pitch';
import { TUNING_IDS, TUNINGS, type TuningId } from './tunings';

function namesOf(id: TuningId): string[] {
  return TUNINGS[id].strings.map((midi) => {
    const note = noteOfMidi(midi);
    return `${spellNote(note.pitchClass, 'sharps')}${note.octave}`;
  });
}

describe('standard tunings (ADR-033)', () => {
  it('offers the approved instruments, guitar first', () => {
    expect(TUNING_IDS).toEqual(['guitar', 'bass-4', 'bass-5', 'cavaquinho', 'ukulele', 'violin']);
  });

  it.each<[TuningId, string[]]>([
    ['guitar', ['E2', 'A2', 'D3', 'G3', 'B3', 'E4']],
    ['bass-4', ['E1', 'A1', 'D2', 'G2']],
    ['bass-5', ['B0', 'E1', 'A1', 'D2', 'G2']],
    ['cavaquinho', ['D4', 'G4', 'B4', 'D5']],
    ['ukulele', ['G4', 'C4', 'E4', 'A4']],
    ['violin', ['G3', 'D4', 'A4', 'E5']],
  ])('tunes the %s strings to %j', (id, names) => {
    expect(namesOf(id)).toEqual(names);
  });

  it.each<[TuningId, number[]]>([
    ['guitar', [82.4, 110, 146.8, 196, 246.9, 329.6]],
    ['bass-4', [41.2, 55, 73.4, 98]],
    ['bass-5', [30.9, 41.2, 55, 73.4, 98]],
  ])('puts the %s strings at the frequencies of the study', (id, hertz) => {
    const frequencies = TUNINGS[id].strings.map((midi) => frequencyOfNote(midi, 440));

    frequencies.forEach((frequency, index) => expect(frequency).toBeCloseTo(hertz[index] ?? 0, 1));
  });
});
