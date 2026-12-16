'use client';

import {
  DIAL_IN_TUNE_CENTS,
  dialAngle,
  dialPoint,
  dialTicks,
  type TunerAction,
  type TunerDescription,
  useMessages,
} from '@missa/app-core';
import { ArrowDown, ArrowUp, Check, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';

/** A forma reforça o texto da ação; a cor nunca fica sozinha (ADR-033). */
const ACTION_ICONS: Readonly<Record<TunerAction, LucideIcon>> = {
  raise: ArrowUp,
  lower: ArrowDown,
  'in-tune': Check,
};

/** O mostrador: arco de 180°, centro embaixo, no sistema de coordenadas do SVG. */
const CENTER = { x: 160, y: 168 } as const;
const RADIUS = 140;

const onArc = (angle: number, radius: number) => dialPoint(angle, radius, CENTER);

function arcPath(from: number, to: number, radius = RADIUS) {
  const start = onArc(from, radius);
  const end = onArc(to, radius);
  return `M ${start.x} ${start.y} A ${radius} ${radius} 0 0 1 ${end.x} ${end.y}`;
}

const TICKS = dialTicks();
const IN_TUNE_ANGLE = dialAngle(DIAL_IN_TUNE_CENTS);

/**
 * O mostrador do afinador: o arco com a faixa do afinado no alto e um marcador que corre por
 * ele. O desvio e a ação já estão em texto; o mostrador é só para os olhos.
 */
function Dial({
  cents,
  action,
  children,
}: {
  cents: number | null;
  action: TunerAction | null;
  children: ReactNode;
}) {
  return (
    <div className="tuner-dial" data-action={action ?? undefined}>
      <svg aria-hidden viewBox="0 0 320 200" className="tuner-dial-svg">
        <path d={arcPath(-90, 90)} className="tuner-dial-track" />
        <path d={arcPath(-IN_TUNE_ANGLE, IN_TUNE_ANGLE)} className="tuner-dial-zone" />
        {TICKS.map((tick) => {
          const outer = onArc(tick.angle, RADIUS - 16);
          const inner = onArc(tick.angle, RADIUS - (tick.major ? 34 : 26));
          return (
            <line
              key={tick.cents}
              x1={inner.x}
              y1={inner.y}
              x2={outer.x}
              y2={outer.y}
              className="tuner-dial-tick"
              data-major={tick.major || undefined}
              data-in-tune={tick.inTune || undefined}
            />
          );
        })}
        <text
          x={onArc(-90, RADIUS).x}
          y={CENTER.y + 26}
          textAnchor="middle"
          className="tuner-dial-sign"
        >
          ♭
        </text>
        <text
          x={onArc(90, RADIUS).x}
          y={CENTER.y + 26}
          textAnchor="middle"
          className="tuner-dial-sign"
        >
          ♯
        </text>
        {cents !== null && (
          <g
            data-testid="tuner-needle"
            data-action={action ?? undefined}
            className="tuner-needle"
            style={{
              transform: `rotate(${dialAngle(cents)}deg)`,
              transformOrigin: `${CENTER.x}px ${CENTER.y}px`,
            }}
          >
            <line
              x1={CENTER.x}
              y1={CENTER.y - RADIUS + 18}
              x2={CENTER.x}
              y2={CENTER.y - RADIUS + 44}
              className="tuner-needle-line"
            />
            <circle cx={CENTER.x} cy={CENTER.y - RADIUS} r={11} className="tuner-needle-dot" />
          </g>
        )}
      </svg>
      <div className="tuner-dial-center">{children}</div>
    </div>
  );
}

/**
 * A leitura do afinador: o mostrador com a nota e o desvio no meio, e a ação em texto e forma.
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
        <Dial cents={null} action={null}>
          <p className="tuner-prompt">{description.prompt}</p>
        </Dial>
        <div className="tuner-action-row" />
      </div>
    );
  }
  const Icon = ACTION_ICONS[description.action];
  return (
    <div className="tuner-reading" data-sounding={description.sounding}>
      <Dial cents={cents} action={description.action}>
        <p className="tuner-note">{description.note}</p>
        <p className="tuner-deviation">{description.deviation}</p>
      </Dial>
      {/* A linha da ação tem sempre a mesma altura: a tela não pula quando o som chega ou some. */}
      <div className="tuner-action-row">
        <p className="tuner-action" data-action={description.action}>
          <Icon aria-hidden size={22} strokeWidth={2.25} />
          {description.actionLabel}
        </p>
        {!description.sounding && <p className="badge">{t.tuner.noSound}</p>}
      </div>
    </div>
  );
}
