'use client';

import { isVocalTrack, isWarmupId } from '@missa/domain';
import { SpanScreen } from './span-screen';
import { TrackScreen } from './track-screen';
import { WarmupPlayer } from './warmup-player';
import { WarmupScreen } from './warmup-screen';

/** A tela do Treino vocal que o endereço offline pede; um nome desconhecido abre a lista. */
export function VocalContent({ screen }: { readonly screen: string }) {
  if (screen === 'span') return <SpanScreen />;
  if (isVocalTrack(screen)) return <TrackScreen track={screen} />;
  if (isWarmupId(screen)) return <WarmupPlayer id={screen} />;
  return <WarmupScreen />;
}

/** Se o endereço nomeia uma tela própria, e não a lista. */
export const isVocalScreen = (screen: string) =>
  screen === 'span' || isVocalTrack(screen) || isWarmupId(screen);
