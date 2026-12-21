'use client';

import { useMessages } from '@missa/app-core';
import { noteOfMidi } from '@missa/chords';
import type { VocalSpan } from '@missa/domain';
import Link from 'next/link';

/** O nome de uma nota por extenso, com a oitava: "Lá 2". */
export function useNoteName(): (midi: number) => string {
  const { spokenNote } = useMessages().tuner;
  return (midi) => {
    const { pitchClass, octave } = noteOfMidi(midi);
    return spokenNote(pitchClass, octave);
  };
}

/** "Lá 2 a Mi 4". */
export function SpanText({ span }: { readonly span: VocalSpan }) {
  const t = useMessages().warmup.span;
  const nameOf = useNoteName();
  return <>{t.value(nameOf(span.lowest), nameOf(span.highest))}</>;
}

/** No exercício, a extensão da pessoa toma o lugar da escolha entre grave, média e aguda. */
export function SpanSummary({ span }: { readonly span: VocalSpan }) {
  const t = useMessages().warmup.span;
  return (
    <p className="text-sm">
      {t.yours}:{' '}
      <b className="text-chord">
        <SpanText span={span} />
      </b>
      .{' '}
      <Link href="/vocal/span" className="font-semibold text-primary underline">
        {t.change}
      </Link>
    </p>
  );
}
