import {
  describeMicrophoneFailure,
  describeTunerReading,
  type MicrophoneFailure,
  type TunerController,
  useMessages,
  useTuner,
  useTunerAnnouncement,
} from '@missa/app-core';
import {
  MAX_REFERENCE_A4,
  MIN_REFERENCE_A4,
  TUNING_IDS,
  type TunerMode,
  type TuningId,
} from '@missa/chords';
import { useKeepAwake } from 'expo-keep-awake';
import { useEffect, useState } from 'react';
import { AccessibilityInfo, View } from 'react-native';
import { useTheme } from '../../theme/theme';
import { Button } from '../../ui/button';
import { Panel } from '../../ui/panel';
import { Screen } from '../../ui/screen';
import { SelectField } from '../../ui/select-field';
import { Body, Muted, Strong } from '../../ui/text';
import { useReferenceA4 } from './reference-a4';
import { TunerReadingView } from './tuner-reading';
import { TunerStrings } from './tuner-strings';

const CHROMATIC = 'chromatic';
type Choice = TuningId | typeof CHROMATIC;

/** Lá de referência em hertz inteiros, de 430 a 450 (ADR-033, decisão 3). */
const REFERENCES = Array.from(
  { length: MAX_REFERENCE_A4 - MIN_REFERENCE_A4 + 1 },
  (_value, index) => String(MIN_REFERENCE_A4 + index),
);

function modeOf(choice: Choice, lockedString: number | null): TunerMode {
  return choice === CHROMATIC
    ? { kind: 'chromatic' }
    : { kind: 'instrument', tuning: choice, lockedString };
}

/** A tela fica acesa só enquanto o microfone escuta (ADR-033). */
function KeepAwake() {
  useKeepAwake();
  return null;
}

/** O leitor de tela fala cada texto novo; o caso de uso já espaça as leituras em 1,5 s. */
function useSpoken(text: string) {
  useEffect(() => {
    if (text) AccessibilityInfo.announceForAccessibility(text);
  }, [text]);
}

function MicrophoneProblem({
  failure,
  retry,
  openSettings,
}: {
  readonly failure: MicrophoneFailure;
  readonly retry: () => void;
  readonly openSettings: TunerController['openSettings'];
}) {
  const t = useMessages();
  const { colors, spacing, radius } = useTheme();
  const { message, retryLabel } = describeMicrophoneFailure(failure, t);
  return (
    <View
      style={{
        gap: spacing[3],
        padding: spacing[3],
        borderLeftWidth: 3,
        borderLeftColor: colors.warning,
        borderRadius: radius.lg,
        backgroundColor: colors.card,
      }}
    >
      {/* O papel de alerta fica no texto: na caixa inteira, os botões deixariam de ser tocáveis. */}
      <Strong accessibilityRole="alert">{message}</Strong>
      {retryLabel && <Button label={retryLabel} onPress={retry} />}
      {openSettings && (
        <Button
          label={t.tuner.openSettings}
          variant="outline"
          onPress={() => void openSettings()}
        />
      )}
    </View>
  );
}

interface TunerScreenProps {
  /** Caminho de volta fora da pilha do roteador, como nas cópias sem rede. */
  readonly onBack?: (() => void) | undefined;
}

/**
 * Afinador (RF31, ADR-033): sem conta e sem servidor (BR27). O microfone só é pedido com esta
 * tela aberta e o app à vista, depois de explicado, e o som nunca sai do aparelho (BR26).
 */
export function TunerScreen({ onBack }: TunerScreenProps) {
  const t = useMessages();
  const { spacing } = useTheme();
  const [choice, setChoice] = useState<Choice>('guitar');
  const [lockedString, setLockedString] = useState<number | null>(null);
  const { referenceA4, setReferenceA4 } = useReferenceA4();
  const mode = modeOf(choice, lockedString);
  const { status, retry, openSettings } = useTuner({ mode, referenceA4 });
  const listening = status.kind === 'listening';
  const description = listening ? describeTunerReading(status.reading, mode, t) : null;
  const announcement = useTunerAnnouncement(description);
  const failure = status.kind === 'failed' ? status.failure : null;
  const explaining = status.kind === 'explaining';
  useSpoken(
    failure
      ? describeMicrophoneFailure(failure, t).message
      : explaining
        ? t.tuner.explaining
        : announcement,
  );
  const reading = listening ? status.reading : null;

  const choose = (value: Choice) => {
    setChoice(value);
    setLockedString(null);
  };

  return (
    <Screen title={t.tuner.title} back onBack={onBack}>
      {listening && <KeepAwake />}
      <Muted>{t.tuner.privacy}</Muted>
      <SelectField<Choice>
        label={t.tuner.instrument}
        value={choice}
        options={[
          ...TUNING_IDS.map((id) => ({ value: id, label: t.tuner.tunings[id] })),
          { value: CHROMATIC, label: t.tuner.chromatic },
        ]}
        onChange={choose}
      />
      <SelectField
        label={t.tuner.referenceA4}
        value={String(referenceA4)}
        options={REFERENCES.map((hertz) => ({ value: hertz, label: t.tuner.hertz(Number(hertz)) }))}
        onChange={(hertz) => setReferenceA4(Number(hertz))}
      />
      <Panel>
        <View testID="tuner-reading" style={{ gap: spacing[3] }}>
          {description && reading ? (
            <TunerReadingView
              description={description}
              cents={reading.kind === 'note' ? reading.cents : 0}
            />
          ) : explaining ? (
            <>
              <Body>{t.tuner.explaining}</Body>
              <Button label={t.tuner.allowMicrophone} onPress={retry} />
            </>
          ) : status.kind === 'failed' ? (
            <MicrophoneProblem failure={status.failure} retry={retry} openSettings={openSettings} />
          ) : (
            // Abrindo, ou voltando de segundo plano: o microfone liga de novo sozinho. No app a
            // composição sempre dá microfone e visibilidade, então o caso `unavailable` não ocorre.
            <Body accessibilityLiveRegion="polite">{t.tuner.starting}</Body>
          )}
        </View>
        {mode.kind === 'instrument' && (
          <TunerStrings
            tuning={mode.tuning}
            target={reading?.kind === 'note' ? reading.string : null}
            locked={lockedString}
            onToggle={(string) =>
              setLockedString((current) => (current === string ? null : string))
            }
          />
        )}
      </Panel>
    </Screen>
  );
}
