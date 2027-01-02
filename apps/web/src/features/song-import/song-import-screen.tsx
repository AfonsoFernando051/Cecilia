'use client';

import { useApiMode, useMessages, useSongImport, type SongImport } from '@missa/app-core';
import { useEffect } from 'react';
import { MockBadge } from '../../components/mock-badge';
import { PageHeader } from '../../components/page-header';
import { ImportersOnly } from './importers-only';
import { ImportFinish } from './import-finish';
import { ImportItemCard } from './import-item-card';
import { ImportSources } from './import-sources';

/** Importação de músicas em lote, só para quem modera ou administra (BR87, RF69). */
export function SongImportScreen() {
  const t = useMessages();
  const demo = useApiMode() === 'demo';
  return (
    <>
      <PageHeader
        title={t.songImport.title}
        description={
          <p className="flex flex-wrap items-center gap-2">
            {demo && <MockBadge label={t.moderation.simulated} />}
            {t.songImport.description}
          </p>
        }
      />
      <ImportersOnly>
        <Batch />
      </ImportersOnly>
    </>
  );
}

/** O lote só existe nesta tela: o navegador avisa antes de perdê-lo. */
function useLeaveWarning({ totals }: SongImport) {
  const unfinished = totals.pending > 0;
  useEffect(() => {
    if (!unfinished) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [unfinished]);
}

function Batch() {
  const t = useMessages();
  const batch = useSongImport();
  useLeaveWarning(batch);
  return (
    <div className="grid gap-8">
      <ImportSources batch={batch} />
      <section className="grid gap-4" aria-labelledby="batch-title">
        <h2 id="batch-title">{t.songImport.batch}</h2>
        {batch.items.length === 0 ? (
          <p className="text-muted-foreground">{t.songImport.empty}</p>
        ) : (
          batch.items.map((item) => (
            <ImportItemCard
              key={item.id}
              item={item}
              busy={batch.sending !== null}
              onEdit={(next) => batch.edit(item.id, next)}
              onRemove={() => batch.remove(item.id)}
            />
          ))
        )}
      </section>
      {batch.items.length > 0 && <ImportFinish batch={batch} />}
    </div>
  );
}
