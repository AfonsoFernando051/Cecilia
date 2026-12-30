import { describe, expect, it } from 'vitest';
import { setlistDraftReducer, hasUnpublishedChanges, publishRevision } from './setlist-draft';
import {
  cleanNoteText,
  keepUnsentNotes,
  notesForReader,
  NOTE_AUDIENCES,
  setTeamNote,
} from './team-notes';
import type { SetlistItem, TeamNote } from './types';

const item = (itemKey: string, notes?: readonly TeamNote[]): SetlistItem => ({
  itemKey,
  songId: 'song-1',
  songVersionId: 'version-1',
  moment: null,
  momentName: null,
  eventKey: 'G',
  ...(notes ? { notes } : {}),
});
const bass: TeamNote = { audience: 'bass', text: 'entra só no refrão' };
const everyone: TeamNote = { audience: 'everyone', text: 'começa à capela' };

describe('team notes of a setlist song (BR70)', () => {
  it('can be for everyone or for one function of the roster', () => {
    expect(NOTE_AUDIENCES[0]).toBe('everyone');
    expect(NOTE_AUDIENCES).toContain('bass');
  });

  it('keeps one note per audience, in the order of the list', () => {
    const notes = setTeamNote(setTeamNote([], 'bass', 'nota longa'), 'everyone', 'à capela');

    expect(setTeamNote(notes, 'bass', '  entra só no refrão ')).toEqual([
      { audience: 'everyone', text: 'à capela' },
      bass,
    ]);
  });

  it('removes the note when the text is empty', () => {
    expect(setTeamNote([bass, everyone], 'bass', '   ')).toEqual([everyone]);
  });

  it('joins the lines and spaces of a note, and cuts what passes the limit', () => {
    expect(cleanNoteText(' nota\n longa  aqui ', 20)).toBe('nota longa aqui');
    expect(cleanNoteText('a'.repeat(30), 20)).toHaveLength(20);
  });

  it('shows first, and highlighted, the notes for what the person does', () => {
    const voice: TeamNote = { audience: 'voice', text: 'uníssono' };

    expect(notesForReader([everyone, voice, bass], ['bass'])).toEqual([
      { ...bass, highlighted: true },
      { ...everyone, highlighted: false },
      { ...voice, highlighted: false },
    ]);
  });

  it('writes the note in the draft and counts it as a change to publish', () => {
    const draft = { items: [item('a'), item('b')] };
    const published = publishRevision({
      draft,
      previous: null,
      id: 'r1',
      publishedAt: '2026-12-29T00:00:00Z',
      publishedBy: 'ana',
    });
    if (!published.ok) throw new Error('não publicou');

    const noted = setlistDraftReducer(draft, {
      type: 'set-note',
      itemKey: 'b',
      audience: 'bass',
      text: bass.text,
    });

    expect(noted.items.map((entry) => entry.notes)).toEqual([undefined, [bass]]);
    expect(hasUnpublishedChanges(noted, published.value)).toBe(true);
    const cleared = setlistDraftReducer(noted, {
      type: 'set-note',
      itemKey: 'b',
      audience: 'bass',
      text: '',
    });
    expect(cleared.items[1]?.notes).toEqual([]);
    expect(hasUnpublishedChanges(cleared, published.value)).toBe(false);
  });

  it('keeps the saved notes of an item sent by an app that does not know them', () => {
    const saved = [item('a', [bass]), item('b', [bass]), item('c', [bass])];
    const sent = [item('a'), item('b', []), { ...item('c'), songId: 'song-2' }, item('d')];

    expect(keepUnsentNotes(sent, saved).map((entry) => entry.notes)).toEqual([
      [bass],
      [],
      undefined,
      undefined,
    ]);
  });
});
