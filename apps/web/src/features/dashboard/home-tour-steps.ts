import type { Features } from '@missa/app-core';
import type { Messages } from '@missa/i18n';
import {
  AudioLines,
  CalendarDays,
  Church,
  CircleUser,
  Download,
  ListMusic,
  ListPlus,
  Metronome,
  Mic,
  Music,
  Rocket,
  Sparkles,
  type LucideIcon,
} from 'lucide-react';

export type HomeTourStepName = Exclude<keyof Messages['homeTour']['steps'], 'sections'>;

export interface HomeTourStep {
  readonly name: HomeTourStepName;
  readonly icon: LucideIcon;
  /** Seletor do controle em destaque; sem ele, o passo fica no centro da tela. */
  readonly target: string | null;
}

interface Availability {
  readonly features: Pick<Features, 'catalog' | 'liturgy' | 'downloads'>;
  readonly tuner: boolean;
}

const marked = (href: string) => `[data-home-tour="${href}"]`;

/** O caminho do tour, sem as áreas que a fonte de dados atual não atende (ADR-013). */
export function homeTourSteps({ features, tuner }: Availability): readonly HomeTourStep[] {
  const steps: ReadonlyArray<HomeTourStep & { readonly available?: boolean }> = [
    { name: 'welcome', icon: Sparkles, target: null },
    { name: 'space', icon: Church, target: marked('space') },
    { name: 'events', icon: ListMusic, target: marked('/events') },
    {
      name: 'calendar',
      icon: CalendarDays,
      target: marked('/calendar'),
      available: features.liturgy,
    },
    { name: 'library', icon: Music, target: marked('/songs'), available: features.catalog },
    {
      name: 'playlists',
      icon: ListPlus,
      target: marked('/playlists'),
      available: features.catalog,
    },
    {
      name: 'downloads',
      icon: Download,
      target: marked('/downloads'),
      available: features.downloads,
    },
    {
      name: 'instrument',
      icon: tuner ? AudioLines : Metronome,
      target: marked(tuner ? '/tuner' : '/metronome'),
    },
    { name: 'vocal', icon: Mic, target: marked('/vocal') },
    // O endereço leva o identificador do ministério em uso.
    { name: 'team', icon: Church, target: '[data-home-tour^="/ministries"]' },
    { name: 'profile', icon: CircleUser, target: marked('/profile') },
    { name: 'start', icon: Rocket, target: null },
  ];
  return steps
    .filter(({ available = true }) => available)
    .map(({ name, icon, target }) => ({ name, icon, target }));
}
