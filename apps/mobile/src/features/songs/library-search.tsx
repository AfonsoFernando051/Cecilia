import { MAX_QUERY_LENGTH, useMessages, useSearchDraft } from '@missa/app-core';
import { Search } from 'lucide-react-native';
import { TextInput, View } from 'react-native';
import { fonts, useTheme } from '../../theme/theme';
import { Strong } from '../../ui/text';

const FIELD_HEIGHT = 56;
const ICON_SIZE = 20;

interface LibrarySearchProps {
  /** A busca que a tela guarda. */
  readonly query: string;
  /** O que o campo busca; sem ele, a Biblioteca inteira. */
  readonly label?: string;
  readonly onSearch: (query: string) => void;
}

/** O campo de busca da Biblioteca: busca quando a pessoa para de digitar ou toca em "Buscar". */
export function LibrarySearch({ query, label: given, onSearch }: LibrarySearchProps) {
  const t = useMessages();
  const label = given ?? t.library.search;
  const { colors, spacing, radius, fontSize } = useTheme();
  const { draft, change, submit } = useSearchDraft(query, onSearch);
  return (
    <View style={{ gap: spacing[2] }}>
      <Strong importantForAccessibility="no" style={{ fontSize: fontSize.sm }}>
        {label}
      </Strong>
      <View style={{ justifyContent: 'center' }}>
        <TextInput
          accessibilityLabel={label}
          value={draft}
          onChangeText={change}
          onSubmitEditing={submit}
          returnKeyType="search"
          autoCapitalize="none"
          autoCorrect={false}
          maxLength={MAX_QUERY_LENGTH}
          style={{
            minHeight: FIELD_HEIGHT,
            borderWidth: 2,
            borderColor: colors.primary,
            borderRadius: radius.lg,
            // O texto começa depois da lupa.
            paddingLeft: spacing[4] + ICON_SIZE + spacing[3],
            paddingRight: spacing[4],
            backgroundColor: colors.card,
            color: colors.foreground,
            fontFamily: fonts.regular,
            // 16 px evita o zoom automático do iOS ao focar o campo.
            fontSize: fontSize.md,
          }}
        />
        <View pointerEvents="none" style={{ position: 'absolute', left: spacing[4] }}>
          <Search size={ICON_SIZE} strokeWidth={1.75} color={colors.mutedForeground} />
        </View>
      </View>
    </View>
  );
}
