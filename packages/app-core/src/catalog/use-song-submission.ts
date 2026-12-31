'use client';

import { queryKeys } from '@missa/api-client';
import {
  checkMelody,
  checkSongLinks,
  cleanArtistNames,
  type LiturgicalMoment,
  type LiturgicalSeason,
  type SongGenre,
  type SongTheme,
} from '@missa/domain';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import {
  validateSongSubmission,
  validateVersionProposal,
  type SongSubmissionErrors,
} from '../chords/validate-submission';
import { useApi, useMessages } from '../platform/services';
import { versionChoiceOf, type VersionDraft } from './version-draft';

export type SongTarget =
  { readonly kind: 'new' } | { readonly kind: 'new-version'; readonly songId: string };

/**
 * O que a pessoa preenche; numa nova versão, só o título fica fixo, e as marcações e os
 * links só valem quando a moderação a aprova (BR19, BR21).
 */
export interface SongDraft {
  readonly title: string;
  /** Um campo por artista, de 1 a 5; os em branco ficam de fora ao enviar. */
  readonly artists: readonly string[];
  readonly originalKey: string;
  readonly chordPro: string;
  readonly moments: readonly LiturgicalMoment[];
  /** Vazio significa adequada a qualquer tempo. */
  readonly seasons: readonly LiturgicalSeason[];
  /** Categorias para além da missa, como Animação e Adoração; vazio significa nenhuma. */
  readonly themes: readonly SongTheme[];
  /** Só em Resenha/Fraternidade (BR83); vazio significa nenhum. */
  readonly genres: readonly SongGenre[];
  /**
   * Na música nova, valem ao publicar; numa nova versão, só quando a moderação a aprova (BR19).
   * Em branco, o link da música não muda.
   */
  readonly youtube: string;
  readonly spotify: string;
  /** As notas extremas da melodia, em MIDI, no tom original; opcionais (BR54). */
  readonly melodyLowest?: number | null;
  readonly melodyHighest?: number | null;
  /** Só na música nova: de qual ela é versão; ausente quando é a principal (BR58). */
  readonly versionOf?: VersionDraft | null;
  readonly authorized: boolean;
}

/** Já conferidas na validação; ausentes quando a pessoa não sabe. */
function melodyOf({ melodyLowest, melodyHighest }: SongDraft) {
  const melody = checkMelody(melodyLowest, melodyHighest);
  return melody.ok && melody.value ? { melody: melody.value } : {};
}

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
        const links = checkSongLinks({ youtube: draft.youtube, spotify: draft.spotify });
        if (!links.ok) return null;
        const { title, artists, chordPro, originalKey, moments, seasons, themes, genres } = draft;
        const versionOf = versionChoiceOf(draft.versionOf);
        const song = {
          title,
          artists: cleanArtistNames(artists),
          chordPro,
          originalKey,
          ...melodyOf(draft),
          moments,
          seasons,
          themes,
          genres,
          links: links.value,
          ...(versionOf ? { versionOf } : {}),
        };
        return (await api.songs.submit(song)).id;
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
