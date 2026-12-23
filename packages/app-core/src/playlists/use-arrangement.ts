'use client';

import { useState } from 'react';
import { MAX_CAPO, type Arrangement, type PlaylistSong } from '@missa/domain';

export const capoFrets = Array.from({ length: MAX_CAPO + 1 }, (_, i) => i);

export interface ArrangementEditorProps {
  song: PlaylistSong;
  pending: boolean;
  save: (id: string, arrangement: Arrangement) => Promise<boolean>;
}

export function useArrangementEditor({ song, save }: ArrangementEditorProps) {
  const [draft, setDraft] = useState<Arrangement | null>(null);
  return {
    draft,
    start: () => setDraft(song.arrangement ?? { key: song.originalKey, capo: 0 }),
    cancel: () => setDraft(null),
    changeKey: (key: string) => setDraft((current) => current && { ...current, key }),
    changeCapo: (capo: number) => setDraft((current) => current && { ...current, capo }),
    submit: async () => {
      if (draft && (await save(song.songId, draft))) setDraft(null);
    },
  };
}
