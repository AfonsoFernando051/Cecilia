import { shapeKey } from '@missa/chords';
import type { SongLookup } from '@missa/app-core';
import { useMessages, useSongDetails } from '@missa/app-core';
import {
  groupByMassMoment,
  groupByMoment,
  type EventType,
  type SetlistItem,
  type SetlistRevision,
} from '@missa/domain';
import { Text, View } from 'react-native';
import { fonts, useTheme } from '../../theme/theme';
import { ListenSheet } from '../../ui/listen-sheet';
import { TeamNoteList } from '../../ui/team-note-list';
import { firstPositions, MomentGroup, MomentsPanel } from './mass-moments';
import { PlayMoment } from './play-moment';
import { ItemLine } from './setlist-item';
import { SongTitle, titleOf } from './song-title';

function PublishedItem({
  item,
  position,
  first,
  lookup,
}: {
  item: SetlistItem;
  position: number;
  first: boolean;
  lookup: SongLookup;
}) {
  const t = useMessages();
  const { colors, spacing } = useTheme();
  const capoSummary = item.capo
    ? t.capo.summary(item.eventKey, item.capo, shapeKey(item.eventKey, item.capo))
    : null;
  return (
    <ItemLine position={position} first={first}>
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

/** Leitura da revisão publicada (RF16); agrupada pelos momentos do rito ou com nome livre. */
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
  const rite = eventType === 'mass' || revision.momentsType === 'mass';
  const groups = rite
    ? groupByMassMoment(revision.items, []).map(({ moment, items }) => ({
        id: moment,
        title: moment && t.moments[moment],
        items,
      }))
    : groupByMoment(revision.items).map(({ momentName, items }) => ({
        id: momentName,
        title: momentName,
        items,
      }));
  if (rite || groups.some(({ title }) => title !== null)) {
    const starts = firstPositions(groups);
    return (
      <MomentsPanel>
        {groups.map(({ id, title, items }, index) => (
          <MomentGroup
            key={starts[index]}
            id={id}
            first={index === 0}
            title={title ?? t.setlist.noMoment}
          >
            {!rite && title !== null && <PlayMoment name={title} items={items} />}
            {items.map((item, position) => (
              <PublishedItem
                key={item.itemKey}
                item={item}
                position={(starts[index] ?? 0) + position + 1}
                first={position === 0}
                lookup={lookup(item.songId)}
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
        />
      ))}
    </MomentsPanel>
  );
}
