'use client';

import { MEDIA_NEEDS_NETWORK, useRehearsalReference } from '@missa/app-core';
import { ExternalLink } from 'lucide-react';
import { Button } from '../../components/ui/button';

/** Só no Modo ensaio e quando o item tem um link aceito (BR19). */
export function RehearsalAction({ referenceUrl }: { referenceUrl: string | null | undefined }) {
  const reference = useRehearsalReference(referenceUrl);
  if (!reference) return null;
  return (
    <div className="grid justify-items-start gap-1">
      <Button variant="outline" disabled={reference.offline} onClick={() => void reference.open()}>
        <ExternalLink aria-hidden strokeWidth={1.75} />
        {reference.label}
      </Button>
      {reference.offline && <p className="text-sm text-muted-foreground">{MEDIA_NEEDS_NETWORK}</p>}
      {reference.failure && (
        <p role="alert" className="field-error">
          {reference.failure}
        </p>
      )}
    </div>
  );
}
