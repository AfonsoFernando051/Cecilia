import { useMessages, usePersonalNote } from '@missa/app-core';
import { Text, View } from 'react-native';
import { fonts, useTheme } from '../../theme/theme';
import { Button } from '../../ui/button';
import { AlertMessage } from '../../ui/states';
import { TextField } from '../../ui/text-field';
import { Body } from '../../ui/text';

interface PersonalNoteProps {
  readonly songId: string | undefined;
  /** O texto que veio na cópia do aparelho, para ler sem rede. */
  readonly kept?: string | undefined;
  /** No modo foco só se lê. */
  readonly readOnly: boolean;
}

/** O lembrete que só a própria pessoa lê nesta música (BR71). */
export function PersonalNote({ songId, kept, readOnly }: PersonalNoteProps) {
  const t = useMessages();
  const { spacing } = useTheme();
  const note = usePersonalNote(songId, kept);
  if (note.draft !== null && !readOnly) {
    return (
      <View style={{ gap: spacing[2] }}>
        <TextField
          autoFocus
          multiline
          label={t.notes.personal}
          hint={t.notes.personalHint}
          maxLength={note.maxLength}
          value={note.draft}
          onChangeText={note.write}
          style={{ fontFamily: fonts.regular }}
        />
        {note.failure && <AlertMessage>{note.failure}</AlertMessage>}
        <Button
          label={note.saving ? t.common.saving : t.notes.savePersonal}
          disabled={note.saving}
          onPress={note.save}
        />
        <Button
          label={t.common.cancel}
          variant="ghost"
          disabled={note.saving}
          onPress={note.cancel}
        />
      </View>
    );
  }
  const editable = note.canWrite && !readOnly;
  if (!note.text && !editable) return null;
  return (
    <View style={{ gap: spacing[1], alignItems: 'flex-start' }}>
      {note.text !== '' && (
        <Body>
          <Text style={{ fontFamily: fonts.bold }}>{t.notes.personal}:</Text> {note.text}
        </Body>
      )}
      {editable && (
        <Button
          label={note.text ? t.notes.editPersonal : t.notes.writePersonal}
          variant="ghost"
          onPress={note.edit}
        />
      )}
    </View>
  );
}
