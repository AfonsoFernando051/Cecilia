import type { SetlistEditorController, SongLookup } from '@missa/app-core';
import { useMessages } from '@missa/app-core';
import {
  groupByMassMoment,
  LITURGICAL_MOMENTS,
  liturgicalMomentsOf,
  massMoments,
  type LiturgicalDay,
  type LiturgicalMoment,
  type MassMomentGroup,
} from '@missa/domain';
import { Plus } from 'lucide-react-native';
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { useTheme } from '../../theme/theme';
import { Button } from '../../ui/button';
import { OptionSheet } from '../../ui/option-sheet';
import { Rubric } from '../../ui/text';
import { RemoveMoment } from './moment-heading';
import { SetlistItemRow } from './setlist-item';

interface MassMomentsProps {
  readonly editor: SetlistEditorController;
  readonly day: LiturgicalDay | null;
  /** No ensaio, a equipe escolhe os momentos (BR76); na missa, o dia os decide. */
  readonly chosen?: boolean;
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

/** Um momento: a rubrica e, embaixo, as músicas dele. */
export function MomentGroup({
  id,
  first,
  title,
  action,
  children,
}: {
  /** O código do rito ou o nome livre; `null` sem momento. */
  id: string | null;
  first: boolean;
  title: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  const { colors, spacing } = useTheme();
  return (
    <View
      testID={`moment-${id ?? 'none'}`}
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
export function MassMoments(props: MassMomentsProps) {
  const { editor, day, lookup, onAddSong, chosen = false } = props;
  const expected = chosen ? liturgicalMomentsOf(editor.draft.moments) : massMoments(day);
  const groups = groupByMassMoment(editor.draft.items, expected);
  const starts = firstPositions(groups);
  return (
    <>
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
            chosen={chosen}
          />
        ))}
      </MomentsPanel>
      {chosen && <AddMassMoment editor={editor} present={groups.map(({ moment }) => moment)} />}
    </>
  );
}

function EditedMoment({
  group,
  first,
  firstPosition,
  editor,
  lookup,
  onAddSong,
  chosen = false,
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
      id={moment}
      first={first}
      title={name}
      action={
        moment && (
          <>
            {add && items.length > 0 && (
              <Button
                label={t.setlist.addSongTo(name)}
                variant="ghost"
                icon={Plus}
                iconOnly
                onPress={add}
              />
            )}
            {chosen && (
              <RemoveMoment
                name={name}
                songs={items.length}
                onRemove={(keepSongs) =>
                  editor.dispatch({ type: 'remove-moment', momentName: moment, keepSongs })
                }
              />
            )}
          </>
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

/** Os momentos do rito que o ensaio ainda não tem. */
function AddMassMoment({
  editor,
  present,
}: {
  editor: SetlistEditorController;
  present: readonly (LiturgicalMoment | null)[];
}) {
  const t = useMessages();
  const [open, setOpen] = useState(false);
  const missing = LITURGICAL_MOMENTS.filter((moment) => !present.includes(moment));
  if (missing.length === 0) return null;
  return (
    <>
      <Button label={t.setlist.addMoment} variant="outline" onPress={() => setOpen(true)} />
      <OptionSheet<LiturgicalMoment | ''>
        title={t.setlist.massMomentToAdd}
        visible={open}
        value=""
        options={missing.map((moment) => ({ value: moment, label: t.moments[moment] }))}
        onSelect={(momentName) => editor.dispatch({ type: 'add-moment', momentName })}
        onClose={() => setOpen(false)}
      />
    </>
  );
}
