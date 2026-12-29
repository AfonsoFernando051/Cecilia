import { messageShareLinks, songLink, useMessages } from '@missa/app-core';
import { Copy, Share2 } from 'lucide-react-native';
import { useState } from 'react';
import { Linking, Platform, Share } from 'react-native';
import { copyText } from '../../providers/copy-text';
import { InstagramIcon, TelegramIcon, WhatsAppIcon } from '../../ui/brand-icons';
import { Button } from '../../ui/button';
import { StatusMessage } from '../../ui/states';
import { Heading, Muted } from '../../ui/text';

export function SongShare({ songId, title }: { songId: string; title: string }) {
  const t = useMessages().song.share;
  const [feedback, setFeedback] = useState('');
  const origin = process.env.EXPO_PUBLIC_INVITATION_ORIGIN ?? process.env.EXPO_PUBLIC_API_URL;
  const link = origin && songLink(origin, songId);
  if (!link) return null;
  const message = t.message(title);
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
      <Heading>{t.title}</Heading>
      <Muted selectable accessibilityLabel={t.linkLabel}>
        {link}
      </Muted>
      <Muted>{t.note}</Muted>
      <Button
        label={t.copyLink}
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
        label={t.shareLink}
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
