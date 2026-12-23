import { interfaceMessages as t } from '@missa/i18n';
import type { Metadata } from 'next';
import { Suspense } from 'react';
import { LoadingState } from '../../components/states';
import { MetronomeScreen } from '../../features/metronome/metronome-screen';

export const metadata: Metadata = { title: t.metronome.title };

/** Metrônomo público, sem conta (BR55): o service worker guarda o documento, como o afinador. */
export default function Page() {
  return (
    <Suspense
      fallback={
        <main id="content">
          <LoadingState />
        </main>
      }
    >
      <MetronomeScreen />
    </Suspense>
  );
}
