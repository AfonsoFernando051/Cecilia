'use client';

import {
  describeMicrophoneFailure,
  describeTunerReading,
  type MicrophoneFailure,
  type TunerController,
  useMessages,
  useTuner,
  useTunerAnnouncement,
} from '@missa/app-core';
import {
  MAX_REFERENCE_A4,
  MIN_REFERENCE_A4,
  TUNING_IDS,
  type TunerMode,
  type TuningId,
} from '@missa/chords';
import { ChevronLeft } from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import { useState, useSyncExternalStore } from 'react';
import { PageHeader } from '../../components/page-header';
import { Button } from '../../components/ui/button';
import { SelectField } from '../../components/ui/field';
import { useWakeLock } from '../wake-lock/use-wake-lock';
import { backPathOf } from './back-path';
import { TunerReadingView } from './tuner-reading';
import { TunerStrings } from './tuner-strings';
import { useReferenceA4 } from './use-reference-a4';

const CHROMATIC = 'chromatic';
type Choice = TuningId | typeof CHROMATIC;

const isChoice = (value: string): value is Choice =>
  value === CHROMATIC || TUNING_IDS.some((id) => id === value);

/** Lá de referência em hertz inteiros, de 430 a 450 (ADR-033, decisão 3). */
const REFERENCES = Array.from(
  { length: MAX_REFERENCE_A4 - MIN_REFERENCE_A4 + 1 },
  (_value, index) => MIN_REFERENCE_A4 + index,
);

function modeOf(choice: Choice, lockedString: number | null): TunerMode {
  return choice === CHROMATIC
    ? { kind: 'chromatic' }
    : { kind: 'instrument', tuning: choice, lockedString };
}

function MicrophoneProblem({
  failure,
  retry,
  openSettings,
}: {
  readonly failure: MicrophoneFailure;
  readonly retry: () => void;
  readonly openSettings: TunerController['openSettings'];
}) {
  const t = useMessages();
  const { message, retryLabel } = describeMicrophoneFailure(failure, t);
  return (
    <div role="alert" className="notice notice-warning grid justify-items-start gap-3">
      <p className="font-semibold text-foreground">{message}</p>
      {/* Na web toda recusa chega como `denied`, e o navegador pode não perguntar de novo. */}
      {failure === 'denied' && <p>{t.tuner.browserPermissionHelp}</p>}
      {retryLabel && <Button onClick={retry}>{retryLabel}</Button>}
      {openSettings && (
        <Button variant="outline" onClick={() => void openSettings()}>
          {t.tuner.openSettings}
        </Button>
      )}
    </div>
  );
}

const noChanges = () => () => undefined;

/**
 * Afinador (RF31, ADR-033): pública, sem conta e sem servidor (BR27). O microfone só é pedido
 * com esta tela aberta e à vista, e o som nunca sai do aparelho (BR26).
 */
export function TunerScreen() {
  const t = useMessages();
  // O documento guardado pelo worker foi renderizado sem a query da navegação offline.
  const params = useSearchParams();
  const back = backPathOf(
    useSyncExternalStore(
      noChanges,
      () => params.get('back'),
      () => null,
    ),
  );
  const [choice, setChoice] = useState<Choice>('guitar');
  const [lockedString, setLockedString] = useState<number | null>(null);
  const { referenceA4, setReferenceA4 } = useReferenceA4();
  const mode = modeOf(choice, lockedString);
  const { status, retry, openSettings } = useTuner({ mode, referenceA4 });
  const listening = status.kind === 'listening';
  useWakeLock(listening);
  const description = listening ? describeTunerReading(status.reading, mode, t) : null;
  const announcement = useTunerAnnouncement(description);
  const reading = listening ? status.reading : null;

  const choose = (value: string) => {
    if (!isChoice(value)) return;
    setChoice(value);
    setLockedString(null);
  };

  return (
    <main id="content" className="frame grid max-w-2xl gap-5 py-6">
      <a href={back} className="tuner-back">
        <ChevronLeft aria-hidden size={20} strokeWidth={1.75} />
        {t.common.back}
      </a>
      <PageHeader title={t.tuner.title} description={<p>{t.tuner.privacy}</p>} />
      <div className="tuner-settings">
        <SelectField
          label={t.tuner.instrument}
          value={choice}
          onChange={(event) => choose(event.currentTarget.value)}
        >
          {TUNING_IDS.map((id) => (
            <option key={id} value={id}>
              {t.tuner.tunings[id]}
            </option>
          ))}
          <option value={CHROMATIC}>{t.tuner.chromatic}</option>
        </SelectField>
        <SelectField
          label={t.tuner.referenceA4}
          value={String(referenceA4)}
          onChange={(event) => setReferenceA4(Number(event.currentTarget.value))}
        >
          {REFERENCES.map((hertz) => (
            <option key={hertz} value={hertz}>
              {t.tuner.hertz(hertz)}
            </option>
          ))}
        </SelectField>
      </div>
      <div className="tuner-stage grid gap-6">
        <section aria-label={t.tuner.reading}>
          {description && reading ? (
            <TunerReadingView
              description={description}
              cents={reading.kind === 'note' ? reading.cents : 0}
            />
          ) : status.kind === 'failed' ? (
            <MicrophoneProblem failure={status.failure} retry={retry} openSettings={openSettings} />
          ) : status.kind === 'unavailable' ? (
            <MicrophoneProblem failure="unsupported" retry={retry} openSettings={null} />
          ) : (
            // Abrindo, ou voltando de segundo plano: o microfone liga de novo sozinho.
            // O pedido de permissão do navegador fica fora da página: a tela diz o que esperar.
            <div role="status" className="grid gap-1 text-center">
              <p className="tuner-prompt">{t.tuner.starting}</p>
              <p className="text-sm text-muted-foreground">{t.tuner.startingHint}</p>
            </div>
          )}
        </section>
        {mode.kind === 'instrument' && (
          <TunerStrings
            tuning={mode.tuning}
            target={reading?.kind === 'note' ? reading.string : null}
            locked={lockedString}
            onToggle={(string) =>
              setLockedString((current) => (current === string ? null : string))
            }
          />
        )}
      </div>
      <p aria-live="polite" aria-atomic="true" className="sr-only">
        {announcement}
      </p>
    </main>
  );
}
