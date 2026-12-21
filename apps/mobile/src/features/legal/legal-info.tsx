import { useMessages } from '@missa/app-core';
import { useState } from 'react';
import { View } from 'react-native';
import { BottomSheet } from '../../ui/bottom-sheet';
import { Button } from '../../ui/button';
import { Body, Strong } from '../../ui/text';

export function LegalInfo() {
  const t = useMessages();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button label={t.legal.title} variant="ghost" onPress={() => setOpen(true)} />
      {open && (
        <BottomSheet
          title={t.legal.title}
          closeLabel={t.common.back}
          onClose={() => setOpen(false)}
        >
          <View style={{ gap: 16 }}>
            <Body>{t.legal.review}</Body>
            {[t.legal.privacy, t.legal.terms, t.legal.copyright].map((section) => (
              <View key={section.title} style={{ gap: 8 }}>
                <Strong accessibilityRole="header">{section.title}</Strong>
                <Body>{section.intro}</Body>
                <Body>{section.detail}</Body>
              </View>
            ))}
            <Body>{t.deletionPage.how}</Body>
          </View>
        </BottomSheet>
      )}
    </>
  );
}
