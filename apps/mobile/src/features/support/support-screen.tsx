import { partnerPix, supportPix, useMessages, type PixReceiver } from '@missa/app-core';
import type { Messages } from '@missa/i18n';
import { Copy } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { copyText } from '../../providers/copy-text';
import { Button } from '../../ui/button';
import { Panel } from '../../ui/panel';
import { Screen } from '../../ui/screen';
import { StatusMessage } from '../../ui/states';
import { Body, Heading, Muted, Strong } from '../../ui/text';

/** Margem clara de 4 módulos, que os leitores de QR Code exigem. */
const QUIET_ZONE = 4;
const QR_CODE_WIDTH = 256;

function PixQrCode({ qrCode, label }: { qrCode: PixReceiver['qrCode']; label: string }) {
  const { size, path } = qrCode;
  const side = size + QUIET_ZONE * 2;
  // Preto no branco também no tema escuro: nem todo banco lê um código invertido.
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={label}
      style={{ alignSelf: 'center', borderRadius: 12, backgroundColor: '#fff' }}
    >
      <Svg
        width={QR_CODE_WIDTH}
        height={QR_CODE_WIDTH}
        viewBox={`${-QUIET_ZONE} ${-QUIET_ZONE} ${side} ${side}`}
      >
        <Path d={path} fill="#000" />
      </Svg>
    </View>
  );
}

interface PixPanelProps {
  readonly pix: PixReceiver;
  readonly labels: Messages['support']['app' | 'partner'];
}

function PixPanel({ pix, labels }: PixPanelProps) {
  const t = useMessages().support;
  const [feedback, setFeedback] = useState('');

  async function copyCode() {
    try {
      await copyText(pix.code);
      setFeedback(t.copied);
    } catch {
      setFeedback(t.copyFailed);
    }
  }

  return (
    <Panel>
      <Heading>{labels.title}</Heading>
      <Body>{labels.text}</Body>
      <PixQrCode qrCode={pix.qrCode} label={labels.qrCode} />
      <Button label={labels.copy} icon={Copy} onPress={() => void copyCode()} />
      {feedback && <StatusMessage>{feedback}</StatusMessage>}
      <View>
        <Muted>{t.key}</Muted>
        <Strong selectable>{pix.key}</Strong>
      </View>
      <View>
        <Muted>{t.receiver}</Muted>
        <Strong>{pix.receiver}</Strong>
      </View>
      <Muted>{labels.check}</Muted>
    </Panel>
  );
}

/** Os pedidos de ajuda por Pix, sem valor sugerido: para o app (BR79) e para o parceiro (BR81). */
export function SupportScreen() {
  const messages = useMessages();
  const t = messages.support;
  return (
    <Screen title={messages.navigation.support} back>
      <Body>{t.intro}</Body>
      <Body>{t.scan}</Body>
      <PixPanel pix={supportPix} labels={t.app} />
      <PixPanel pix={partnerPix} labels={t.partner} />
      <Muted>{t.voluntary}</Muted>
    </Screen>
  );
}
