'use client';

import {
  describeMicrophoneFailure,
  describeVoiceResult,
  useMessages,
  type MicrophoneFailure,
  type VoiceFeedback,
  type VoicePlace,
} from '@missa/app-core';
import { ArrowDown, ArrowUp, Check, Mic, MicOff, type LucideIcon } from 'lucide-react';
import { Button } from '../../components/ui/button';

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
  if (voice.failure) {
    return (
      <MicrophoneNotice failure={voice.failure} deniedText={t.denied} onRetry={voice.turnOn} />
    );
  }
  const off = voice.status === 'off';
  return (
    <div className="grid gap-2">
      <p className="text-sm text-muted-foreground" role="status">
        {off ? t.turnOnHint : voice.status === 'starting' ? t.starting : t.listening}
      </p>
      <Button variant="outline" onClick={off ? voice.turnOn : voice.turnOff}>
        {off ? (
          <Mic aria-hidden size={18} strokeWidth={1.75} />
        ) : (
          <MicOff aria-hidden size={18} strokeWidth={1.75} />
        )}
        {off ? t.turnOn : t.turnOff}
      </Button>
      {voice.last && <VoiceResultText voice={voice} />}
    </div>
  );
}

/** O que houve com o microfone e, quando adianta, o botão que pede de novo. */
export function MicrophoneNotice({
  failure,
  deniedText,
  onRetry,
}: {
  readonly failure: MicrophoneFailure;
  /** O que dizer a quem negou: a função sempre tem uma saída sem o microfone. */
  readonly deniedText: string;
  readonly onRetry: () => void;
}) {
  const messages = useMessages();
  const { message, retryLabel } = describeMicrophoneFailure(failure, messages);
  const denied = failure === 'denied';
  return (
    <div role="alert" className="grid gap-2 text-sm">
      <p>{denied ? deniedText : message}</p>
      {denied && <p>{messages.tuner.browserPermissionHelp}</p>}
      {retryLabel && (
        <Button variant="outline" onClick={onRetry}>
          {failure === 'needs-gesture' ? messages.warmup.ear.turnOn : retryLabel}
        </Button>
      )}
    </div>
  );
}

/** Com o tempo correndo: onde a voz está e, entre um tom e outro, como foi o último. */
export function VoiceNow({ voice }: { readonly voice: VoiceFeedback }) {
  const t = useMessages().warmup.ear;
  if (voice.status !== 'listening') return null;
  if (!voice.place) return <VoiceResultText voice={voice} />;
  const Icon = PLACE_ICONS[voice.place];
  return (
    // Sem região viva: o leitor de tela falaria por cima de quem canta.
    <p className="voice-now" data-place={voice.place}>
      <Icon aria-hidden size={20} strokeWidth={2.25} />
      {t.places[voice.place]}
    </p>
  );
}

function VoiceResultText({ voice }: { readonly voice: VoiceFeedback }) {
  const messages = useMessages();
  return (
    <p role="status" className="voice-now">
      {voice.last && describeVoiceResult(voice.last, messages)}
    </p>
  );
}
