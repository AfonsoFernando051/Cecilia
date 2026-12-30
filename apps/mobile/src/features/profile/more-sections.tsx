import { useFeatures, useIsAdmin, useIsModerator, useMessages } from '@missa/app-core';
import { useRouter, type Href } from 'expo-router';
import {
  AudioLines,
  BookOpen,
  ChartNoAxesColumn,
  CalendarDays,
  Download,
  HeartHandshake,
  ListChecks,
  Metronome,
  ShieldCheck,
  Users,
  type LucideIcon,
} from 'lucide-react-native';
import { View } from 'react-native';
import { isStoreBuild } from '../../providers/store-build';
import { Heading } from '../../ui/text';
import { LinkRow, ProfileList } from './profile-list';

/** O que as abas não trazem, como na web abaixo de 1024 px. */
export function MoreSections() {
  const t = useMessages();
  const router = useRouter();
  const features = useFeatures();
  const isModerator = useIsModerator();
  const isAdmin = useIsAdmin();
  const sections: ReadonlyArray<{
    href: Href;
    label: string;
    icon: LucideIcon;
    available: boolean;
  }> = [
    {
      href: '/calendar',
      label: t.navigation.calendar,
      icon: CalendarDays,
      available: features.liturgy,
    },
    {
      href: '/downloads',
      label: t.navigation.downloads,
      icon: Download,
      available: features.downloads,
    },
    {
      href: '/moment-templates',
      label: t.momentTemplates.title,
      icon: ListChecks,
      available: features.setlists,
    },
    // O afinador e o metrônomo não dependem do servidor: ficam para todos (BR27, BR55).
    { href: '/tuner', label: t.navigation.tuner, icon: AudioLines, available: true },
    { href: '/metronome', label: t.navigation.metronome, icon: Metronome, available: true },
    // O texto vem com o app: abre sem servidor (BR70).
    { href: '/manual', label: t.manual.open, icon: BookOpen, available: true },
    // O Pix também vem com o app (BR79), menos no da loja (BR84).
    {
      href: '/support',
      label: t.navigation.support,
      icon: HeartHandshake,
      available: !isStoreBuild(),
    },
    {
      href: '/moderation',
      label: t.navigation.moderation,
      icon: ShieldCheck,
      available: isModerator && features.moderation,
    },
    // Fora das abas, que ficam em seis (BR24).
    { href: '/users', label: t.navigation.users, icon: Users, available: isAdmin },
    { href: '/usage', label: t.navigation.usage, icon: ChartNoAxesColumn, available: isAdmin },
  ];
  return (
    <View style={{ gap: 12 }}>
      <Heading>{t.profile.moreSections}</Heading>
      <ProfileList>
        {sections
          .filter(({ available }) => available)
          .map(({ href, label, icon }) => (
            <LinkRow key={label} icon={icon} title={label} onPress={() => router.push(href)} />
          ))}
      </ProfileList>
    </View>
  );
}
