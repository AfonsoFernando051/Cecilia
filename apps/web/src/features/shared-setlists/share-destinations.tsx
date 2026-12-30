'use client';

import { messageShareLinks, messageWithLink, useMessages } from '@missa/app-core';
import { Copy, MessageSquareText } from 'lucide-react';
import { useState } from 'react';
import { BrandIcon } from '../../components/brand/brand-icon';
import { Button, buttonVariants } from '../../components/ui/button';

/**
 * Levar o link a uma conversa com o texto que o explica, ou copiar os dois ou só o link. O
 * Instagram não aceita texto pronto, só colar.
 */
export function ShareDestinations({
  link,
  message,
  copyLabel,
}: {
  readonly link: string;
  readonly message: string;
  readonly copyLabel: string;
}) {
  const t = useMessages().shareDestinations;
  const [feedback, setFeedback] = useState('');
  const destinations = messageShareLinks(link, message);

  const text = messageWithLink(link, message);

  const copy = async (content: string, done: string) => {
    try {
      await navigator.clipboard.writeText(content);
      setFeedback(done);
    } catch {
      setFeedback(t.copyFailed);
    }
  };

  return (
    <>
      <div className="flex flex-wrap gap-3">
        <Button variant="outline" onClick={() => void copy(text, t.copiedMessage)}>
          <MessageSquareText aria-hidden size={18} />
          {t.copyMessage}
        </Button>
        <Button variant="outline" onClick={() => void copy(link, t.copiedLink)}>
          <Copy aria-hidden size={18} />
          {copyLabel}
        </Button>
        <a
          className={buttonVariants({ variant: 'outline' })}
          href={destinations.whatsApp}
          target="_blank"
          rel="noreferrer"
        >
          <BrandIcon brand="whatsApp" />
          {t.whatsApp}
        </a>
        <a
          className={buttonVariants({ variant: 'outline' })}
          href={destinations.telegram}
          target="_blank"
          rel="noreferrer"
        >
          <BrandIcon brand="telegram" />
          {t.telegram}
        </a>
        <a
          className={buttonVariants({ variant: 'outline' })}
          href="https://www.instagram.com/direct/inbox/"
          target="_blank"
          rel="noreferrer"
          onClick={() => void copy(text, t.instagramPaste)}
        >
          <BrandIcon brand="instagram" />
          {t.instagram}
        </a>
      </div>
      {feedback && <p role="status">{feedback}</p>}
    </>
  );
}
