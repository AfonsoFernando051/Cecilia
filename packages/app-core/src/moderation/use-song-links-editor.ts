'use client';

import { queryKeys } from '@missa/api-client';
import { checkSongLinks, type MediaProvider, type SongLinks } from '@missa/domain';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { providerOfLinkError } from '../catalog/link-messages';
import { useApi, useMessages } from '../platform/services';

type LinkErrors = Partial<Record<MediaProvider, string>>;

/** Links de uma música, trocados pela moderação (BR19). O servidor recusa os demais. */
export function useSongLinksEditor(songId: string, current: SongLinks) {
  const t = useMessages();
  const api = useApi();
  const queryClient = useQueryClient();
  const [fields, setFields] = useState<Record<MediaProvider, string>>({
    youtube: current.youtube ?? '',
    spotify: current.spotify ?? '',
  });
  const [errors, setErrors] = useState<LinkErrors>({});
  const [failure, setFailure] = useState<unknown>(null);
  const [pending, setPending] = useState(false);
  const [saved, setSaved] = useState(false);

  const change = (provider: MediaProvider, text: string) => {
    setSaved(false);
    setFields((typed) => ({ ...typed, [provider]: text }));
    setErrors(({ [provider]: _typedAgain, ...others }) => others);
  };

  const save = async () => {
    setSaved(false);
    setFailure(null);
    const checked = checkSongLinks(fields);
    if (!checked.ok) {
      const provider = providerOfLinkError[checked.error];
      setErrors({ [provider]: t.media.invalidLink[provider] });
      return;
    }
    setErrors({});
    setPending(true);
    try {
      await api.moderation.setSongLinks(songId, checked.value);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.song(songId) }),
        queryClient.invalidateQueries({ queryKey: queryKeys.moderation }),
      ]);
      setSaved(true);
    } catch (caught) {
      setFailure(caught);
    } finally {
      setPending(false);
    }
  };

  return { fields, errors, failure, pending, saved, change, save };
}
