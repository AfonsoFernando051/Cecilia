'use client';

import { TEAM_NOTE_MAX, type NoteAudience, type TeamNote } from '@missa/domain';
import { useState } from 'react';

interface TeamNoteFormOptions {
  readonly notes: readonly TeamNote[];
  /** O texto vazio tira a anotação daquele público. */
  readonly onChange: (audience: NoteAudience, text: string) => void;
}

/** O formulário das anotações da equipe numa música: para quem e o quê (BR70). */
export function useTeamNoteForm({ notes, onChange }: TeamNoteFormOptions) {
  const textFor = (audience: NoteAudience) =>
    notes.find((note) => note.audience === audience)?.text ?? '';
  const [audience, setAudience] = useState<NoteAudience>('everyone');
  const [text, setText] = useState(() => textFor('everyone'));

  return {
    audience,
    text,
    maxLength: TEAM_NOTE_MAX,
    /** Há o que guardar: um texto novo ou diferente do que está na lista. */
    canSave: text.trim() !== '' && text.trim() !== textFor(audience),
    /** Escolher um público que já tem anotação a traz para mudar. */
    chooseAudience: (next: NoteAudience) => {
      setAudience(next);
      setText(textFor(next));
    },
    write: setText,
    save: () => onChange(audience, text),
    remove: (removed: NoteAudience) => {
      onChange(removed, '');
      if (removed === audience) setText('');
    },
  };
}
