import type { Song } from '@missa/chords';
import type { NativeTheme } from '@missa/design-tokens';
import { StyleSheet, Text, View } from 'react-native';

export function ChordSheet({ song, theme }: { song: Song; theme: NativeTheme }) {
  const { colors, fontSize, spacing } = theme;
  return (
    <View style={{ gap: spacing[2] }}>
      {song.sections.map((section, sectionIndex) => (
        <View key={sectionIndex} style={{ gap: spacing[2] }}>
          {section.label && <Text style={{ color: colors.textMuted }}>{section.label}</Text>}
          {section.lines.map((line, lineIndex) => {
            if (line.kind === 'empty')
              return <View key={lineIndex} style={{ height: spacing[3] }} />;
            if (line.kind === 'comment')
              return (
                <Text key={lineIndex} style={{ color: colors.textMuted }}>
                  {line.text}
                </Text>
              );
            return (
              <View
                key={lineIndex}
                style={styles.line}
                accessible
                accessibilityLabel={line.segments
                  .flatMap(({ chord, lyric }) => [chord?.text, lyric.trim()].filter(Boolean))
                  .join(', ')}
              >
                {line.segments.map((segment, segmentIndex) => (
                  <View key={segmentIndex} style={styles.segment}>
                    <Text style={{ color: colors.chord, fontSize: fontSize.md, fontWeight: '700' }}>
                      {segment.chord?.text ?? ' '}
                    </Text>
                    <Text style={{ color: colors.text, fontSize: fontSize.md }}>
                      {segment.lyric}
                    </Text>
                  </View>
                ))}
              </View>
            );
          })}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  line: { flexDirection: 'row', flexWrap: 'wrap' },
  segment: { maxWidth: '100%', flexShrink: 1 },
});
