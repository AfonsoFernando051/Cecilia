'use client';

import { queryKeys } from '@missa/api-client';
import { SONG_NOTE_MAX, type SongNote } from '@missa/domain';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useErrorDescription } from '../errors/use-error-description';
import { useApi } from '../platform/services';
import { useSession } from '../session/session';

/**
 * O lembrete particular da pessoa nesta música (BR71). Sem rede, vale o que veio na cópia
 * (`kept`), só para ler. Quem não entrou não tem lembretes.
 */
export function usePersonalNote(songId: string | undefined, kept = '') {
  const api = useApi();
  const queryClient = useQueryClient();
  const signedIn = useSession().user !== null;
  const queryKey = queryKeys.songNotes;
  const notes = useQuery({ queryKey, queryFn: () => api.songNotes.list(), enabled: signedIn });
  const [draft, setDraft] = useState<string | null>(null);

  const change = useMutation({
    mutationFn: async ({ id, text }: { id: string; text: string }): Promise<SongNote | null> => {
      // Uma leitura em andamento não pode trazer de volta o texto de antes.
      await queryClient.cancelQueries({ queryKey });
      if (text.trim() !== '') return api.songNotes.save(id, text);
      await api.songNotes.remove(id);
      return null;
    },
    onSuccess: (saved, { id }) => {
      queryClient.setQueryData<SongNote[]>(queryKey, (current = []) => [
        ...current.filter((note) => note.songId !== id),
        ...(saved ? [saved] : []),
      ]);
      setDraft(null);
    },
  });
  const description = useErrorDescription(change.error);

  const text = notes.data ? (notes.data.find((note) => note.songId === songId)?.text ?? '') : kept;
  return {
    text,
    /** Só com a lista do servidor em mãos: sem ela, gravar poderia apagar o que não se viu. */
    canWrite: songId !== undefined && notes.data !== undefined,
    /** `null` fora da edição. */
    draft,
    maxLength: SONG_NOTE_MAX,
    edit: () => setDraft(text),
    write: setDraft,
    cancel: () => {
      change.reset();
      setDraft(null);
    },
    saving: change.isPending,
    failure: change.isError ? description.message : null,
    /** O texto vazio apaga o lembrete. */
    save: () => {
      if (songId !== undefined && draft !== null) change.mutate({ id: songId, text: draft });
    },
  };
}
