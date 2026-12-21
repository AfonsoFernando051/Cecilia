import { useMessages, useMetronome } from '@missa/app-core';
import { BAR_BEATS } from '@missa/domain';
import { useKeepAwake } from 'expo-keep-awake';
import { Play, Pointer, Square } from 'lucide-react-native';
import { View } from 'react-native';
import { useTheme } from '../../theme/theme';
import { Button } from '../../ui/button';
import { Panel } from '../../ui/panel';
import { Screen } from '../../ui/screen';
import { Muted, Strong } from '../../ui/text';
import { Choices } from '../vocal/choices';
import { useMetronomePlayer } from './metronome-player';

const BEAT_OPTIONS = BAR_BEATS.map(String);
const STEPS = [-10, -1, 1, 10] as const;

/** A tela fica acesa só enquanto o metrônomo soa. */
function KeepAwake() {
  useKeepAwake();
  return null;
}

/** As batidas do compasso: a que soa se enche; a primeira, acentuada, é maior. */
function Beats({ beats, now }: { readonly beats: number; readonly now: number | null }) {
  const { colors, spacing } = useTheme();
  return (
    <View
      // É desenho: quem usa leitor de tela ouve a batida no próprio som.
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{
        flexDirection: 'row',
        justifyContent: 'center',
        alignItems: 'center',
        gap: spacing[3],
        minHeight: 40,
      }}
    >
      {Array.from({ length: beats }, (_, index) => {
        const size = index === 0 && beats > 1 ? 28 : 20;
        return (
          <View
            key={index}
            style={{
              width: size,
              height: size,
              borderRadius: size / 2,
              borderWidth: 2,
              borderColor: colors.primary,
              backgroundColor: index === now ? colors.primary : 'transparent',
            }}
          />
        );
      })}
    </View>
  );
}

interface MetronomeScreenProps {
  /** Caminho de volta fora da pilha do roteador, como nas cópias sem rede. */
  readonly onBack?: (() => void) | undefined;
}

/** Metrônomo (BR55): sem conta e sem servidor, como o afinador. */
export function MetronomeScreen({ onBack }: MetronomeScreenProps) {
  const t = useMessages().metronome;
  const { spacing } = useTheme();
  const { bpm, beats, beat, running, toggle, setBpm, setBeats, tap } =
    useMetronome(useMetronomePlayer());

  return (
    <Screen title={t.title} back onBack={onBack}>
      {running && <KeepAwake />}
      <Muted>{t.intro}</Muted>
      <Panel>
        <Beats beats={beats} now={beat} />
        <View
          accessible
          accessibilityLabel={t.tempoOf(bpm)}
          accessibilityLiveRegion="polite"
          style={{ alignItems: 'center' }}
        >
          <Strong style={{ fontSize: 56, lineHeight: 64 }}>{String(bpm)}</Strong>
          <Muted>{t.unit}</Muted>
        </View>
        <View style={{ flexDirection: 'row', gap: spacing[2] }}>
          {STEPS.map((by) => (
            <View key={by} style={{ flex: 1 }}>
              <Button
                label={by < 0 ? `−${-by}` : `+${by}`}
                accessibilityLabel={by < 0 ? t.slower(-by) : t.faster(by)}
                variant="outline"
                onPress={() => setBpm(bpm + by)}
              />
            </View>
          ))}
        </View>
        <Button
          label={running ? t.stop : t.start}
          icon={running ? Square : Play}
          onPress={toggle}
        />
        <Button label={t.tap} icon={Pointer} variant="outline" onPress={tap} />
        <Muted>{t.tapHint}</Muted>
      </Panel>
      <Choices
        label={t.beats}
        options={BEAT_OPTIONS}
        nameOf={(option) => t.beatsOf(Number(option))}
        chosen={String(beats)}
        onChoose={(option) => setBeats(Number(option))}
      />
    </Screen>
  );
}
