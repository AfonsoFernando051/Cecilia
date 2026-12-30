import { useManualDownload, useMessages } from '@missa/app-core';
import type { ManualChapter, ManualTopic } from '@missa/i18n';
import { ChevronDown, ChevronUp, Download } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { isStoreBuild } from '../../providers/store-build';
import { useTheme } from '../../theme/theme';
import { Button } from '../../ui/button';
import { Panel } from '../../ui/panel';
import { Screen } from '../../ui/screen';
import { AlertMessage } from '../../ui/states';
import { Body, Muted, Strong } from '../../ui/text';

/** O manual do usuário (BR70). Os capítulos abrem um a um: no celular, o texto todo seria longo. */
export function ManualScreen() {
  const t = useMessages().manual;
  const [open, setOpen] = useState<string | null>(null);
  return (
    <Screen title={t.title} back>
      <Body style={{ lineHeight: 24 }}>{t.intro}</Body>
      <ManualDownload />
      {t.chapters.map((chapter) => (
        <Chapter
          key={chapter.id}
          chapter={chapter}
          expanded={open === chapter.id}
          onToggle={() => setOpen(open === chapter.id ? null : chapter.id)}
        />
      ))}
    </Screen>
  );
}

function ManualDownload() {
  const t = useMessages().manual;
  const download = useManualDownload();
  const { spacing } = useTheme();
  if (!download) return null;
  const { pending, offline, failed, run } = download;
  return (
    <View style={{ alignItems: 'flex-start', gap: spacing[2] }}>
      <Button
        label={pending ? t.downloading : t.download}
        icon={Download}
        disabled={pending || offline}
        onPress={() => void run()}
      />
      {offline && <Muted>{t.downloadOffline}</Muted>}
      {failed && <AlertMessage>{t.downloadFailed}</AlertMessage>}
    </View>
  );
}

interface ChapterProps {
  readonly chapter: ManualChapter;
  readonly expanded: boolean;
  readonly onToggle: () => void;
}

function Chapter({ chapter: { title, intro, topics }, expanded, onToggle }: ChapterProps) {
  const { colors, spacing, touchTarget } = useTheme();
  const Icon = expanded ? ChevronUp : ChevronDown;
  return (
    <Panel>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={title}
        accessibilityState={{ expanded }}
        onPress={onToggle}
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: spacing[3],
          minHeight: touchTarget,
        }}
      >
        <Strong style={{ flex: 1, fontSize: 17 }}>{title}</Strong>
        <Icon size={20} strokeWidth={1.75} color={colors.mutedForeground} />
      </Pressable>
      {expanded && (
        <View style={{ gap: spacing[6] }}>
          <Muted style={{ lineHeight: 21 }}>{intro}</Muted>
          {topics
            .filter(({ aboutSupport }) => !(aboutSupport && isStoreBuild()))
            .map((topic) => (
              <Topic key={topic.title} {...topic} />
            ))}
        </View>
      )}
    </Panel>
  );
}

function Topic({ title, text, steps = [], tip }: ManualTopic) {
  const t = useMessages().manual;
  const { colors, radius, spacing } = useTheme();
  return (
    <View style={{ gap: spacing[2] }}>
      <Strong accessibilityRole="header">{title}</Strong>
      {text && <Body style={{ lineHeight: 24 }}>{text}</Body>}
      {steps.map((step, index) => (
        <View key={step} style={{ flexDirection: 'row', gap: spacing[2] }}>
          <Strong style={{ lineHeight: 24 }}>{`${index + 1}.`}</Strong>
          <Body style={{ flex: 1, lineHeight: 24 }}>{step}</Body>
        </View>
      ))}
      {tip && (
        <View
          style={{ padding: spacing[3], borderRadius: radius.lg, backgroundColor: colors.muted }}
        >
          <Body style={{ fontSize: 14, lineHeight: 21 }}>{`${t.tip}: ${tip}`}</Body>
        </View>
      )}
    </View>
  );
}
