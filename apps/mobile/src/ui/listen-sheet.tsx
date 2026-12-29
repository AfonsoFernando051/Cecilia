import { useListenLinks, useMessages } from '@missa/app-core';
import type { SongLinks } from '@missa/domain';
import { Play } from 'lucide-react-native';
import { View } from 'react-native';
import { useTheme } from '../theme/theme';
import { ActionSheetButton } from './action-sheet';
import { brandIcons } from './brand-icons';
import { Muted } from './text';

interface ListenSheetProps {
  readonly links: SongLinks | undefined;
  readonly songTitle: string;
}

/**
 * Um só "Ouvir" por música nas listas: os serviços com gravação ficam na folha. Nada aparece
 * quando a música não tem link (BR19).
 */
export function ListenSheet({ links, songTitle }: ListenSheetProps) {
  const t = useMessages();
  const { colors, spacing } = useTheme();
  const listen = useListenLinks(links);
  if (!listen) return null;
  return (
    <View style={{ gap: spacing[1] }}>
      <ActionSheetButton
        label={t.media.listenTo(songTitle)}
        shortLabel={t.media.listen}
        icon={Play}
        disabled={listen.offline}
        actions={listen.actions.map((action) => ({
          label: action.label,
          accessibilityLabel: action.nameFor(songTitle),
          icon: brandIcons[action.provider],
          onSelect: () => void action.open(),
        }))}
      />
      {listen.offline && <Muted>{t.media.needsNetwork}</Muted>}
      {listen.failure && (
        <Muted accessibilityLiveRegion="polite" style={{ color: colors.destructive }}>
          {listen.failure}
        </Muted>
      )}
    </View>
  );
}
