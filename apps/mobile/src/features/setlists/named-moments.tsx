import { useMessages, useNewMoment } from '@missa/app-core';
import type { SetlistEditorController, SongLookup } from '@missa/app-core';
import {
  draftMoments,
  MOMENT_NAME_MAX_LENGTH,
  type MomentGroup,
  type NamedMomentsEvent,
  type SetlistItem,
} from '@missa/domain';
import { View } from 'react-native';
import { useTheme } from '../../theme/theme';
import { Button } from '../../ui/button';
import { Muted } from '../../ui/text';
import { TextField } from '../../ui/text-field';
import { MomentHeading } from './moment-heading';
import { PlayMoment } from './play-moment';
import { SetlistItemRow } from './setlist-item';

interface NamedMomentsProps {
  readonly eventType: NamedMomentsEvent;
  readonly editor: SetlistEditorController;
  readonly lookup: (songId: string) => SongLookup;
  /** Abre o catálogo para colocar uma música no momento. */
  readonly onAddSong: (momentName: string) => void;
}

/** Momentos com nome livre, cada um com quantas músicas precisar (ADR-025). */
export function NamedMoments(props: NamedMomentsProps) {
  const t = useMessages();
  const { eventType, editor, onAddSong } = props;
  const { spacing } = useTheme();
  const groups = draftMoments(editor.draft);
  const names = groups.flatMap(({ momentName }) => momentName ?? []);
  const newMoment = useNewMoment(editor);
  const { typed } = newMoment;

  return (
    <View style={{ gap: spacing[4] }}>
      {groups.map((group, index) => (
        <Moment
          key={group.momentName ?? group.items[0]?.itemKey}
          {...props}
          group={group}
          names={names}
          isFirst={index === 0}
          isLast={index === groups.length - 1}
        />
      ))}
      <TextField
        label={t.setlist.newMomentName}
        placeholder={t.setlist.newMomentExample[eventType]}
        maxLength={MOMENT_NAME_MAX_LENGTH}
        value={newMoment.name}
        error={newMoment.error}
        onChangeText={newMoment.change}
      />
      <Button
        label={t.setlist.addMoment}
        variant="outline"
        disabled={!typed}
        onPress={newMoment.add}
      />
      <Button
        label={t.setlist.chooseFirstSong}
        variant="outline"
        disabled={!typed}
        onPress={() => {
          onAddSong(typed);
          newMoment.clear();
        }}
      />
    </View>
  );
}

interface MomentProps extends NamedMomentsProps {
  readonly group: MomentGroup;
  /** Todos os momentos, para mover uma música entre eles. */
  readonly names: readonly string[];
  readonly isFirst: boolean;
  readonly isLast: boolean;
}

function Moment({ group, names, isFirst, isLast, editor, lookup, onAddSong }: MomentProps) {
  const t = useMessages();
  const { momentName } = group;
  const { spacing } = useTheme();
  const title = momentName ?? t.setlist.noMoment;
  const position = (item: SetlistItem) => editor.draft.items.indexOf(item) + 1;

  return (
    <View testID={`moment-${title}`} style={{ gap: spacing[2] }}>
      <MomentHeading
        momentName={momentName}
        songs={group.items.length}
        isFirst={isFirst}
        isLast={isLast}
        editor={editor}
      />
      <PlayMoment name={title} items={group.items} />
      {group.items.length === 0 && <Muted>{t.setlist.emptyMoment}</Muted>}
      {group.items.map((item, index) => (
        <SetlistItemRow
          key={item.itemKey}
          item={item}
          position={position(item)}
          isFirst={index === 0}
          isLast={index === group.items.length - 1}
          lookup={lookup(item.songId)}
          dispatch={editor.dispatch}
          namedMoments={names}
        />
      ))}
      {momentName !== null && (
        <Button
          label={t.setlist.addSong}
          accessibilityLabel={t.setlist.addSongTo(momentName)}
          variant="outline"
          onPress={() => onAddSong(momentName)}
        />
      )}
    </View>
  );
}
