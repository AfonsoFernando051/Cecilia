import { invitationLink, invitationShareLinks, useMessages } from '@missa/app-core';
import { useState } from 'react';
import { Linking, Platform, Share } from 'react-native';
import { Button } from '../../ui/button';
import { StatusMessage } from '../../ui/states';
import { Muted } from '../../ui/text';

export function InvitationShare({ code }: { code: string }) {
  const t = useMessages().ministries.invitations;
  const [feedback, setFeedback] = useState('');
  const origin = process.env.EXPO_PUBLIC_INVITATION_ORIGIN ?? process.env.EXPO_PUBLIC_API_URL;
  const link = origin && invitationLink(origin, code);
  if (!link) return null;
  const { whatsApp, telegram } = invitationShareLinks(link, t.linkMessage);

  const run = async (action: () => Promise<void>) => {
    setFeedback('');
    try {
      await action();
    } catch {
      setFeedback(t.shareFailed);
    }
  };

  const copy = async () => {
    const Clipboard = await import('expo-clipboard');
    if (!(await Clipboard.setStringAsync(link))) throw new Error('Clipboard unavailable');
  };

  return (
    <>
      <Muted selectable accessibilityLabel={t.linkLabel}>
        {link}
      </Muted>
      <Button
        label={t.copyLink}
        variant="outline"
        onPress={() =>
          void run(async () => {
            await copy();
            setFeedback(t.copiedLink);
          })
        }
      />
      <Button
        label={t.shareLink}
        variant="outline"
        onPress={() =>
          void run(async () => {
            await Share.share(
              Platform.OS === 'ios'
                ? { message: t.linkMessage, url: link }
                : { message: `${t.linkMessage}\n${link}` },
            );
          })
        }
      />
      <Button
        label={t.whatsApp}
        variant="outline"
        onPress={() => void run(() => Linking.openURL(whatsApp))}
      />
      <Button
        label={t.telegram}
        variant="outline"
        onPress={() => void run(() => Linking.openURL(telegram))}
      />
      <Button
        label={t.instagram}
        variant="outline"
        onPress={() =>
          void run(async () => {
            await copy();
            setFeedback(t.instagramPaste);
            await Linking.openURL('https://www.instagram.com/direct/inbox/');
          })
        }
      />
      {feedback && <StatusMessage>{feedback}</StatusMessage>}
    </>
  );
}
