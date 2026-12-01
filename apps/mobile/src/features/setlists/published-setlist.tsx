import { useSongDetails } from '@missa/app-core';
import { momentLabels, type SetlistRevision } from '@missa/domain';
import { View } from 'react-native';
import { fonts, useTheme } from '../../theme/theme';
import { Panel } from '../../ui/panel';
import { Rubric, Strong } from '../../ui/text';
import { SongTitle } from './song-title';

/** Leitura da revisão publicada (RF16). */
export function PublishedSetlist({ revision }: { revision: SetlistRevision }) {
  const { colors, spacing } = useTheme();
  const lookup = useSongDetails(revision.items.map((item) => item.songId));
  return (
    <View style={{ gap: spacing[2] }}>
      {revision.items.map((item) => (
        <Panel key={item.itemKey}>
          {item.moment && <Rubric>{momentLabels[item.moment]}</Rubric>}
          <SongTitle lookup={lookup(item.songId)} songId={item.songId} />
          <Strong style={{ color: colors.chord, fontFamily: fonts.monoBold }}>
            Tom {item.eventKey}
          </Strong>
        </Panel>
      ))}
    </View>
  );
}
