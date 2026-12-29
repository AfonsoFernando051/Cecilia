import { useMessages } from '@missa/app-core';
import type { SetlistEditorController, SongLookup } from '@missa/app-core';
import {
  groupByMoment,
  MOMENT_NAME_MAX_LENGTH,
  momentKey,
  normalizeMomentName,
  type MomentGroup,
  type NamedMomentsEvent,
  type SetlistItem,
} from '@missa/domain';
import { ArrowDown, ArrowUp, Pencil } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';
import { useTheme } from '../../theme/theme';
import { Button } from '../../ui/button';
import { Rubric } from '../../ui/text';
import { TextField } from '../../ui/text-field';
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
  const groups = groupByMoment(editor.draft.items);
  const [name, setName] = useState('');
  const typed = normalizeMomentName(name);

  return (
    <View style={{ gap: spacing[4] }}>
      {groups.map((group, index) => (
        <Moment
          key={group.momentName ?? group.items[0]?.itemKey}
          {...props}
          group={group}
          isFirst={index === 0}
          isLast={index === groups.length - 1}
        />
      ))}
      <TextField
        label={t.setlist.newMomentName}
        placeholder={t.setlist.newMomentExample[eventType]}
        maxLength={MOMENT_NAME_MAX_LENGTH}
        value={name}
        onChangeText={setName}
      />
      <Button
        label={t.setlist.chooseFirstSong}
        variant="outline"
        disabled={!typed}
        onPress={() => {
          onAddSong(typed);
          setName('');
        }}
      />
    </View>
  );
}

interface MomentProps extends NamedMomentsProps {
  readonly group: MomentGroup;
  readonly isFirst: boolean;
  readonly isLast: boolean;
}

function Moment({ group, isFirst, isLast, editor, lookup, onAddSong }: MomentProps) {
  const t = useMessages();
  const { momentName } = group;
  const { spacing } = useTheme();
  const [renaming, setRenaming] = useState(false);
  const title = momentName ?? t.setlist.noMoment;
  const position = (item: SetlistItem) => editor.draft.items.indexOf(item) + 1;

  return (
    <View testID={`moment-${title}`} style={{ gap: spacing[2] }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing[2] }}>
        <View style={{ flex: 1 }} accessibilityRole="header">
          <Rubric testID="moment-title">{title}</Rubric>
        </View>
        {momentName !== null && (
          <>
            <Button
              label={t.setlist.renameMoment(momentName)}
              variant="outline"
              icon={Pencil}
              iconOnly
              onPress={() => setRenaming(true)}
            />
            <Button
              label={t.setlist.moveMomentUp(momentName)}
              variant="outline"
              icon={ArrowUp}
              iconOnly
              disabled={isFirst}
              onPress={() => editor.dispatch({ type: 'move-moment', momentName, offset: -1 })}
            />
            <Button
              label={t.setlist.moveMomentDown(momentName)}
              variant="outline"
              icon={ArrowDown}
              iconOnly
              disabled={isLast}
              onPress={() => editor.dispatch({ type: 'move-moment', momentName, offset: 1 })}
            />
          </>
        )}
      </View>
      {renaming && momentName !== null && (
        <RenameMoment momentName={momentName} editor={editor} onClose={() => setRenaming(false)} />
      )}
      {group.items.map((item, index) => (
        <SetlistItemRow
          key={item.itemKey}
          item={item}
          position={position(item)}
          isFirst={index === 0}
          isLast={index === group.items.length - 1}
          lookup={lookup(item.songId)}
          dispatch={editor.dispatch}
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

function RenameMoment({
  momentName,
  editor,
  onClose,
}: {
  momentName: string;
  editor: SetlistEditorController;
  onClose: () => void;
}) {
  const t = useMessages();
  const { spacing } = useTheme();
  const [name, setName] = useState(momentName);
  const [error, setError] = useState<string | null>(null);

  const save = () => {
    const key = momentKey(normalizeMomentName(name));
    if (!key) return setError(t.setlist.missingMomentName);
    const taken =
      key !== momentKey(momentName) &&
      editor.draft.items.some((item) => momentKey(item.momentName) === key);
    if (taken) return setError(t.setlist.momentNameTaken);
    editor.dispatch({ type: 'rename-moment', from: momentName, to: name });
    onClose();
  };

  return (
    <View style={{ gap: spacing[2] }}>
      <TextField
        label={t.setlist.newNameOf(momentName)}
        maxLength={MOMENT_NAME_MAX_LENGTH}
        value={name}
        error={error}
        onChangeText={setName}
      />
      <Button label={t.setlist.saveName} onPress={save} />
      <Button label={t.common.cancel} variant="ghost" onPress={onClose} />
    </View>
  );
}
