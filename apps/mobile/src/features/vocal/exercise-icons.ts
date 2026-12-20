import type { WarmupExercise } from '@missa/domain';
import {
  AudioWaveform,
  Leaf,
  Mic,
  TrendingUp,
  Type,
  Wind,
  type LucideIcon,
} from 'lucide-react-native';

export const EXERCISE_ICONS: Readonly<Record<WarmupExercise, LucideIcon>> = {
  breathing: Wind,
  relaxation: Leaf,
  'lip-trill': Mic,
  siren: AudioWaveform,
  scales: TrendingUp,
  articulation: Type,
};
