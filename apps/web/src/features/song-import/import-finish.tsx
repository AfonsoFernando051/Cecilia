'use client';

import { useMessages, type SongImport } from '@missa/app-core';
import { Button } from '../../components/ui/button';

/** Declaração do lote, escolha entre publicar e deixar na fila, envio e resultado. */
export function ImportFinish({ batch }: { readonly batch: SongImport }) {
  const t = useMessages();
  const { totals, sending, authorized, authorizationError, publishNow } = batch;
  const finished = totals.published + totals.queued;
  return (
    <section className="panel grid gap-4 p-4" aria-labelledby="finish-title">
      <h2 id="finish-title">{t.songImport.finish}</h2>
      {totals.pending > 0 && (
        <fieldset disabled={sending !== null} className="grid gap-4">
          <div className="grid gap-1">
            <label className="flex min-h-11 items-start gap-3 font-normal">
              <input
                type="checkbox"
                checked={authorized}
                onChange={(e) => batch.setAuthorized(e.currentTarget.checked)}
              />
              {t.songImport.declaration}
            </label>
            {authorizationError && (
              <p role="alert" className="field-error">
                {authorizationError}
              </p>
            )}
          </div>
          <div className="grid gap-1">
            <label className="flex min-h-11 items-start gap-3 font-normal">
              <input
                type="checkbox"
                checked={publishNow}
                aria-describedby="publish-now-hint"
                onChange={(e) => batch.setPublishNow(e.currentTarget.checked)}
              />
              {t.songImport.publishNow}
            </label>
            <span id="publish-now-hint" className="field-hint">
              {t.songImport.publishNowHint}
            </span>
          </div>
          <Button type="button" className="justify-self-start" onClick={() => void batch.send()}>
            {publishNow
              ? t.songImport.submitPublish(totals.pending)
              : t.songImport.submitQueue(totals.pending)}
          </Button>
        </fieldset>
      )}
      {sending && (
        <p role="status" aria-busy="true">
          {t.songImport.progress(sending.done, sending.total)}
        </p>
      )}
      {!sending && finished + totals.failed > 0 && (
        <p role="status" className="font-semibold">
          {t.songImport.summary(totals.published, totals.queued, totals.failed)}
        </p>
      )}
      {!sending && finished > 0 && (
        <Button
          type="button"
          variant="outline"
          className="justify-self-start"
          onClick={batch.clearFinished}
        >
          {t.songImport.clearDone}
        </Button>
      )}
    </section>
  );
}
