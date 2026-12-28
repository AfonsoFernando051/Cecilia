import { presentationUrl, useMessages } from '@missa/app-core';
import { useState } from 'react';
import { Platform, Share, View } from 'react-native';
import { copyText } from '../../providers/copy-text';
import { Button } from '../../ui/button';
import { StatusMessage } from '../../ui/states';
import { Heading, Muted } from '../../ui/text';

export function RecommendCecilia() {
  const t = useMessages().recommend;
  const [feedback, setFeedback] = useState('');

  async function share() {
    setFeedback('');
    try {
      await Share.share(
        Platform.OS === 'ios' ? { url: presentationUrl } : { message: presentationUrl },
      );
    } catch {
      setFeedback(t.shareFailed);
    }
  }

  async function copy() {
    try {
      await copyText(presentationUrl);
      setFeedback(t.copied);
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
      <Button label={t.copy} variant="outline" onPress={() => void copy()} />
      {feedback && <StatusMessage>{feedback}</StatusMessage>}
    </View>
  );
}
