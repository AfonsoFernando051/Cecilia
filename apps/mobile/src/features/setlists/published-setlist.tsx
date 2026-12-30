import { shapeKey } from '@missa/chords';
import type { SongLookup } from '@missa/app-core';
import { useMessages, useSongDetails } from '@missa/app-core';
import {
  groupByMassMoment,
  momentTitle,
  type EventType,
  type SetlistItem,
  type SetlistRevision,
} from '@missa/domain';
import { Text, View } from 'react-native';
import { fonts, useTheme } from '../../theme/theme';
import { ListenSheet } from '../../ui/listen-sheet';
import { TeamNoteList } from '../../ui/team-note-list';
import { Rubric } from '../../ui/text';
import { firstPositions, MomentGroup, MomentsPanel } from './mass-moments';
import { ItemLine } from './setlist-item';
import { SongTitle, titleOf } from './song-title';

function PublishedItem({
  item,
  position,
  first,
  lookup,
  showMoment,
}: {
  item: SetlistItem;
  position: number;
  first: boolean;
  lookup: SongLookup;
  /** Fora da missa agrupada, o nome do momento (do retiro) vai junto da música. */
  showMoment: boolean;
}) {
  const t = useMessages();
  const { colors, spacing } = useTheme();
  const capoSummary = item.capo
    ? t.capo.summary(item.eventKey, item.capo, shapeKey(item.eventKey, item.capo))
    : null;
  const moment = showMoment ? momentTitle(item, t.moments) : null;
  return (
    <ItemLine position={position} first={first}>
      {moment && <Rubric>{moment}</Rubric>}
      <SongTitle lookup={lookup} item={item} />
      <View
        style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing[3] }}
      >
        {lookup.status === 'ready' && (
          <ListenSheet links={lookup.detail.song.links} songTitle={titleOf(lookup, t)} />
        )}
        <Text
          accessibilityLabel={capoSummary ?? t.setlist.keyNamed(item.eventKey)}
          style={{ color: colors.chord, fontFamily: fonts.monoBold, fontSize: 16 }}
        >
          {capoSummary ?? item.eventKey}
        </Text>
      </View>
      <TeamNoteList notes={item.notes ?? []} />
    </ItemLine>
  );
}

/** Leitura da revisão publicada (RF16); na missa, agrupada pelos momentos do rito. */
export function PublishedSetlist({
  revision,
  eventType,
}: {
  revision: SetlistRevision;
  eventType: EventType;
}) {
  const t = useMessages();
  const lookup = useSongDetails(revision.items.map((item) => item.songId));
  // O ensaio com momentos da missa se lê como a missa (BR76).
  if (eventType === 'mass' || revision.momentsType === 'mass') {
    const groups = groupByMassMoment(revision.items, []);
    const starts = firstPositions(groups);
    return (
      <MomentsPanel>
        {groups.map((group, index) => (
          <MomentGroup
            key={group.moment ?? 'none'}
            moment={group.moment}
            first={index === 0}
            title={group.moment ? t.moments[group.moment] : t.setlist.noMoment}
          >
            {group.items.map((item, position) => (
              <PublishedItem
                key={item.itemKey}
                item={item}
                position={(starts[index] ?? 0) + position + 1}
                first={position === 0}
                lookup={lookup(item.songId)}
                showMoment={false}
              />
            ))}
          </MomentGroup>
        ))}
      </MomentsPanel>
    );
  }
  return (
    <MomentsPanel>
      {revision.items.map((item, index) => (
        <PublishedItem
          key={item.itemKey}
          item={item}
          position={index + 1}
          first={index === 0}
          lookup={lookup(item.songId)}
          showMoment
        />
      ))}
    </MomentsPanel>
  );
}
