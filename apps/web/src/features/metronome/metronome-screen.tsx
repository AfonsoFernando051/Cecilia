'use client';

import { useMessages, useMetronome } from '@missa/app-core';
import { BAR_BEATS } from '@missa/domain';
import { ChevronLeft, Pointer, Play, Square } from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import { useSyncExternalStore } from 'react';
import { PageHeader } from '../../components/page-header';
import { Button } from '../../components/ui/button';
import { backPathOf } from '../tuner/back-path';
import { useWakeLock } from '../wake-lock/use-wake-lock';
import { Choices } from '../warmup/choices';
import { useMetronomePlayer } from './metronome-player';

const noChanges = () => () => undefined;
const BEAT_OPTIONS = BAR_BEATS.map(String);

/** Metrônomo (BR55): público, sem conta e sem servidor, como o afinador. */
export function MetronomeScreen() {
  const messages = useMessages();
  const t = messages.metronome;
  // O documento guardado pelo worker foi renderizado sem a query da navegação offline.
  const params = useSearchParams();
  const back = backPathOf(
    useSyncExternalStore(
      noChanges,
      () => params.get('back'),
      () => null,
    ),
  );
  const { bpm, beats, beat, running, toggle, setBpm, setBeats, tap } =
    useMetronome(useMetronomePlayer());
  useWakeLock(running);

  const step = (by: number) => (
    <Button
      variant="outline"
      className="min-w-14 px-3 font-mono"
      aria-label={by < 0 ? t.slower(-by) : t.faster(by)}
      onClick={() => setBpm(bpm + by)}
    >
      {by < 0 ? `−${-by}` : `+${by}`}
    </Button>
  );

  return (
    <main id="content" className="frame grid max-w-2xl gap-5 py-6">
      <a href={back} className="tuner-back">
        <ChevronLeft aria-hidden size={20} strokeWidth={1.75} />
        {messages.common.back}
      </a>
      <PageHeader title={t.title} description={<p>{t.intro}</p>} />
      <div className="tuner-stage grid gap-6">
        {/* A batida é desenho: quem usa leitor de tela a ouve no próprio som. */}
        <div aria-hidden className="flex min-h-10 items-center justify-center gap-3">
          {Array.from({ length: beats }, (_, index) => (
            <span
              key={index}
              className="metronome-beat"
              data-accent={(index === 0 && beats > 1) || undefined}
              data-now={index === beat || undefined}
            />
          ))}
        </div>
        <div role="group" aria-label={t.tempo} className="grid gap-4">
          <p role="status" className="text-center">
            <span aria-hidden className="font-mono text-6xl font-bold tabular-nums">
              {bpm}
            </span>
            <span aria-hidden className="ml-2 text-muted-foreground">
              {t.unit}
            </span>
            <span className="sr-only">{t.tempoOf(bpm)}</span>
          </p>
          <div className="flex justify-center gap-2">
            {step(-10)}
            {step(-1)}
            {step(1)}
            {step(10)}
          </div>
        </div>
        <div className="grid gap-2 sm:grid-cols-2">
          <Button onClick={toggle}>
            {running ? (
              <Square aria-hidden size={18} strokeWidth={1.75} />
            ) : (
              <Play aria-hidden size={18} strokeWidth={1.75} />
            )}
            {running ? t.stop : t.start}
          </Button>
          <Button variant="outline" onClick={tap}>
            <Pointer aria-hidden size={18} strokeWidth={1.75} />
            {t.tap}
          </Button>
        </div>
        <p className="text-center text-sm text-muted-foreground">{t.tapHint}</p>
      </div>
      <Choices
        label={t.beats}
        options={BEAT_OPTIONS}
        nameOf={(option) => t.beatsOf(Number(option))}
        chosen={String(beats)}
        onChoose={(option) => setBeats(Number(option))}
      />
    </main>
  );
}
