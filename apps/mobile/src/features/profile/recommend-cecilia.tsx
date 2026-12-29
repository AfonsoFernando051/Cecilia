import { messageWithLink, presentationUrl, useMessages } from '@missa/app-core';
import { useState } from 'react';
import { Platform, Share, View } from 'react-native';
import { copyText } from '../../providers/copy-text';
import { Button } from '../../ui/button';
import { StatusMessage } from '../../ui/states';
import { Heading, Muted } from '../../ui/text';

export function RecommendCecilia() {
  const t = useMessages().recommend;
  const [feedback, setFeedback] = useState('');

  const text = messageWithLink(presentationUrl, t.message);

  async function share() {
    setFeedback('');
    try {
      await Share.share(
        Platform.OS === 'ios' ? { message: t.message, url: presentationUrl } : { message: text },
      );
    } catch {
      setFeedback(t.shareFailed);
    }
  }

  async function copy(content: string, done: string) {
    try {
      await copyText(content);
      setFeedback(done);
    } catch {
      setFeedback(t.copyFailed);
    }
  }

  return (
    <View style={{ gap: 14 }}>
      <Heading>{t.title}</Heading>
      <Muted>{t.note}</Muted>
      <Muted selectable>{presentationUrl}</Muted>
      <Button label={t.share} onPress={() => void share()} />
      <Button
        label={t.copyMessage}
        variant="outline"
        onPress={() => void copy(text, t.copiedMessage)}
      />
      <Button
        label={t.copy}
        variant="outline"
        onPress={() => void copy(presentationUrl, t.copied)}
      />
      {feedback && <StatusMessage>{feedback}</StatusMessage>}
    </View>
  );
}
