'use client';

import { useMessages, type UsageChart as Chart } from '@missa/app-core';
import { useId, useState } from 'react';

/** Uma data a cada quatro semanas, contadas da atual: todas não caberiam no celular. */
const LABEL_EVERY = 4;

/**
 * As doze semanas de uma contagem, em barras. O ponteiro ou o toque diz o número da semana; quem
 * não vê as barras ouve o resumo e lê os números na tabela da mesma tela.
 */
export function UsageChart({ chart }: { chart: Chart }) {
  const t = useMessages();
  const titleId = useId();
  const [pointed, setPointed] = useState<string | null>(null);
  const { metric, bars, ticks, average, recordedSince } = chart;
  const title = t.usage.metrics[metric];
  const top = ticks.at(-1) ?? 1;
  const summary = average ? t.usage.average(average.recent, average.previous) : t.usage.noAverage;
  const bar = bars.find(({ startsOn }) => startsOn === pointed);

  return (
    <figure aria-labelledby={titleId} className="panel grid content-start gap-3 p-4">
      <figcaption className="grid gap-1">
        <h3 id={titleId} className="text-base font-semibold">
          {title}
        </h3>
        {/* Altura para duas linhas: o texto muda sob o ponteiro, e o gráfico não pode pular. */}
        <p className="min-h-10 text-sm text-muted-foreground">
          {bar ? t.usage.weekCount(bar.monday, String(bar.count ?? t.usage.notRecorded)) : summary}
        </p>
      </figcaption>
      <div role="img" aria-label={t.usage.chart(title, summary)} className="grid gap-1 text-xs">
        <div className="relative h-32" onPointerLeave={() => setPointed(null)}>
          {ticks.map((tick) => (
            <div
              key={tick}
              className="absolute inset-x-0 flex translate-y-1/2 items-center gap-2"
              style={{ bottom: `${(tick / top) * 100}%` }}
            >
              <span className="w-6 text-right text-muted-foreground tabular-nums">{tick}</span>
              <span className="h-px flex-1 bg-border" />
            </div>
          ))}
          <div className="absolute inset-y-0 right-0 left-8 flex">
            {bars.map(({ startsOn, share, current }) => (
              // A coluna inteira responde ao ponteiro, não só a barra.
              <div
                key={startsOn}
                data-testid={`${metric}-${startsOn}`}
                className="flex h-full flex-1 items-end justify-center"
                onPointerEnter={() => setPointed(startsOn)}
              >
                {share !== null && (
                  <div
                    className={`w-3/5 max-w-6 rounded-t bg-primary ${current ? 'opacity-45' : ''}`}
                    style={{ height: `${share * 100}%` }}
                  />
                )}
              </div>
            ))}
          </div>
        </div>
        <div className="ml-8 flex pt-1 text-muted-foreground tabular-nums">
          {bars.map(({ startsOn, monday }, index) => (
            <span key={startsOn} className="flex w-0 flex-1 justify-center whitespace-nowrap">
              {(bars.length - 1 - index) % LABEL_EVERY === 0 ? monday : ''}
            </span>
          ))}
        </div>
      </div>
      {recordedSince && (
        <p className="text-sm text-muted-foreground">{t.usage.recordedSince(recordedSince)}</p>
      )}
    </figure>
  );
}
