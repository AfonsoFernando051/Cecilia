'use client';

import { useMessages, useNoteName, useSpanMeter, type SpanMeter } from '@missa/app-core';
import type { Extreme } from '@missa/chords';
import { SPAN_NOTES, checkSpan, limitsOf, withSpan, type VocalSpan } from '@missa/domain';
import { Check, Mic } from 'lucide-react';
import { useId, useState } from 'react';
import { PageHeader } from '../../components/page-header';
import { Button } from '../../components/ui/button';
import { SelectField } from '../../components/ui/field';
import { SpanText, VoiceTypeHint } from './span-summary';
import { useWarmupSettings } from './use-warmup-settings';
import { MicrophoneNotice } from './voice-feedback';

/** Minha extensão (BR50): medir com o microfone ou informar, conferir e guardar no aparelho. */
export function SpanScreen() {
  const t = useMessages().warmup.span;
  const settings = useWarmupSettings();
  const [notice, setNotice] = useState<string | null>(null);
  /** O que a pessoa mudou e ainda não guardou. */
  const [draft, setDraft] = useState<VocalSpan | null>(null);
  const change = (span: VocalSpan) => {
    setDraft(span);
    setNotice(null);
  };
  /** A medida acabou de sair e ainda não foi guardada. */
  const [measured, setMeasured] = useState<VocalSpan | null>(null);
  const meter = useSpanMeter((span) => {
    change(span);
    setMeasured(span);
  });
  const { floor, ceiling } = limitsOf(settings.voice);
  const span = draft ?? settings.span ?? { lowest: floor, highest: ceiling };
  const keep = (next: VocalSpan | null) => {
    settings.change(withSpan(settings, next));
    setDraft(null);
    setMeasured(null);
    meter.cancel();
    setNotice(next ? t.saved : t.removed);
  };

  return (
    <div className="grid max-w-xl gap-6">
      <PageHeader title={t.title} description={<p>{t.intro}</p>} />
      {settings.span && !meter.side && (
        <div className="grid gap-1">
          <p>
            {t.yours}:{' '}
            <b className="text-chord">
              <SpanText span={settings.span} />
            </b>
          </p>
          {!measured && <VoiceTypeHint span={settings.span} />}
        </div>
      )}
      {measured && !meter.side && <Measured span={measured} />}
      {meter.available && <Measure meter={meter} again={measured !== null} />}
      {/* Sem microfone, as notas à mão são a saída: ficam à vista junto do aviso. */}
      {(!meter.side || meter.failure) && (
        <ByHand
          span={span}
          onChange={change}
          onSave={() => keep(span)}
          onRemove={settings.span ? () => keep(null) : null}
        />
      )}
      <p role="status" className="font-semibold">
        {notice}
      </p>
    </div>
  );
}

/** O que se mediu, com o aviso de que falta guardar. */
function Measured({ span }: { readonly span: VocalSpan }) {
  const t = useMessages().warmup.span;
  const nameOf = useNoteName();
  const usable = checkSpan(span) === 'ok';
  const describe = usable ? t.measured : t.measuredNarrow;
  const text = describe(nameOf(span.lowest), nameOf(span.highest));
  return (
    <div role="status" className="panel grid gap-1 p-4">
      <p className="font-semibold">{text}</p>
      {usable && <VoiceTypeHint span={span} />}
    </div>
  );
}

interface MeasureProps {
  readonly meter: SpanMeter;
  /** Já há uma medida à espera: guardar passa a ser a ação principal. */
  readonly again: boolean;
}

function Measure({ meter, again }: MeasureProps) {
  const t = useMessages().warmup.span;
  if (!meter.side) {
    return (
      <div className="grid gap-2">
        <Button variant={again ? 'outline' : 'default'} onClick={meter.start}>
          <Mic aria-hidden size={18} strokeWidth={1.75} />
          {again ? t.measureAgain : t.measure}
        </Button>
        <p className="text-sm text-muted-foreground">{t.measureHint}</p>
      </div>
    );
  }
  return (
    <section className="panel grid gap-4 p-4 text-center" aria-label={t.steps[meter.side]}>
      <p className="rubric">{t.steps[meter.side]}</p>
      {meter.failure ? (
        <MicrophoneNotice failure={meter.failure} deniedText={t.denied} onRetry={meter.start} />
      ) : (
        <Searching meter={meter} side={meter.side} />
      )}
      <Button variant="ghost" onClick={meter.cancel}>
        {t.cancel}
      </Button>
    </section>
  );
}

function Searching({ meter, side }: { readonly meter: SpanMeter; readonly side: Extreme }) {
  const messages = useMessages();
  const t = messages.warmup.span;
  const nameOf = useNoteName();
  const { current, extreme } = meter;
  return (
    <>
      <p>{t.instructions[side]}</p>
      <div className="grid gap-1">
        <p className="eyebrow">{t.now}</p>
        {/* Sem região viva: o leitor de tela falaria por cima de quem canta. */}
        <p className="min-h-9 text-2xl font-extrabold">
          {meter.status === 'starting'
            ? messages.warmup.ear.starting
            : current === null
              ? t.quiet
              : nameOf(current)}
        </p>
      </div>
      <p>
        {t.soFar[side]}: <b className="text-chord">{extreme === null ? t.none : nameOf(extreme)}</b>
      </p>
      <Button disabled={extreme === null} onClick={meter.confirm}>
        <Check aria-hidden size={18} strokeWidth={1.75} />
        {t.confirm[side]}
      </Button>
      {extreme !== null && (
        <Button variant="outline" onClick={meter.redo}>
          {t.redo}
        </Button>
      )}
    </>
  );
}

interface ByHandProps {
  readonly span: VocalSpan;
  readonly onChange: (span: VocalSpan) => void;
  readonly onSave: () => void;
  readonly onRemove: (() => void) | null;
}

function ByHand({ span, onChange, onSave, onRemove }: ByHandProps) {
  const t = useMessages().warmup.span;
  const titleId = useId();
  const check = checkSpan(span);
  return (
    <section aria-labelledby={titleId} className="grid gap-3">
      <h2 id={titleId} className="eyebrow text-muted-foreground">
        {t.byHand}
      </h2>
      <p className="text-sm text-muted-foreground">{t.byHandHint}</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <NoteField
          label={t.lowest}
          value={span.lowest}
          onChange={(lowest) => onChange({ ...span, lowest })}
        />
        <NoteField
          label={t.highest}
          value={span.highest}
          onChange={(highest) => onChange({ ...span, highest })}
        />
      </div>
      {check !== 'ok' && (
        <p role="alert" className="field-error">
          {t.checks[check]}
        </p>
      )}
      <Button disabled={check !== 'ok'} onClick={onSave}>
        {t.save}
      </Button>
      <p className="text-sm text-muted-foreground">{t.restartsTrack}</p>
      {onRemove && (
        <Button variant="ghost" onClick={onRemove}>
          {t.remove}
        </Button>
      )}
    </section>
  );
}

function NoteField({
  label,
  value,
  onChange,
}: {
  readonly label: string;
  readonly value: number;
  readonly onChange: (midi: number) => void;
}) {
  const nameOf = useNoteName();
  return (
    <SelectField
      label={label}
      value={value}
      onChange={(event) => onChange(Number(event.currentTarget.value))}
    >
      {SPAN_NOTES.map((midi) => (
        <option key={midi} value={midi}>
          {nameOf(midi)}
        </option>
      ))}
    </SelectField>
  );
}
