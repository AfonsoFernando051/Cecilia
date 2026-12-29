import { officialProfiles, useMessages } from '@missa/app-core';
import { useState } from 'react';
import { Linking, View } from 'react-native';
import { brandIcons } from '../../ui/brand-icons';
import { Button } from '../../ui/button';
import { StatusMessage } from '../../ui/states';
import { Heading, Muted } from '../../ui/text';

export function FollowCecilia() {
  const t = useMessages().follow;
  const [feedback, setFeedback] = useState('');

  async function open(url: string) {
    setFeedback('');
    try {
      await Linking.openURL(url);
    } catch {
      setFeedback(t.openFailed(url));
    }
  }

  return (
    <View style={{ gap: 14 }}>
      <Heading>{t.title}</Heading>
      <Muted>{t.note}</Muted>
      {officialProfiles.map(({ brand, name, url }) => (
        <Button
          key={brand}
          label={name}
          icon={brandIcons[brand]}
          variant="outline"
          onPress={() => void open(url)}
        />
      ))}
      {feedback && <StatusMessage>{feedback}</StatusMessage>}
    </View>
  );
}
