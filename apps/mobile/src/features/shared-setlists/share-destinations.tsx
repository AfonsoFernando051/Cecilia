import { messageShareLinks, useMessages } from '@missa/app-core';
import { Copy, Share2 } from 'lucide-react-native';
import { useState } from 'react';
import { Linking, Platform, Share } from 'react-native';
import { copyText } from '../../providers/copy-text';
import { InstagramIcon, TelegramIcon, WhatsAppIcon } from '../../ui/brand-icons';
import { Button } from '../../ui/button';
import { StatusMessage } from '../../ui/states';

/** O endereço da web em que os links abrem; sem ele, não há link a mostrar. */
export const shareOrigin = () =>
  process.env.EXPO_PUBLIC_INVITATION_ORIGIN ?? process.env.EXPO_PUBLIC_API_URL ?? null;

/** Copiar o link, abrir a folha do sistema ou levá-lo a uma conversa. */
export function ShareDestinations({
  link,
  message,
  copyLabel,
  shareLabel,
}: {
  readonly link: string;
  readonly message: string;
  readonly copyLabel: string;
  readonly shareLabel: string;
}) {
  const t = useMessages().setlistShare;
  const [feedback, setFeedback] = useState('');
  const { whatsApp, telegram } = messageShareLinks(link, message);

  const run = async (action: () => Promise<void>) => {
    setFeedback('');
    try {
      await action();
    } catch {
      setFeedback(t.shareFailed);
    }
  };

  return (
    <>
      <Button
        label={copyLabel}
        icon={Copy}
        variant="outline"
        onPress={() =>
          void run(async () => {
            await copyText(link);
            setFeedback(t.copiedLink);
          })
        }
      />
      <Button
        label={shareLabel}
        icon={Share2}
        variant="outline"
        onPress={() =>
          void run(async () => {
            await Share.share(
              Platform.OS === 'ios' ? { message, url: link } : { message: `${message}\n${link}` },
            );
          })
        }
      />
      <Button
        label={t.whatsApp}
        icon={WhatsAppIcon}
        variant="outline"
        onPress={() => void run(() => Linking.openURL(whatsApp))}
      />
      <Button
        label={t.telegram}
        icon={TelegramIcon}
        variant="outline"
        onPress={() => void run(() => Linking.openURL(telegram))}
      />
      <Button
        label={t.instagram}
        icon={InstagramIcon}
        variant="outline"
        onPress={() =>
          void run(async () => {
            await copyText(link);
            setFeedback(t.instagramPaste);
            await Linking.openURL('https://www.instagram.com/direct/inbox/');
          })
        }
      />
      {feedback && <StatusMessage>{feedback}</StatusMessage>}
    </>
  );
}
