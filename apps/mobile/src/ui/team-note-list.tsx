import { useMessages } from '@missa/app-core';
import { notesForReader, type RosterFunction, type TeamNote } from '@missa/domain';
import { Text, View } from 'react-native';
import { fonts, useTheme } from '../theme/theme';
import { Body, Rubric } from './text';

interface TeamNoteListProps {
  readonly notes: readonly TeamNote[];
  /** O que a pessoa faz na escala: as anotações dela vêm primeiro, em destaque. */
  readonly ownFunctions?: readonly RosterFunction[] | undefined;
}

/** As orientações da equipe para uma música (BR70). */
export function TeamNoteList({ notes, ownFunctions = [] }: TeamNoteListProps) {
  const t = useMessages();
  const { colors, spacing } = useTheme();
  if (notes.length === 0) return null;
  return (
    <View accessibilityRole="list" accessibilityLabel={t.notes.team} style={{ gap: spacing[2] }}>
      {notesForReader(notes, ownFunctions).map(({ audience, text, highlighted }) => (
        <View
          key={audience}
          style={{
            paddingLeft: spacing[3],
            borderLeftWidth: highlighted ? 4 : 2,
            borderLeftColor: highlighted ? colors.primary : colors.border,
          }}
        >
          {highlighted && <Rubric>{t.notes.yours}</Rubric>}
          <Body>
            <Text style={{ fontFamily: fonts.bold }}>
              {audience === 'everyone' ? t.notes.everyone : t.roster.functions[audience]}:
            </Text>{' '}
            {text}
          </Body>
        </View>
      ))}
    </View>
  );
}
