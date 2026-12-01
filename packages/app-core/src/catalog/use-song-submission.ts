'use client';

import { queryKeys } from '@missa/api-client';
import type { LiturgicalMoment } from '@missa/domain';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import {
  validateSongSubmission,
  validateVersionProposal,
  type SongSubmissionErrors,
} from '../chords/validate-submission';
import { useApi } from '../platform/services';

export type SongTarget =
  { readonly kind: 'new' } | { readonly kind: 'new-version'; readonly songId: string };

/** O que a pessoa preenche; numa nova versão só cifra, tom e declaração contam. */
export interface SongDraft {
  readonly title: string;
  readonly artist: string;
  readonly originalKey: string;
  readonly chordPro: string;
  readonly moments: readonly LiturgicalMoment[];
  readonly authorized: boolean;
}

/** Valida e envia uma cifra nova ou uma nova versão para moderação (RF07, RF08). */
export function useSongSubmission(target: SongTarget) {
  const api = useApi();
  const queryClient = useQueryClient();
  const [errors, setErrors] = useState<SongSubmissionErrors>({});
  const [failure, setFailure] = useState<unknown>(null);
  const [pending, setPending] = useState(false);

  /** Devolve o ID da música enviada, ou `null` se não foi enviada. */
  const submit = async (draft: SongDraft): Promise<string | null> => {
    const found =
      target.kind === 'new' ? validateSongSubmission(draft) : validateVersionProposal(draft);
    setErrors(found);
    if (Object.keys(found).length > 0) return null;

    setPending(true);
    setFailure(null);
    try {
      if (target.kind === 'new') {
        return (await api.songs.submit(draft)).id;
      }
      await api.songs.proposeVersion(target.songId, {
        chordPro: draft.chordPro,
        originalKey: draft.originalKey,
      });
      await queryClient.invalidateQueries({ queryKey: queryKeys.song(target.songId) });
      return target.songId;
    } catch (caught) {
      setFailure(caught);
      return null;
    } finally {
      setPending(false);
    }
  };

  return { errors, failure, pending, submit };
}
