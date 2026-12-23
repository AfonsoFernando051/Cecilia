import {
  describeMicrophoneFailure,
  describeVoiceResult,
  useMessages,
  type MicrophoneFailure,
  type VoiceFeedback,
  type VoicePlace,
} from '@missa/app-core';
import { ArrowDown, ArrowUp, Check, Mic, MicOff, type LucideIcon } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { useTheme } from '../../theme/theme';
import { Button } from '../../ui/button';
import { Body, Muted, Strong } from '../../ui/text';

const PLACE_ICONS: Readonly<Record<VoicePlace, LucideIcon>> = {
  'far-below': ArrowDown,
  below: ArrowDown,
  in: Check,
  above: ArrowUp,
  'far-above': ArrowUp,
};

/** Antes de começar ou na pausa: ligar e desligar o microfone, e o que houve se ele não abriu. */
export function VoiceControls({ voice }: { readonly voice: VoiceFeedback }) {
  const t = useMessages().warmup.ear;
  const { spacing } = useTheme();
  if (voice.failure) {
    return (
      <MicrophoneNotice
        failure={voice.failure}
        deniedText={t.denied}
        openSettings={voice.openSettings}
        onRetry={voice.turnOn}
      />
    );
  }
  const off = voice.status === 'off';
  return (
    <View style={{ gap: spacing[2] }}>
      <Muted style={{ textAlign: 'center' }}>
        {off ? t.turnOnHint : voice.status === 'starting' ? t.starting : t.listening}
      </Muted>
      <Button
        label={off ? t.turnOn : t.turnOff}
        icon={off ? Mic : MicOff}
        variant="outline"
        onPress={off ? voice.turnOn : voice.turnOff}
      />
      {voice.last && <VoiceResultText voice={voice} />}
    </View>
  );
}

/** O que houve com o microfone e, quando adianta, o botão que pede de novo ou abre os ajustes. */
export function MicrophoneNotice({
  failure,
  deniedText,
  openSettings,
  onRetry,
}: {
  readonly failure: MicrophoneFailure;
  /** O que dizer a quem negou: a função sempre tem uma saída sem o microfone. */
  readonly deniedText: string;
  readonly openSettings: (() => Promise<void>) | null;
  readonly onRetry: () => void;
}) {
  const messages = useMessages();
  const { spacing } = useTheme();
  const { message, retryLabel } = describeMicrophoneFailure(failure, messages);
  return (
    <View accessibilityRole="alert" style={{ gap: spacing[2] }}>
      <Body>{failure === 'denied' ? deniedText : message}</Body>
      {openSettings ? (
        <Button
          label={messages.tuner.openSettings}
          variant="outline"
          onPress={() => void openSettings()}
        />
      ) : null}
      {retryLabel ? <Button label={retryLabel} variant="outline" onPress={onRetry} /> : null}
    </View>
  );
}

/** Altura fixa: o aviso muda enquanto a pessoa canta, e nada deve pular na tela. */
const NOW_MIN_HEIGHT = 64;

function Line({ children }: { readonly children: ReactNode }) {
  const { spacing } = useTheme();
  return (
    <View
      style={{
        minHeight: NOW_MIN_HEIGHT,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: spacing[2],
      }}
    >
      {children}
    </View>
  );
}

/** Com o tempo correndo: onde a voz está e, entre um tom e outro, como foi o último. */
export function VoiceNow({ voice }: { readonly voice: VoiceFeedback }) {
  const t = useMessages().warmup.ear;
  const { colors } = useTheme();
  if (voice.status !== 'listening') return null;
  if (!voice.place) return <VoiceResultText voice={voice} />;
  const Icon = PLACE_ICONS[voice.place];
  const color = voice.place === 'in' ? colors.success : colors.foreground;
  return (
    // Sem região viva: o leitor de tela falaria por cima de quem canta.
    <Line>
      <Icon size={20} strokeWidth={2.25} color={color} />
      <Strong style={{ color }}>{t.places[voice.place]}</Strong>
    </Line>
  );
}

function VoiceResultText({ voice }: { readonly voice: VoiceFeedback }) {
  const messages = useMessages();
  return (
    <Line>
      <View accessibilityLiveRegion="polite" style={{ flexShrink: 1 }}>
        <Strong style={{ textAlign: 'center' }}>
          {voice.last ? describeVoiceResult(voice.last, messages) : ''}
        </Strong>
      </View>
    </Line>
  );
}
