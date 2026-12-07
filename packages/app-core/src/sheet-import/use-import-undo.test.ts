import { act, renderHook } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { useImportUndo } from './use-import-undo';

const editor = () =>
  renderHook(() => {
    const [draft, setDraft] = useState({ chordPro: '', originalKey: 'G', title: 'Hino' });
    return { draft, setDraft, ...useImportUndo(draft, setDraft) };
  });

const sheet = { chordPro: '[D]Importada', originalKey: 'D' };

describe('useImportUndo', () => {
  it('puts the sheet in the draft and brings back what was there', () => {
    const { result } = editor();

    act(() => result.current.apply(sheet));
    expect(result.current.draft).toEqual({ ...sheet, title: 'Hino' });

    act(() => result.current.undo?.());
    expect(result.current.draft).toEqual({ chordPro: '', originalKey: 'G', title: 'Hino' });
    expect(result.current.undo).toBeNull();
  });

  it('brings back what was typed while the file was being read', () => {
    const { result } = editor();
    // A leitura começou: quem a pediu guarda a função desta renderização.
    const { apply } = result.current;
    act(() => result.current.setDraft((draft) => ({ ...draft, chordPro: '[C]Digitada' })));

    act(() => apply(sheet));
    act(() => result.current.undo?.());

    expect(result.current.draft.chordPro).toBe('[C]Digitada');
  });

  it('keeps the key of the draft when the file has none', () => {
    const { result } = editor();

    act(() => result.current.apply({ chordPro: 'Letra', originalKey: null }));

    expect(result.current.draft.originalKey).toBe('G');
  });

  it('forgets the previous text, so an edit is never undone', () => {
    const { result } = editor();
    act(() => result.current.apply(sheet));

    act(() => result.current.forget());

    expect(result.current.undo).toBeNull();
  });
});
