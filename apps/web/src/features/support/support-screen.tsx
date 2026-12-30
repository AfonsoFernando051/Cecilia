'use client';

import { supportPix, useMessages } from '@missa/app-core';
import { Copy } from 'lucide-react';
import { useId, useState } from 'react';
import { PageHeader } from '../../components/page-header';
import { Button } from '../../components/ui/button';

/** Margem clara de 4 módulos, que os leitores de QR Code exigem. */
const QUIET_ZONE = 4;

function PixQrCode({ label }: { readonly label: string }) {
  const { size, path } = supportPix.qrCode;
  const side = size + QUIET_ZONE * 2;
  // Preto no branco também no tema escuro: nem todo banco lê um código invertido.
  return (
    <svg
      role="img"
      aria-label={label}
      viewBox={`${-QUIET_ZONE} ${-QUIET_ZONE} ${side} ${side}`}
      shapeRendering="crispEdges"
      className="w-full max-w-64 rounded-xl"
    >
      <rect x={-QUIET_ZONE} y={-QUIET_ZONE} width={side} height={side} fill="#fff" />
      <path d={path} fill="#000" />
    </svg>
  );
}

/** O pedido de ajuda para manter o app, por Pix e sem valor sugerido (BR79). */
export function SupportScreen() {
  const messages = useMessages();
  const t = messages.support;
  const titleId = useId();
  const [feedback, setFeedback] = useState('');

  async function copyCode() {
    try {
      await navigator.clipboard.writeText(supportPix.code);
      setFeedback(t.copied);
    } catch {
      setFeedback(t.copyFailed);
    }
  }

  return (
    <>
      <PageHeader title={messages.navigation.support} description={<p>{t.intro}</p>} />
      <section className="panel grid max-w-xl gap-4 p-4" aria-labelledby={titleId}>
        <h2 id={titleId}>{t.pixTitle}</h2>
        <p>{t.scan}</p>
        <div className="grid justify-items-center gap-4">
          <PixQrCode label={t.qrCode} />
          <Button onClick={() => void copyCode()}>
            <Copy aria-hidden size={18} />
            {t.copy}
          </Button>
          {feedback && <p role="status">{feedback}</p>}
        </div>
        <dl className="grid gap-3">
          <div>
            <dt className="text-sm text-muted-foreground">{t.key}</dt>
            <dd className="select-all break-all font-semibold">{supportPix.key}</dd>
          </div>
          <div>
            <dt className="text-sm text-muted-foreground">{t.receiver}</dt>
            <dd className="font-semibold">{supportPix.receiver}</dd>
          </div>
        </dl>
        <p className="text-sm text-muted-foreground">{t.check}</p>
      </section>
      <p className="mt-4 max-w-xl text-muted-foreground">{t.voluntary}</p>
    </>
  );
}
