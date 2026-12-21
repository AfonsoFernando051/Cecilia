'use client';

import { useMessages } from '@missa/app-core';
import { ChevronLeft } from 'lucide-react';
import { isVocalScreen, VocalContent } from '../warmup/vocal-content';
import { OfflineVocal, offlineVocalPath } from '../warmup/vocal-link';

/** O Treino vocal sem rede (BR50): tudo dele roda no aparelho, então a entrada offline o abre. */
export function OfflineVocalScreen({ screen }: { readonly screen: string }) {
  const t = useMessages();
  return (
    <OfflineVocal>
      <main id="content" className="frame grid content-start gap-5 py-6">
        <a href={isVocalScreen(screen) ? offlineVocalPath() : '/offline'} className="tuner-back">
          <ChevronLeft aria-hidden size={20} strokeWidth={1.75} />
          {t.common.back}
        </a>
        <VocalContent screen={screen} />
      </main>
    </OfflineVocal>
  );
}
