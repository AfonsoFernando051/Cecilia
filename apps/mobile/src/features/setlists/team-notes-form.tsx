import { useMessages, useTeamNoteForm } from '@missa/app-core';
import { NOTE_AUDIENCES, type NoteAudience, type TeamNote } from '@missa/domain';
import { View } from 'react-native';
import { useTheme } from '../../theme/theme';
import { Button } from '../../ui/button';
import { Panel } from '../../ui/panel';
import { SelectField } from '../../ui/select-field';
import { TextField } from '../../ui/text-field';
import { Body, Heading, Muted } from '../../ui/text';
import { useFocusOnOpen } from '../../ui/use-focus-on-open';

interface TeamNotesFormProps {
  readonly title: string;
  readonly notes: readonly TeamNote[];
  readonly onChange: (audience: NoteAudience, text: string) => void;
  readonly onClose: () => void;
}

/** As anotações da equipe numa música do rascunho (BR70). */
export function TeamNotesForm({ title, notes, onChange, onClose }: TeamNotesFormProps) {
  const t = useMessages();
  const { spacing } = useTheme();
  const heading = useFocusOnOpen();
  const form = useTeamNoteForm({ notes, onChange });
  const nameOf = (audience: NoteAudience) =>
    audience === 'everyone' ? t.notes.everyone : t.roster.functions[audience];
  return (
    <Panel>
      <Heading ref={heading}>{t.notes.teamOf(title)}</Heading>
      <Muted>{t.notes.teamHint}</Muted>
      {notes.map(({ audience, text }) => (
        <View key={audience} style={{ gap: spacing[1] }}>
          <Body>{`${nameOf(audience)}: ${text}`}</Body>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing[2] }}>
            <Button
              label={t.notes.change}
              accessibilityLabel={t.notes.edit(nameOf(audience))}
              variant="ghost"
              onPress={() => form.chooseAudience(audience)}
            />
            <Button
              label={t.notes.take}
              accessibilityLabel={t.notes.remove(nameOf(audience))}
              variant="ghost"
              onPress={() => form.remove(audience)}
            />
          </View>
        </View>
      ))}
      <SelectField
        label={t.notes.audience}
        value={form.audience}
        options={NOTE_AUDIENCES.map((audience) => ({ value: audience, label: nameOf(audience) }))}
        onChange={form.chooseAudience}
      />
      <TextField
        label={t.notes.text}
        hint={t.notes.textHint(form.maxLength)}
        maxLength={form.maxLength}
        value={form.text}
        onChangeText={form.write}
      />
      <Button label={t.notes.save} disabled={!form.canSave} onPress={form.save} />
      <Button label={t.common.close} variant="ghost" onPress={onClose} />
    </Panel>
  );
}
