import type { NoteAudience, TeamNote } from '@missa/domain';
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useTeamNoteForm } from './use-team-note-form';

const bass: TeamNote = { audience: 'bass', text: 'entra só no refrão' };

function open(notes: readonly TeamNote[]) {
  const onChange = vi.fn<(audience: NoteAudience, text: string) => void>();
  return { onChange, ...renderHook(() => useTeamNoteForm({ notes, onChange })) };
}

describe('useTeamNoteForm (BR70)', () => {
  it('starts with everyone and has nothing to save until there is a text', () => {
    const { result, onChange } = open([]);
    expect([result.current.audience, result.current.canSave]).toEqual(['everyone', false]);

    act(() => result.current.write('à capela'));
    act(() => result.current.save());

    expect(onChange).toHaveBeenCalledWith('everyone', 'à capela');
  });

  it('brings the note of the chosen function to be changed', () => {
    const { result } = open([bass]);

    act(() => result.current.chooseAudience('bass'));

    expect(result.current.text).toBe(bass.text);
    expect(result.current.canSave).toBe(false);
  });

  it('removes a note and clears the field when it was open', () => {
    const { result, onChange } = open([bass]);
    act(() => result.current.chooseAudience('bass'));

    act(() => result.current.remove('bass'));

    expect(onChange).toHaveBeenCalledWith('bass', '');
    expect(result.current.text).toBe('');
  });
});
