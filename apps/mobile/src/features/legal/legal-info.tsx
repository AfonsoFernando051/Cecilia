import { useMessages } from '@missa/app-core';
import { useState } from 'react';
import { View } from 'react-native';
import { BottomSheet } from '../../ui/bottom-sheet';
import { Button } from '../../ui/button';
import { Body, Heading, Strong } from '../../ui/text';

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
            <Body>{t.legal.inForce}</Body>
            {[t.legal.privacy, t.legal.terms].map((document) => (
              <View key={document.title} style={{ gap: 12 }}>
                <Heading>{document.title}</Heading>
                {document.sections.map((section) => (
                  <View key={section.title} style={{ gap: 8 }}>
                    <Strong accessibilityRole="header">{section.title}</Strong>
                    {section.paragraphs.map((paragraph) => (
                      <Body key={paragraph}>{paragraph}</Body>
                    ))}
                  </View>
                ))}
              </View>
            ))}
            <View style={{ gap: 8 }}>
              <Strong accessibilityRole="header">{t.legal.contact}</Strong>
              <Body>{t.legal.contactIntro}</Body>
              <Body selectable>{t.legal.contactEmail}</Body>
            </View>
            <Body>{t.deletionPage.how}</Body>
          </View>
        </BottomSheet>
      )}
    </>
  );
}
