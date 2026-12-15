import {
  sharedSetlistCodeFromText,
  useMessages,
  type SetlistEditorController,
} from '@missa/app-core';
import type { EventType } from '@missa/domain';
import { useState } from 'react';
import { View } from 'react-native';
import { useTheme } from '../../theme/theme';
import { BottomSheet } from '../../ui/bottom-sheet';
import { Button } from '../../ui/button';
import { ErrorState, LoadingState } from '../../ui/states';
import { Muted } from '../../ui/text';
import { TextField } from '../../ui/text-field';

/** Copia para um repertório vazio o que um link recebido abre, do mesmo tipo de evento (BR40). */
export function SetlistSharedReuse({
  editor,
  eventType,
}: {
  editor: SetlistEditorController;
  eventType: EventType;
}) {
  const t = useMessages().sharedSetlist.useInEvent;
  const { spacing } = useTheme();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [invalid, setInvalid] = useState(false);

  const copy = () => {
    const code = sharedSetlistCodeFromText(text);
    setInvalid(!code);
    if (code) void editor.reuseFromShared(code, eventType);
  };

  return (
    <>
      <Button
        label={t.action}
        variant="outline"
        disabled={editor.pending}
        onPress={() => setOpen(true)}
      />
      {open && (
        <BottomSheet title={t.action} onClose={() => setOpen(false)} closeDisabled={editor.pending}>
          <View style={{ gap: spacing[2] }}>
            <Muted>{t.hint}</Muted>
            <TextField
              label={t.linkLabel}
              value={text}
              onChangeText={setText}
              autoCapitalize="none"
              autoCorrect={false}
              error={invalid ? t.invalidLink : undefined}
            />
            {editor.failure !== null && <ErrorState error={editor.failure} />}
            {editor.pending && <LoadingState label={t.copying} />}
            <Button label={t.copy} disabled={editor.pending} onPress={copy} />
          </View>
        </BottomSheet>
      )}
    </>
  );
}
