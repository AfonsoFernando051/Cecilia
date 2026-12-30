'use client';

import { useMessages } from '@missa/app-core';
import { X } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { KeyStepper } from '../../components/key-stepper';
import { Button } from '../../components/ui/button';
import { cn } from '../../lib/utils';
import { useStagePanel } from './use-stage-panel';

interface KeyPanelProps {
  readonly displayKey: string;
  /** Tom de referência do seletor: o do evento no repertório, o original na música avulsa. */
  readonly referenceKey: string;
  readonly onKeyChange: (key: string) => void;
  /** Aviso do tom pessoal, com a volta ao de referência. */
  readonly notice?: ReactNode;
  /** Capotraste, "Dar o tom" e "Tom para a minha voz". */
  readonly children: ReactNode;
}

/** Tudo o que muda ou dá o tom, atrás de um botão da barra: a cifra fica com a tela. */
export function KeyPanel({
  displayKey,
  referenceKey,
  onKeyChange,
  notice,
  children,
}: KeyPanelProps) {
  const t = useMessages();
  const [open, setOpen] = useState(false);
  const panel = useStagePanel({ open, onOpenChange: setOpen });
  const changed = displayKey !== referenceKey;
  return (
    <div ref={panel.root} className="stage-key" onKeyDown={panel.onKeyDown}>
      <Button
        {...panel.trigger}
        variant="outline"
        className={cn(
          'w-full short:h-14 short:flex-col short:gap-0 short:px-0',
          changed && 'bg-key-changed text-key-changed-foreground',
        )}
      >
        {t.musician.key}{' '}
        <span className={cn('font-mono text-base font-bold', !changed && 'text-chord')}>
          {displayKey}
        </span>
        {changed && <span className="sr-only">{t.keys.original(referenceKey)}</span>}
      </Button>
      {open && (
        <div
          id={panel.panelId}
          role="group"
          aria-label={t.musician.keyPanel}
          className="stage-sheet"
        >
          <div className="flex items-center justify-between">
            <h2>{t.musician.keyPanel}</h2>
            <Button
              variant="ghost"
              size="icon"
              className="-my-2 -me-2"
              aria-label={t.common.close}
              onClick={() => setOpen(false)}
            >
              <X aria-hidden strokeWidth={1.75} />
            </Button>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-muted-foreground">{t.musician.keyHint}</p>
            <KeyStepper
              label={t.musician.key}
              value={displayKey}
              originalKey={referenceKey}
              onChange={onKeyChange}
            />
          </div>
          {notice}
          <div className="flex flex-wrap items-end gap-3">{children}</div>
        </div>
      )}
    </div>
  );
}
