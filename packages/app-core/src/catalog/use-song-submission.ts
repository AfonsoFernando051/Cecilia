'use client';

import { queryKeys } from '@missa/api-client';
import { checkSongLinks, cleanArtistNames } from '@missa/domain';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import {
  validateSongSubmission,
  validateVersionProposal,
  type SongSubmissionErrors,
} from '../chords/validate-submission';
import { useApi, useMessages } from '../platform/services';
import { melodyOf, newSongInput } from './new-song-input';
import type { SongDraft } from './song-draft';

export type SongTarget =
  { readonly kind: 'new' } | { readonly kind: 'new-version'; readonly songId: string };

export type { SongDraft } from './song-draft';

/** Valida e envia uma cifra nova ou uma nova versão para moderação (RF07, RF08). */
export function useSongSubmission(target: SongTarget) {
  const t = useMessages();
  const api = useApi();
  const queryClient = useQueryClient();
  const [errors, setErrors] = useState<SongSubmissionErrors>({});
  const [failure, setFailure] = useState<unknown>(null);
  const [pending, setPending] = useState(false);

  /** Devolve o ID da música enviada, ou `null` se não foi enviada. */
  const submit = async (draft: SongDraft): Promise<string | null> => {
    const found =
      target.kind === 'new' ? validateSongSubmission(draft, t) : validateVersionProposal(draft, t);
    setErrors(found);
    if (Object.keys(found).length > 0) return null;

    setPending(true);
    setFailure(null);
    try {
      if (target.kind === 'new') {
        return (await api.songs.submit(newSongInput(draft))).id;
      }
      const links = checkSongLinks({ youtube: draft.youtube, spotify: draft.spotify });
      if (!links.ok) return null;
      const { moments, seasons, themes, genres } = draft;
      await api.songs.proposeVersion(target.songId, {
        artists: cleanArtistNames(draft.artists),
        chordPro: draft.chordPro,
        originalKey: draft.originalKey,
        ...melodyOf(draft),
        links: links.value,
        tags: { moments, seasons, themes, genres },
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
