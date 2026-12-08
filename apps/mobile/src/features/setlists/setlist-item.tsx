import type { SongLookup } from '@missa/app-core';
import { useCreateItemKey, useMessages } from '@missa/app-core';
import {
  LITURGICAL_MOMENTS,
  type LiturgicalMoment,
  type SetlistDraftAction,
  type SetlistItem,
} from '@missa/domain';
import { ArrowDown, ArrowUp, Copy, Trash2 } from 'lucide-react-native';
import { View } from 'react-native';
import { useTheme } from '../../theme/theme';
import { Button } from '../../ui/button';
import { KeyStepper } from '../../ui/key-stepper';
import { Panel } from '../../ui/panel';
import { SelectField } from '../../ui/select-field';
import { Muted } from '../../ui/text';
import { SongTitle, titleOf } from './song-title';
import { ListenLinks } from '../../ui/listen-links';

const NO_MOMENT = 'none';
type MomentValue = LiturgicalMoment | typeof NO_MOMENT;

interface SetlistItemCardProps {
  readonly item: SetlistItem;
  readonly position: number;
  readonly isFirst: boolean;
  readonly isLast: boolean;
  readonly lookup: SongLookup;
  readonly dispatch: (action: SetlistDraftAction) => void;
  /** No retiro a música já está sob o nome do momento: não há o que escolher. */
  readonly inNamedMoment?: boolean;
}

export function SetlistItemCard(props: SetlistItemCardProps) {
  const t = useMessages();
  const MOMENT_OPTIONS: ReadonlyArray<{ value: MomentValue; label: string }> = [
    { value: NO_MOMENT, label: t.setlist.noMoment },
    ...LITURGICAL_MOMENTS.map((moment) => ({ value: moment, label: t.moments[moment] })),
  ];
  const { item, position, isFirst, isLast, lookup, dispatch } = props;
  const { spacing } = useTheme();
  const createItemKey = useCreateItemKey();
  const title = titleOf(lookup, t);
  const { itemKey } = item;
  const originalKey =
    (lookup.status === 'ready'
      ? lookup.detail.versions.find((v) => v.id === item.songVersionId)?.originalKey
      : undefined) ?? item.eventKey;

  return (
    <Panel>
      <Muted>{position}.</Muted>
      <SongTitle lookup={lookup} songId={item.songId} />
      {lookup.status === 'ready' && (
        <ListenLinks links={lookup.detail.song.links} songTitle={title} />
      )}
      {!props.inNamedMoment && (
        <SelectField
          label={t.setlist.momentOf(title)}
          value={item.moment ?? NO_MOMENT}
          options={MOMENT_OPTIONS}
          onChange={(value) =>
            dispatch({ type: 'set-moment', itemKey, moment: value === NO_MOMENT ? null : value })
          }
        />
      )}
      <KeyStepper
        label={t.setlist.keyOf(title)}
        value={item.eventKey}
        originalKey={originalKey}
        onChange={(key) => dispatch({ type: 'set-key', itemKey, key })}
      />
      <View style={{ flexDirection: 'row', gap: spacing[2] }}>
        <Button
          label={t.setlist.moveUp(title)}
          variant="outline"
          icon={ArrowUp}
          iconOnly
          disabled={isFirst}
          onPress={() => dispatch({ type: 'move', itemKey, offset: -1 })}
        />
        <Button
          label={t.setlist.moveDown(title)}
          variant="outline"
          icon={ArrowDown}
          iconOnly
          disabled={isLast}
          onPress={() => dispatch({ type: 'move', itemKey, offset: 1 })}
        />
        <Button
          label={t.setlist.repeat(title)}
          variant="outline"
          icon={Copy}
          iconOnly
          onPress={() => dispatch({ type: 'repeat', itemKey, newItemKey: createItemKey() })}
        />
        <Button
          label={t.setlist.remove(title)}
          variant="outline"
          icon={Trash2}
          iconOnly
          onPress={() => dispatch({ type: 'remove', itemKey })}
        />
      </View>
    </Panel>
  );
}
