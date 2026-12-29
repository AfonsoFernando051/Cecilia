import { useListenLinks, useMessages } from '@missa/app-core';
import type { SongLinks } from '@missa/domain';
import { View } from 'react-native';
import { useTheme } from '../theme/theme';
import { brandIcons } from './brand-icons';
import { Button } from './button';
import { Muted } from './text';

interface ListenLinksProps {
  readonly links: SongLinks | undefined;
  /** Nas listas, o nome acessível de cada botão precisa dizer de qual música é. */
  readonly songTitle?: string;
}

/** Abre a gravação no serviço dela; nada aparece quando a música não tem link (BR19). */
export function ListenLinks({ links, songTitle }: ListenLinksProps) {
  const t = useMessages();
  const { colors, spacing } = useTheme();
  const listen = useListenLinks(links);
  if (!listen) return null;
  return (
    <View style={{ gap: spacing[1] }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing[2] }}>
        {listen.actions.map((action) => (
          <Button
            key={action.provider}
            label={action.label}
            {...(songTitle && {
              accessibilityLabel: action.nameFor(songTitle),
            })}
            variant="outline"
            icon={brandIcons[action.provider]}
            disabled={listen.offline}
            grow
            onPress={() => void action.open()}
          />
        ))}
      </View>
      {listen.offline && <Muted>{t.media.needsNetwork}</Muted>}
      {listen.failure && (
        <Muted accessibilityLiveRegion="polite" style={{ color: colors.destructive }}>
          {listen.failure}
        </Muted>
      )}
    </View>
  );
}
