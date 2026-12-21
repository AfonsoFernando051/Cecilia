'use client';

import { useGiveKey, useMessages } from '@missa/app-core';
import { parseKey } from '@missa/chords';
import { Square, Volume2 } from 'lucide-react';
import { Button } from '../../components/ui/button';
import { useNotePlayer } from '../warmup/note-player';

/** Dar o tom: o acorde do tom que soa, para entrar à capela (BR53). */
export function GiveKey({ soundKey }: { readonly soundKey: string }) {
  const t = useMessages().musician;
  const { sounding, toggle } = useGiveKey(soundKey, useNotePlayer());
  const key = parseKey(soundKey);
  if (!key) return null;
  const Icon = sounding ? Square : Volume2;
  return (
    <Button
      variant="outline"
      aria-label={sounding ? t.stopKey : t.giveKeyOf(key.tonic, key.mode)}
      onClick={toggle}
    >
      <Icon aria-hidden strokeWidth={1.75} />
      {sounding ? t.stopKeyShort : t.giveKey}
    </Button>
  );
}
