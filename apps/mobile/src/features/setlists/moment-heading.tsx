import { useMessages, type MomentsEditor } from '@missa/app-core';
import { hasMoment, MOMENT_NAME_MAX_LENGTH, momentKey, normalizeMomentName } from '@missa/domain';
import { ArrowDown, ArrowUp, Pencil, Trash2 } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';
import { useTheme } from '../../theme/theme';
import { Button } from '../../ui/button';
import { ConfirmDialog } from '../../ui/confirm-dialog';
import { Rubric } from '../../ui/text';
import { TextField } from '../../ui/text-field';

interface MomentHeadingProps {
  /** `null` para as músicas sem momento, que não se renomeiam nem mudam de lugar juntas. */
  readonly momentName: string | null;
  readonly songs: number;
  readonly isFirst: boolean;
  readonly isLast: boolean;
  readonly editor: MomentsEditor;
}

/** O nome do momento e o que se faz com ele, no repertório e no template. */
export function MomentHeading({ momentName, songs, isFirst, isLast, editor }: MomentHeadingProps) {
  const t = useMessages();
  const { spacing } = useTheme();
  const [renaming, setRenaming] = useState(false);
  return (
    <>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing[2] }}>
        <View style={{ flex: 1 }} accessibilityRole="header">
          <Rubric testID="moment-title">{momentName ?? t.setlist.noMoment}</Rubric>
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
            <RemoveMoment
              name={momentName}
              songs={songs}
              onRemove={(keepSongs) =>
                editor.dispatch({ type: 'remove-moment', momentName, keepSongs })
              }
            />
          </>
        )}
      </View>
      {renaming && momentName !== null && (
        <RenameMoment momentName={momentName} editor={editor} onClose={() => setRenaming(false)} />
      )}
    </>
  );
}

/** Com músicas, pergunta antes se elas ficam sem momento ou saem junto (BR74). */
export function RemoveMoment({
  name,
  songs,
  onRemove,
}: {
  /** Como aparece na tela. */
  name: string;
  songs: number;
  onRemove: (keepSongs: boolean) => void;
}) {
  const t = useMessages();
  const [asking, setAsking] = useState(false);
  const label = t.setlist.removeMoment(name);
  return (
    <>
      <Button
        label={label}
        variant="outline"
        icon={Trash2}
        iconOnly
        onPress={() => (songs === 0 ? onRemove(false) : setAsking(true))}
      />
      {asking && (
        <ConfirmDialog
          title={label}
          message={t.setlist.removeMomentSongs(songs)}
          alternative={{ label: t.setlist.keepSongs, onPress: () => onRemove(true) }}
          confirmLabel={t.setlist.removeSongsToo(songs)}
          confirmVariant="destructive"
          onConfirm={() => onRemove(false)}
          onClose={() => setAsking(false)}
        />
      )}
    </>
  );
}

function RenameMoment({
  momentName,
  editor,
  onClose,
}: {
  momentName: string;
  editor: MomentsEditor;
  onClose: () => void;
}) {
  const t = useMessages();
  const { spacing } = useTheme();
  const [name, setName] = useState(momentName);
  const [error, setError] = useState<string | null>(null);

  const save = () => {
    const key = momentKey(normalizeMomentName(name));
    if (!key) return setError(t.setlist.missingMomentName);
    const taken = key !== momentKey(momentName) && hasMoment(editor.draft, name);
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
