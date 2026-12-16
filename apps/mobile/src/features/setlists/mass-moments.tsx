import type { SetlistEditorController, SongLookup } from '@missa/app-core';
import { useMessages } from '@missa/app-core';
import {
  groupByMassMoment,
  massMoments,
  type LiturgicalDay,
  type LiturgicalMoment,
  type MassMomentGroup,
} from '@missa/domain';
import { Plus } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { useTheme } from '../../theme/theme';
import { Button } from '../../ui/button';
import { Rubric } from '../../ui/text';
import { SetlistItemRow } from './setlist-item';

interface MassMomentsProps {
  readonly editor: SetlistEditorController;
  readonly day: LiturgicalDay | null;
  readonly lookup: (songId: string) => SongLookup;
  /** Abre o catálogo para colocar uma música no momento. */
  readonly onAddSong: (moment: LiturgicalMoment) => void;
}

/** O começo de cada grupo na numeração corrida do repertório. */
export const firstPositions = (groups: readonly { items: readonly unknown[] }[]) =>
  groups.reduce<number[]>(
    (starts, group, index) => [...starts, (starts[index] ?? 0) + group.items.length],
    [0],
  );

/** Os momentos da missa num painel com filetes: o grupo é o rótulo da rubrica e as músicas. */
export function MomentsPanel({ children }: { children: ReactNode }) {
  const { colors, spacing, radius } = useTheme();
  return (
    <View
      style={{
        paddingHorizontal: spacing[4],
        borderWidth: 1,
        borderColor: colors.border,
        borderRadius: radius.xxl,
        backgroundColor: colors.card,
      }}
    >
      {children}
    </View>
  );
}

/** Um momento do rito: a rubrica e, embaixo, as músicas dele. */
export function MomentGroup({
  moment,
  first,
  title,
  action,
  children,
}: {
  moment: LiturgicalMoment | null;
  first: boolean;
  title: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  const { colors, spacing } = useTheme();
  return (
    <View
      testID={`moment-${moment ?? 'none'}`}
      style={{
        paddingVertical: spacing[3],
        borderTopWidth: first ? 0 : 1,
        borderTopColor: colors.border,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing[2] }}>
        <Rubric accessibilityRole="header" style={{ flex: 1 }}>
          {title}
        </Rubric>
        {action}
      </View>
      {children}
    </View>
  );
}

/** Repertório da missa em edição, agrupado pelos momentos do rito. */
export function MassMoments({ editor, day, lookup, onAddSong }: MassMomentsProps) {
  const groups = groupByMassMoment(editor.draft.items, massMoments(day));
  const starts = firstPositions(groups);
  return (
    <MomentsPanel>
      {groups.map((group, index) => (
        <EditedMoment
          key={group.moment ?? 'none'}
          group={group}
          first={index === 0}
          firstPosition={(starts[index] ?? 0) + 1}
          editor={editor}
          lookup={lookup}
          onAddSong={onAddSong}
        />
      ))}
    </MomentsPanel>
  );
}

function EditedMoment({
  group,
  first,
  firstPosition,
  editor,
  lookup,
  onAddSong,
}: Omit<MassMomentsProps, 'day'> & {
  group: MassMomentGroup;
  first: boolean;
  firstPosition: number;
}) {
  const t = useMessages();
  const { moment, items } = group;
  const name = moment ? t.moments[moment] : t.setlist.noMoment;
  const add = moment && (() => onAddSong(moment));
  return (
    <MomentGroup
      moment={moment}
      first={first}
      title={name}
      action={
        add &&
        items.length > 0 && (
          <Button
            label={t.setlist.addSongTo(name)}
            variant="ghost"
            icon={Plus}
            iconOnly
            onPress={add}
          />
        )
      }
    >
      {items.map((item, index) => (
        <SetlistItemRow
          key={item.itemKey}
          item={item}
          position={firstPosition + index}
          isFirst={index === 0}
          isLast={index === items.length - 1}
          lookup={lookup(item.songId)}
          dispatch={editor.dispatch}
          massMoment
        />
      ))}
      {add && items.length === 0 && (
        <View style={{ alignSelf: 'flex-start' }}>
          <Button label={t.setlist.addSongTo(name)} variant="ghost" icon={Plus} onPress={add} />
        </View>
      )}
    </MomentGroup>
  );
}
