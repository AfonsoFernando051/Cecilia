import { describe, expect, it } from 'vitest';
import { foldNotes } from './team-notes';
import type { TeamNote } from './types';

const everyone: TeamNote = { audience: 'everyone', text: 'começa à capela' };
const bass: TeamNote = { audience: 'bass', text: 'entra só no refrão' };
const voice: TeamNote = { audience: 'voice', text: 'uníssono' };
const audiences = (notes: readonly TeamNote[]) => notes.map(({ audience }) => audience);

describe('foldNotes (BR71)', () => {
  it('leaves in sight only what is for the reader, and folds the rest', () => {
    const { shown, folded } = foldNotes([everyone, voice, bass], ['bass']);

    expect(audiences(shown)).toEqual(['bass']);
    expect(audiences(folded)).toEqual(['everyone', 'voice']);
  });

  it('leaves in sight one note per function of the reader', () => {
    expect(audiences(foldNotes([everyone, voice, bass], ['voice', 'bass']).shown)).toEqual([
      'voice',
      'bass',
    ]);
  });

  it('leaves the first note in sight for who has none of their own', () => {
    const { shown, folded } = foldNotes([everyone, bass], []);

    expect(audiences(shown)).toEqual(['everyone']);
    expect(audiences(folded)).toEqual(['bass']);
  });

  it('has nothing to show without notes', () => {
    expect(foldNotes([], ['bass'])).toEqual({ shown: [], folded: [] });
  });
});
