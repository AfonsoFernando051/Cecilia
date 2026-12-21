import { interfaceMessages as t } from '@missa/i18n';
import type { Metadata } from 'next';
import { SpanScreen } from '../../../../features/warmup/span-screen';

export const metadata: Metadata = { title: t.warmup.span.title };

export default function Page() {
  return <SpanScreen />;
}
