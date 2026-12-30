'use client';

import { partnerPix, supportPix, useMessages, type PixReceiver } from '@missa/app-core';
import type { Messages } from '@missa/i18n';
import { Copy } from 'lucide-react';
import { useId, useState } from 'react';
import { PageHeader } from '../../components/page-header';
import { Button } from '../../components/ui/button';

/** Margem clara de 4 módulos, que os leitores de QR Code exigem. */
const QUIET_ZONE = 4;

function PixQrCode({ qrCode, label }: { qrCode: PixReceiver['qrCode']; label: string }) {
  const { size, path } = qrCode;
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

interface PixPanelProps {
  readonly pix: PixReceiver;
  readonly labels: Messages['support']['app' | 'partner'];
}

function PixPanel({ pix, labels }: PixPanelProps) {
  const t = useMessages().support;
  const titleId = useId();
  const [feedback, setFeedback] = useState('');

  async function copyCode() {
    try {
      await navigator.clipboard.writeText(pix.code);
      setFeedback(t.copied);
    } catch {
      setFeedback(t.copyFailed);
    }
  }

  return (
    <section className="panel grid max-w-xl gap-4 p-4" aria-labelledby={titleId}>
      <h2 id={titleId}>{labels.title}</h2>
      <p>{labels.text}</p>
      <div className="grid justify-items-center gap-4">
        <PixQrCode qrCode={pix.qrCode} label={labels.qrCode} />
        <Button onClick={() => void copyCode()}>
          <Copy aria-hidden size={18} />
          {labels.copy}
        </Button>
        {feedback && <p role="status">{feedback}</p>}
      </div>
      <dl className="grid gap-3">
        <div>
          <dt className="text-sm text-muted-foreground">{t.key}</dt>
          <dd className="select-all break-all font-semibold">{pix.key}</dd>
        </div>
        <div>
          <dt className="text-sm text-muted-foreground">{t.receiver}</dt>
          <dd className="font-semibold">{pix.receiver}</dd>
        </div>
      </dl>
      <p className="text-sm text-muted-foreground">{labels.check}</p>
    </section>
  );
}

/** Os pedidos de ajuda por Pix, sem valor sugerido: para o app (BR79) e para o parceiro (BR81). */
export function SupportScreen() {
  const messages = useMessages();
  const t = messages.support;
  return (
    <>
      <PageHeader title={messages.navigation.support} description={<p>{t.intro}</p>} />
      <div className="grid gap-6">
        <p className="max-w-xl">{t.scan}</p>
        <PixPanel pix={supportPix} labels={t.app} />
        <PixPanel pix={partnerPix} labels={t.partner} />
        <p className="max-w-xl text-muted-foreground">{t.voluntary}</p>
      </div>
    </>
  );
}
