import { useEventDateParts, useMessages } from '@missa/app-core';
import { paletteNames, type ThemeName } from '@missa/design-tokens';
import { Check } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Pressable, View, type ViewStyle } from 'react-native';
import { ThemeScope, useTheme, useThemeContext, type ThemePreference } from '../../theme/theme';
import { Panel } from '../../ui/panel';
import { Heading, Strong } from '../../ui/text';
import { CalendarPage } from '../events/calendar-page';

/** O Natal: uma data que todo mundo reconhece, na folhinha que mostra as cores. */
const SAMPLE_DATE = '2026-12-25T12:00:00.000Z';

/** O que cada opção mostra: o claro, o escuro ou, seguindo o aparelho, os dois. */
const THEMES = [
  { value: 'system', shows: ['light', 'dark'] },
  { value: 'light', shows: ['light'] },
  { value: 'dark', shows: ['dark'] },
] as const satisfies ReadonlyArray<{ value: ThemePreference; shows: readonly ThemeName[] }>;

/** O tema e as cores, guardados neste aparelho. */
export function AppearanceSection() {
  const t = useMessages();
  return (
    <View style={{ gap: 12 }}>
      <Heading>{t.profile.appearance}</Heading>
      <Panel>
        <ThemeChoice />
        <PaletteChoice />
      </Panel>
    </View>
  );
}

/** Claro, escuro ou como o aparelho estiver. */
function ThemeChoice() {
  const t = useMessages();
  const { colors, radius } = useTheme();
  const { preference, setPreference } = useThemeContext();
  return (
    <View style={{ gap: 8 }}>
      <Strong style={{ fontSize: 14 }}>{t.profile.shortTheme}</Strong>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {THEMES.map(({ value, shows }) => (
          <ChoiceCard
            key={value}
            label={t.profile.themes[value]}
            checked={preference === value}
            onChoose={() => setPreference(value)}
            style={{ flex: 1, gap: 8, padding: 8 }}
          >
            <View
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants"
              style={{
                flexDirection: 'row',
                minHeight: 64,
                overflow: 'hidden',
                borderWidth: 1,
                borderColor: colors.border,
                borderRadius: radius.md,
              }}
            >
              {shows.map((mode) => (
                <ThemeScope key={mode} name={mode}>
                  <PagePreview withLines={shows.length === 1} />
                </ThemeScope>
              ))}
            </View>
            <ChoiceName checked={preference === value} centered>
              {t.profile.themes[value]}
            </ChoiceName>
            {preference === value && <CheckMark />}
          </ChoiceCard>
        ))}
      </View>
    </View>
  );
}

/** Um pedaço de página nas cores reais do claro ou do escuro, seja qual for o tema em uso. */
function PagePreview({ withLines }: { readonly withLines: boolean }) {
  const { colors } = useTheme();
  return (
    <View
      testID="page-preview"
      style={{
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        paddingHorizontal: withLines ? 10 : 6,
        backgroundColor: colors.background,
      }}
    >
      <View
        style={{
          width: 22,
          overflow: 'hidden',
          borderWidth: 1,
          borderColor: colors.border,
          borderRadius: 5,
          backgroundColor: colors.card,
        }}
      >
        <View style={{ height: 8, backgroundColor: colors.primary }} />
        <View
          style={{
            alignSelf: 'center',
            width: 8,
            height: 7,
            marginTop: 4,
            marginBottom: 5,
            borderRadius: 2,
            backgroundColor: colors.foreground,
          }}
        />
      </View>
      {withLines && (
        <View style={{ flex: 1, gap: 5 }}>
          <View style={{ height: 6, borderRadius: 3, backgroundColor: colors.foreground }} />
          <View
            style={{
              width: '60%',
              height: 5,
              borderRadius: 3,
              backgroundColor: colors.mutedForeground,
            }}
          />
        </View>
      )}
    </View>
  );
}

/** As cores do app. Cada opção mostra as dela numa folhinha, no modo em que o app está. */
function PaletteChoice() {
  const t = useMessages();
  const { theme, setPalette } = useThemeContext();
  const sample = useEventDateParts()(SAMPLE_DATE, 'UTC');
  return (
    <View style={{ gap: 8 }}>
      <Strong style={{ fontSize: 14 }}>{t.profile.colors}</Strong>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {paletteNames.map((name) => (
          <ChoiceCard
            key={name}
            label={t.profile.palettes[name]}
            checked={theme.palette === name}
            onChoose={() => setPalette(name)}
            style={{
              flexGrow: 1,
              flexBasis: '40%',
              flexDirection: 'row',
              alignItems: 'center',
              gap: 10,
              padding: 10,
            }}
          >
            <ThemeScope name={theme.name} palette={name}>
              <CalendarPage date={sample} size="row" tone="now" />
            </ThemeScope>
            <ChoiceName checked={theme.palette === name}>{t.profile.palettes[name]}</ChoiceName>
            {theme.palette === name && <CheckMark inline />}
          </ChoiceCard>
        ))}
      </View>
    </View>
  );
}

interface ChoiceCardProps {
  readonly label: string;
  readonly checked: boolean;
  readonly onChoose: () => void;
  readonly style: ViewStyle;
  /** O desenho da opção, o nome dela e a marca de escolhida. */
  readonly children: ReactNode;
}

/** Uma opção em cartão: o cartão inteiro é o botão de opção. */
function ChoiceCard({ label, checked, onChoose, style, children }: ChoiceCardProps) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityLabel={label}
      accessibilityState={{ checked }}
      onPress={onChoose}
      style={({ pressed }) => [
        {
          minWidth: 0,
          borderWidth: 1,
          borderColor: checked ? colors.primary : colors.input,
          borderRadius: 12,
          backgroundColor: checked ? colors.secondary : pressed ? colors.accent : colors.card,
        },
        style,
      ]}
    >
      {children}
    </Pressable>
  );
}

function ChoiceName({
  checked,
  centered = false,
  children,
}: {
  readonly checked: boolean;
  readonly centered?: boolean;
  readonly children: string;
}) {
  const { colors } = useTheme();
  return (
    <Strong
      style={{
        // Na paleta, o nome ocupa a linha e a marca fica na ponta.
        flex: centered ? 0 : 1,
        fontSize: 14,
        lineHeight: 18,
        textAlign: centered ? 'center' : 'left',
        color: checked ? colors.secondaryForeground : colors.foreground,
      }}
    >
      {children}
    </Strong>
  );
}

/** A marca de escolhida: no canto do cartão do tema e ao lado do nome da paleta. */
function CheckMark({ inline = false }: { readonly inline?: boolean }) {
  const { colors } = useTheme();
  if (inline) return <Check size={18} strokeWidth={1.75} color={colors.primary} />;
  return (
    <View
      style={{
        position: 'absolute',
        top: 2,
        right: 2,
        width: 22,
        height: 22,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: 11,
        backgroundColor: colors.primary,
      }}
    >
      <Check size={14} strokeWidth={2} color={colors.primaryForeground} />
    </View>
  );
}
