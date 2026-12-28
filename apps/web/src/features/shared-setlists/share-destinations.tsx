'use client';

import { messageShareLinks, useMessages } from '@missa/app-core';
import { useState } from 'react';
import { Button, buttonVariants } from '../../components/ui/button';

/** Copiar o link ou levá-lo a uma conversa; o Instagram não aceita texto pronto, só colar. */
export function ShareDestinations({
  link,
  message,
  copyLabel,
}: {
  readonly link: string;
  readonly message: string;
  readonly copyLabel: string;
}) {
  const t = useMessages().setlistShare;
  const [feedback, setFeedback] = useState('');
  const destinations = messageShareLinks(link, message);

  const copy = async (done: string) => {
    try {
      await navigator.clipboard.writeText(link);
      setFeedback(done);
    } catch {
      setFeedback(t.copyFailed);
    }
  };

  return (
    <>
      <div className="flex flex-wrap gap-3">
        <Button variant="outline" onClick={() => void copy(t.copiedLink)}>
          {copyLabel}
        </Button>
        <a
          className={buttonVariants({ variant: 'outline' })}
          href={destinations.whatsApp}
          target="_blank"
          rel="noreferrer"
        >
          {t.whatsApp}
        </a>
        <a
          className={buttonVariants({ variant: 'outline' })}
          href={destinations.telegram}
          target="_blank"
          rel="noreferrer"
        >
          {t.telegram}
        </a>
        <a
          className={buttonVariants({ variant: 'outline' })}
          href="https://www.instagram.com/direct/inbox/"
          target="_blank"
          rel="noreferrer"
          onClick={() => void copy(t.instagramPaste)}
        >
          {t.instagram}
        </a>
      </div>
      {feedback && <p role="status">{feedback}</p>}
    </>
  );
}
