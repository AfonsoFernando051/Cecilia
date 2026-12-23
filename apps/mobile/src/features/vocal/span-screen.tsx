import { useMessages, useNoteName, useSpanMeter, type SpanMeter } from '@missa/app-core';
import type { Extreme } from '@missa/chords';
import { SPAN_NOTES, checkSpan, limitsOf, withSpan, type VocalSpan } from '@missa/domain';
import { Check, Mic } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';
import { useTheme } from '../../theme/theme';
import { Button } from '../../ui/button';
import { Panel } from '../../ui/panel';
import { Screen } from '../../ui/screen';
import { SelectField } from '../../ui/select-field';
import { Body, Heading, Muted, Rubric, Strong } from '../../ui/text';
import { VoiceTypeHint, useSpanText } from './span-summary';
import { useVocalSettings } from './vocal-settings';
import { MicrophoneNotice } from './voice-feedback';

/** Minha extensão (BR50): medir com o microfone ou informar, conferir e guardar no aparelho. */
export function SpanScreen() {
  const { span: t, eyebrow } = useMessages().warmup;
  const { spacing, colors } = useTheme();
  const settings = useVocalSettings();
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
  const kept = useSpanText(settings.span);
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
    <Screen title={t.title} eyebrow={eyebrow} back>
      <Muted>{t.intro}</Muted>
      {kept && !meter.side ? (
        <Strong style={{ color: colors.chord }}>{`${t.yours}: ${kept}`}</Strong>
      ) : null}
      {settings.span && !meter.side && !measured && <VoiceTypeHint span={settings.span} />}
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
      <View accessibilityLiveRegion="polite" style={{ minHeight: spacing[6] }}>
        {notice ? <Strong>{notice}</Strong> : null}
      </View>
    </Screen>
  );
}

/** O que se mediu, com o aviso de que falta guardar. */
function Measured({ span }: { readonly span: VocalSpan }) {
  const t = useMessages().warmup.span;
  const nameOf = useNoteName();
  const { spacing } = useTheme();
  const usable = checkSpan(span) === 'ok';
  const describe = usable ? t.measured : t.measuredNarrow;
  const text = describe(nameOf(span.lowest), nameOf(span.highest));
  return (
    <Panel>
      <View accessibilityLiveRegion="polite" style={{ gap: spacing[1] }}>
        <Strong>{text}</Strong>
        {usable && <VoiceTypeHint span={span} />}
      </View>
    </Panel>
  );
}

interface MeasureProps {
  readonly meter: SpanMeter;
  /** Já há uma medida à espera: guardar passa a ser a ação principal. */
  readonly again: boolean;
}

function Measure({ meter, again }: MeasureProps) {
  const t = useMessages().warmup.span;
  const { spacing } = useTheme();
  if (!meter.side) {
    return (
      <View style={{ gap: spacing[2] }}>
        <Button
          label={again ? t.measureAgain : t.measure}
          icon={Mic}
          variant={again ? 'outline' : 'primary'}
          onPress={meter.start}
        />
        <Muted>{t.measureHint}</Muted>
      </View>
    );
  }
  return (
    <Panel>
      <View style={{ gap: spacing[3] }}>
        <Rubric>{t.steps[meter.side]}</Rubric>
        {meter.failure ? (
          <MicrophoneNotice
            failure={meter.failure}
            deniedText={t.denied}
            openSettings={meter.openSettings}
            onRetry={meter.start}
          />
        ) : (
          <Searching meter={meter} side={meter.side} />
        )}
        <Button label={t.cancel} variant="ghost" onPress={meter.cancel} />
      </View>
    </Panel>
  );
}

function Searching({ meter, side }: { readonly meter: SpanMeter; readonly side: Extreme }) {
  const messages = useMessages();
  const t = messages.warmup.span;
  const { colors, spacing } = useTheme();
  const nameOf = useNoteName();
  const { current, extreme } = meter;
  const now =
    meter.status === 'starting'
      ? messages.warmup.ear.starting
      : current === null
        ? t.quiet
        : nameOf(current);
  return (
    <>
      <Body>{t.instructions[side]}</Body>
      {/* Sem região viva: o leitor de tela falaria por cima de quem canta. */}
      <View style={{ alignItems: 'center', gap: spacing[1] }}>
        <Muted>{t.now}</Muted>
        <Strong style={{ fontSize: 24, textAlign: 'center' }}>{now}</Strong>
        <Strong style={{ color: colors.chord }}>
          {`${t.soFar[side]}: ${extreme === null ? t.none : nameOf(extreme)}`}
        </Strong>
      </View>
      <Button
        label={t.confirm[side]}
        icon={Check}
        disabled={extreme === null}
        onPress={meter.confirm}
      />
      {extreme !== null && <Button label={t.redo} variant="outline" onPress={meter.redo} />}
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
  const { spacing } = useTheme();
  const nameOf = useNoteName();
  const options = SPAN_NOTES.map((midi) => ({ value: String(midi), label: nameOf(midi) }));
  const check = checkSpan(span);
  return (
    <View style={{ gap: spacing[3] }}>
      <Heading>{t.byHand}</Heading>
      <Muted>{t.byHandHint}</Muted>
      <SelectField
        label={t.lowest}
        value={String(span.lowest)}
        options={options}
        onChange={(lowest) => onChange({ ...span, lowest: Number(lowest) })}
      />
      <SelectField
        label={t.highest}
        value={String(span.highest)}
        options={options}
        onChange={(highest) => onChange({ ...span, highest: Number(highest) })}
      />
      {check !== 'ok' && <Body accessibilityRole="alert">{t.checks[check]}</Body>}
      <Button label={t.save} disabled={check !== 'ok'} onPress={onSave} />
      <Muted>{t.restartsTrack}</Muted>
      {onRemove ? <Button label={t.remove} variant="ghost" onPress={onRemove} /> : null}
    </View>
  );
}
