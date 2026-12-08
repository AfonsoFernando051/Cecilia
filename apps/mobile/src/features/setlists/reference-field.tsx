import { useReferenceEditor } from '@missa/app-core';
import {
  MEDIA_REFERENCE_MAX_LENGTH,
  type SetlistDraftAction,
  type SetlistItem,
} from '@missa/domain';
import { Link2 } from 'lucide-react-native';
import { View } from 'react-native';
import { useTheme } from '../../theme/theme';
import { Button } from '../../ui/button';
import { Muted } from '../../ui/text';
import { TextField } from '../../ui/text-field';

interface ReferenceFieldProps {
  readonly item: SetlistItem;
  readonly title: string;
  readonly dispatch: (action: SetlistDraftAction) => void;
}

/** Gravação que o grupo ouve para ensaiar este item (ADR-026). */
export function ReferenceField({ item, title, dispatch }: ReferenceFieldProps) {
  const { spacing } = useTheme();
  const reference = useReferenceEditor(item, dispatch);
  const row = { flexDirection: 'row', flexWrap: 'wrap', gap: spacing[2] } as const;

  if (reference.editing) {
    return (
      <View style={{ gap: spacing[2] }}>
        <TextField
          label={`Link de referência de ${title}`}
          placeholder="Link do YouTube ou do Spotify"
          keyboardType="url"
          autoCapitalize="none"
          autoCorrect={false}
          maxLength={MEDIA_REFERENCE_MAX_LENGTH}
          value={reference.text}
          error={reference.error}
          onChangeText={reference.change}
          onSubmitEditing={reference.confirm}
        />
        <View style={row}>
          <Button label="Usar link" onPress={reference.confirm} />
          <Button label="Cancelar" variant="ghost" onPress={reference.cancel} />
        </View>
      </View>
    );
  }

  if (!reference.provider) {
    return (
      <Button
        label="Link de referência"
        accessibilityLabel={`Adicionar link de referência de ${title}`}
        variant="ghost"
        icon={Link2}
        onPress={reference.open}
      />
    );
  }

  return (
    <View style={{ gap: spacing[1] }}>
      <Muted>{`Referência: ${reference.provider}`}</Muted>
      <View style={row}>
        <Button
          label="Alterar"
          accessibilityLabel={`Alterar link de ${title}`}
          variant="ghost"
          onPress={reference.open}
        />
        <Button
          label="Remover"
          accessibilityLabel={`Remover link de ${title}`}
          variant="ghost"
          onPress={reference.remove}
        />
      </View>
    </View>
  );
}
