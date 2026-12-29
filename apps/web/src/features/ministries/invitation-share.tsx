'use client';

import { invitationLink, invitationShareLinks, useMessages } from '@missa/app-core';
import { Copy } from 'lucide-react';
import { useState } from 'react';
import { BrandIcon } from '../../components/brand/brand-icon';
import { Button, buttonVariants } from '../../components/ui/button';
import { TextField } from '../../components/ui/field';

export function InvitationShare({ code }: { code: string }) {
  const t = useMessages().ministries.invitations;
  const [feedback, setFeedback] = useState('');
  const link = invitationLink(window.location.origin, code);
  if (!link) return null;
  const destinations = invitationShareLinks(link, t.linkMessage);

  const copy = async (message: string) => {
    try {
      await navigator.clipboard.writeText(link);
      setFeedback(message);
    } catch {
      setFeedback(t.copyFailed);
    }
  };

  return (
    <div className="grid gap-2">
      <TextField
        label={t.linkLabel}
        value={link}
        readOnly
        onFocus={(event) => event.currentTarget.select()}
      />
      <div className="flex flex-wrap gap-3">
        <Button variant="outline" onClick={() => void copy(t.copiedLink)}>
          <Copy aria-hidden size={18} />
          {t.copyLink}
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
          onClick={() => void copy(t.instagramPaste)}
        >
          <BrandIcon brand="instagram" />
          {t.instagram}
        </a>
      </div>
      {feedback && <p role="status">{feedback}</p>}
    </div>
  );
}
