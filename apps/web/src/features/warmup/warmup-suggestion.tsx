'use client';

import { useClock, useMessages } from '@missa/app-core';
import { routineSeconds, warmupSuggestion, type MinistryEvent } from '@missa/domain';
import { Mic, Play } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Button, ButtonLink } from '../../components/ui/button';
import { useWarmupSettings } from './use-warmup-settings';

/** De quanto em quanto tempo a sugestão confere a hora: ela entra e sai sozinha. */
const RECHECK_MS = 30_000;

function useNow(): Date {
  const clock = useClock();
  const [now, setNow] = useState(clock);
  useEffect(() => {
    const timer = setInterval(() => setNow(clock()), RECHECK_MS);
    return () => clearInterval(timer);
  }, [clock]);
  return now;
}

/**
 * O convite para aquecer a voz: aparece uma hora antes do evento e some quando ele começa. "Agora
 * não" o dispensa só para aquele evento; o interruptor do Aquecimento o desliga de vez.
 */
export function WarmupSuggestion({ events }: { events: readonly MinistryEvent[] }) {
  const t = useMessages().warmup;
  const now = useNow();
  const settings = useWarmupSettings();
  const event = warmupSuggestion(events, now, {
    enabled: settings.suggest,
    dismissed: settings.dismissed,
  });
  if (!event) return null;
  const minutesLeft = Math.ceil((Date.parse(event.startsAt) - now.getTime()) / 60_000);

  return (
    <section aria-label={t.suggestion.label} className="warmup-suggestion">
      <div className="flex items-start gap-3">
        <span aria-hidden className="warmup-suggestion-icon">
          <Mic size={24} strokeWidth={1.75} />
        </span>
        <div className="grid min-w-0 gap-1">
          <p className="eyebrow text-primary">{t.suggestion.startsIn(minutesLeft)}</p>
          <h2 className="text-lg leading-snug font-extrabold">{t.suggestion.title(event.title)}</h2>
          <p className="text-sm text-muted-foreground">
            {t.suggestion.routine(routineSeconds('before-event') / 60)}
          </p>
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <ButtonLink href={`/warmup/before-event?event=${encodeURIComponent(event.id)}`}>
          <Play aria-hidden size={18} strokeWidth={1.75} />
          {t.suggestion.start}
        </ButtonLink>
        <Button
          variant="outline"
          onClick={() => settings.change({ dismissed: [...settings.dismissed, event.id] })}
        >
          {t.suggestion.dismiss}
        </Button>
      </div>
    </section>
  );
}
