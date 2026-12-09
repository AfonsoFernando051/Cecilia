import { act, renderHook } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { useImportUndo } from './use-import-undo';

const editor = () =>
  renderHook(() => {
    const [draft, setDraft] = useState({ chordPro: '', originalKey: 'G', title: 'Hino' });
    return { draft, setDraft, ...useImportUndo(draft, setDraft) };
  });

const sheet = { chordPro: '[D]Importada', originalKey: 'D', title: null, artist: null };

describe('useImportUndo', () => {
  it('puts the sheet in the draft and brings back what was there', () => {
    const { result } = editor();

    act(() => result.current.apply(sheet));
    expect(result.current.draft).toEqual({
      chordPro: sheet.chordPro,
      originalKey: 'D',
      title: 'Hino',
    });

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

    act(() => result.current.apply({ ...sheet, chordPro: 'Letra', originalKey: null }));

    expect(result.current.draft.originalKey).toBe('G');
  });

  describe('title and artist read from the file', () => {
    const named = {
      ...sheet,
      title: 'Canção de Exemplo',
      artist: 'Autora Fictícia / Coro de Teste',
    };
    const blankEditor = () =>
      renderHook(() => {
        const [draft, setDraft] = useState({
          chordPro: '',
          originalKey: 'G',
          title: '',
          artists: [''],
        });
        return { draft, setDraft, ...useImportUndo(draft, setDraft) };
      });

    it('fills the fields that are empty and takes them back on undo', () => {
      const { result } = blankEditor();

      act(() => result.current.apply(named));
      expect(result.current.draft).toMatchObject({
        title: 'Canção de Exemplo',
        artists: ['Autora Fictícia', 'Coro de Teste'],
      });

      act(() => result.current.undo?.());
      expect(result.current.draft).toMatchObject({ title: '', artists: [''] });
    });

    it('keeps what the person already typed', () => {
      const { result } = blankEditor();
      act(() => result.current.setDraft((draft) => ({ ...draft, title: 'Meu título' })));

      act(() => result.current.apply(named));

      expect(result.current.draft).toMatchObject({
        title: 'Meu título',
        artists: ['Autora Fictícia', 'Coro de Teste'],
      });
    });

    it('keeps the artists the person already typed', () => {
      const { result } = blankEditor();
      act(() => result.current.setDraft((draft) => ({ ...draft, artists: ['Digitado', ''] })));

      act(() => result.current.apply(named));

      expect(result.current.draft).toMatchObject({ artists: ['Digitado', ''] });
    });

    it('leaves a draft without those fields alone, as in a new version of a song', () => {
      const { result } = renderHook(() => {
        const [draft, setDraft] = useState({ chordPro: '', originalKey: 'G' });
        return { draft, ...useImportUndo(draft, setDraft) };
      });

      act(() => result.current.apply(named));

      expect(result.current.draft).toEqual({ chordPro: sheet.chordPro, originalKey: 'D' });
    });
  });

  it('forgets the previous text, so an edit is never undone', () => {
    const { result } = editor();
    act(() => result.current.apply(sheet));

    act(() => result.current.forget());

    expect(result.current.undo).toBeNull();
  });
});
