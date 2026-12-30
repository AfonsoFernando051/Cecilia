import { useMessages } from '@missa/app-core';
import type { SetlistItem } from '@missa/domain';
import { Music } from 'lucide-react-native';
import { View } from 'react-native';
import { Button } from '../../ui/button';
import { useSongNavigation } from './song-navigation';

/** Abre o modo músico só com as músicas deste momento (BR82). Sem música publicada, não aparece. */
export function PlayMoment({ name, items }: { name: string; items: readonly SetlistItem[] }) {
  const t = useMessages();
  const open = useSongNavigation().openMoment(items);
  if (!open) return null;
  return (
    <View style={{ alignItems: 'flex-start' }}>
      <Button
        label={t.setlist.playMoment}
        accessibilityLabel={t.setlist.playMomentOf(name)}
        variant="outline"
        icon={Music}
        onPress={open}
      />
    </View>
  );
}
