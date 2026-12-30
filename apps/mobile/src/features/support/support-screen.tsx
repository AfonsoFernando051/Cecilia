import { supportPix, useMessages } from '@missa/app-core';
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

function PixQrCode({ label }: { readonly label: string }) {
  const { size, path } = supportPix.qrCode;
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

/** O pedido de ajuda para manter o app, por Pix e sem valor sugerido (BR79). */
export function SupportScreen() {
  const messages = useMessages();
  const t = messages.support;
  const [feedback, setFeedback] = useState('');

  async function copyCode() {
    try {
      await copyText(supportPix.code);
      setFeedback(t.copied);
    } catch {
      setFeedback(t.copyFailed);
    }
  }

  return (
    <Screen title={messages.navigation.support} back>
      <Body>{t.intro}</Body>
      <Panel>
        <Heading>{t.pixTitle}</Heading>
        <Body>{t.scan}</Body>
        <PixQrCode label={t.qrCode} />
        <Button label={t.copy} icon={Copy} onPress={() => void copyCode()} />
        {feedback && <StatusMessage>{feedback}</StatusMessage>}
        <View>
          <Muted>{t.key}</Muted>
          <Strong selectable>{supportPix.key}</Strong>
        </View>
        <View>
          <Muted>{t.receiver}</Muted>
          <Strong>{supportPix.receiver}</Strong>
        </View>
        <Muted>{t.check}</Muted>
      </Panel>
      <Muted>{t.voluntary}</Muted>
    </Screen>
  );
}
