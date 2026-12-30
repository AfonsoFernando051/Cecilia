import { useMessages, type SetlistNavigation } from '@missa/app-core';
import { momentTitle } from '@missa/domain';
import { Check, ChevronDown } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { useTheme } from '../../theme/theme';
import { BottomSheet } from '../../ui/bottom-sheet';
import { Body, Muted, Rubric, Strong } from '../../ui/text';
import { StagePosition } from './stage-controls';

interface MomentPickerProps {
  readonly navigation: SetlistNavigation;
  readonly songs: readonly { readonly itemKey: string; readonly songTitle: string }[];
}

/**
 * A posição e o momento, que abrem a escolha do que tocar (BR82): o repertório todo ou um momento.
 * O momento da música em tela mostra as músicas dele, para ir direto a uma.
 */
export function MomentPicker({ navigation, songs }: MomentPickerProps) {
  const t = useMessages();
  const { colors, spacing, touchTarget } = useTheme();
  const [open, setOpen] = useState(false);
  const { moments, momentIndex, momentOnly, index } = navigation;
  const titleOf = (moment: (typeof moments)[number]) =>
    momentTitle(moment, t.moments) ?? t.setlist.noMoment;
  const current = moments[momentIndex];
  const position = t.musician.position(navigation.position, navigation.total);
  const title = current ? titleOf(current) : null;
  const choose = (action: () => void) => () => {
    action();
    setOpen(false);
  };

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={[position, title, t.musician.choosePlayed].filter(Boolean).join('. ')}
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen(true)}
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: spacing[2],
          minHeight: touchTarget,
          maxWidth: '100%',
        }}
      >
        <View style={{ flexShrink: 1 }}>
          <StagePosition position={position} moment={title} />
        </View>
        <ChevronDown size={18} strokeWidth={1.75} color={colors.primary} />
      </Pressable>
      {open && (
        <BottomSheet
          title={t.musician.choosePlayed}
          onClose={() => setOpen(false)}
          maxHeight="75%"
          testID="moment-picker"
        >
          <Choice
            label={t.musician.wholeSetlist}
            count={songs.length}
            chosen={!momentOnly}
            onChoose={choose(navigation.playAll)}
          />
          <Rubric style={{ marginTop: spacing[3] }}>{t.musician.onlyOneMoment}</Rubric>
          {moments.map((moment, momentPosition) => (
            <View key={moment.start}>
              <Choice
                label={titleOf(moment)}
                count={moment.length}
                chosen={momentOnly && momentPosition === momentIndex}
                onChoose={choose(() => navigation.playMoment(momentPosition))}
              />
              {momentPosition === momentIndex && moment.length > 1 && (
                <View
                  style={{
                    marginLeft: spacing[3],
                    borderLeftWidth: 1,
                    borderLeftColor: colors.border,
                  }}
                >
                  {songs
                    .slice(moment.start, moment.start + moment.length)
                    .map(({ itemKey, songTitle }, offset) => {
                      const here = moment.start + offset === index;
                      return (
                        <Pressable
                          key={itemKey}
                          accessibilityRole="button"
                          accessibilityLabel={songTitle}
                          accessibilityState={{ selected: here }}
                          onPress={choose(() => navigation.goTo(moment.start + offset))}
                          style={{
                            minHeight: touchTarget,
                            justifyContent: 'center',
                            paddingHorizontal: spacing[3],
                          }}
                        >
                          {here ? <Strong>{songTitle}</Strong> : <Muted>{songTitle}</Muted>}
                        </Pressable>
                      );
                    })}
                </View>
              )}
            </View>
          ))}
        </BottomSheet>
      )}
    </>
  );
}

function Choice({
  label,
  count,
  chosen,
  onChoose,
}: {
  readonly label: string;
  readonly count: number;
  readonly chosen: boolean;
  readonly onChoose: () => void;
}) {
  const t = useMessages();
  const { colors, spacing, radius, touchTarget } = useTheme();
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityLabel={`${label}, ${t.musician.songCount(count)}`}
      accessibilityState={{ checked: chosen }}
      onPress={onChoose}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing[3],
        minHeight: touchTarget,
        paddingHorizontal: spacing[2],
        borderRadius: radius.md,
        backgroundColor: chosen ? colors.secondary : 'transparent',
      }}
    >
      <Body style={{ flex: 1 }}>{label}</Body>
      <Muted>{t.musician.songCount(count)}</Muted>
      {chosen ? (
        <Check size={20} strokeWidth={1.75} color={colors.primary} />
      ) : (
        <View style={{ width: 20 }} />
      )}
    </Pressable>
  );
}
