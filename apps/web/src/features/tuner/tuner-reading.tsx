'use client';

import { type TunerAction, type TunerDescription, useMessages } from '@missa/app-core';
import { ArrowDown, ArrowUp, Check, type LucideIcon } from 'lucide-react';

/** O ponteiro mostra de −50 a +50 cents; além disso, fica na ponta e o número diz o resto. */
const SCALE_CENTS = 50;

/** A forma reforça o texto da ação; a cor nunca fica sozinha (ADR-033). */
const ACTION_ICONS: Readonly<Record<TunerAction, LucideIcon>> = {
  raise: ArrowUp,
  lower: ArrowDown,
  'in-tune': Check,
};

/** Posição do ponteiro na escala, em porcentagem: os 100 cents dela ocupam 100%, do −50 ao +50. */
function needlePosition(cents: number): number {
  return SCALE_CENTS + Math.max(-SCALE_CENTS, Math.min(SCALE_CENTS, cents));
}

function Meter({ cents, action }: { cents: number | null; action: TunerAction | null }) {
  return (
    // O desvio e a ação já estão em texto; a escala é só para os olhos.
    <div aria-hidden className="tuner-meter">
      <div className="tuner-meter-track" />
      <div className="tuner-meter-zone" />
      <div className="tuner-meter-center" />
      {cents !== null && (
        <div
          data-testid="tuner-needle"
          data-action={action ?? undefined}
          className="tuner-needle"
          style={{ left: `${needlePosition(cents)}%` }}
        />
      )}
      <div className="tuner-meter-scale">
        <span>−{SCALE_CENTS}</span>
        <span>0</span>
        <span>+{SCALE_CENTS}</span>
      </div>
    </div>
  );
}

/**
 * A leitura do afinador: nota grande, desvio em cents, a ação em texto e forma, e o ponteiro.
 * `cents` é o desvio sem arredondar, para o ponteiro andar sem saltos.
 */
export function TunerReadingView({
  description,
  cents,
}: {
  readonly description: TunerDescription;
  readonly cents: number;
}) {
  const t = useMessages();
  if (description.kind === 'waiting') {
    return (
      <div className="tuner-reading">
        <p className="tuner-prompt">{description.prompt}</p>
        <Meter cents={null} action={null} />
      </div>
    );
  }
  const Icon = ACTION_ICONS[description.action];
  return (
    <div className="tuner-reading" data-sounding={description.sounding}>
      <p className="tuner-note">{description.note}</p>
      <p className="tuner-deviation">{description.deviation}</p>
      <p className="tuner-action" data-action={description.action}>
        <Icon aria-hidden size={22} strokeWidth={2.25} />
        {description.actionLabel}
      </p>
      {!description.sounding && <p className="badge">{t.tuner.noSound}</p>}
      <Meter cents={cents} action={description.action} />
    </div>
  );
}
