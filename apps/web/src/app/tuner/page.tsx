import { interfaceMessages as t } from '@missa/i18n';
import type { Metadata } from 'next';
import { Suspense } from 'react';
import { LoadingState } from '../../components/states';
import { TunerScreen } from '../../features/tuner/tuner-screen';

export const metadata: Metadata = { title: t.tuner.title };

/**
 * Afinador público, sem conta (BR27): o documento é estático e o service worker o guarda para
 * abrir sem rede, como `/offline` (ADR-033).
 */
export default function Page() {
  return (
    <Suspense
      fallback={
        <main id="content">
          <LoadingState />
        </main>
      }
    >
      <TunerScreen />
    </Suspense>
  );
}
