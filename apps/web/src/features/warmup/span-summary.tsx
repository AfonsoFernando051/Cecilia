'use client';

import { useMessages, useNoteName } from '@missa/app-core';
import type { VocalSpan } from '@missa/domain';
import { VocalLink } from './vocal-link';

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
      <VocalLink to="span" className="font-semibold text-primary underline">
        {t.change}
      </VocalLink>
    </p>
  );
}
