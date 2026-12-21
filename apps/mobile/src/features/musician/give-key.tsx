import { useGiveKey, useMessages } from '@missa/app-core';
import { parseKey } from '@missa/chords';
import { Square, Volume2 } from 'lucide-react-native';
import { Button } from '../../ui/button';
import { useNotePlayer } from '../vocal/note-player';

/** Dar o tom: o acorde do tom que soa, para entrar à capela (BR53). */
export function GiveKey({ soundKey }: { readonly soundKey: string }) {
  const t = useMessages().musician;
  const { sounding, toggle } = useGiveKey(soundKey, useNotePlayer());
  const key = parseKey(soundKey);
  if (!key) return null;
  return (
    <Button
      label={sounding ? t.stopKeyShort : t.giveKey}
      accessibilityLabel={sounding ? t.stopKey : t.giveKeyOf(key.tonic, key.mode)}
      icon={sounding ? Square : Volume2}
      variant="outline"
      onPress={toggle}
    />
  );
}
