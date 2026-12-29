'use client';

import { messageShareLinks, songLink, useMessages } from '@missa/app-core';
import { Copy } from 'lucide-react';
import { useState } from 'react';
import { BrandIcon } from '../../components/brand/brand-icon';
import { Button, buttonVariants } from '../../components/ui/button';
import { TextField } from '../../components/ui/field';

export function SongShare({ songId, title }: { songId: string; title: string }) {
  const t = useMessages().song.share;
  const [feedback, setFeedback] = useState('');
  const link = songLink(window.location.origin, songId);
  if (!link) return null;
  const destinations = messageShareLinks(link, t.message(title));

  const copy = async (message: string) => {
    try {
      await navigator.clipboard.writeText(link);
      setFeedback(message);
    } catch {
      setFeedback(t.copyFailed);
    }
  };

  return (
    <section className="grid gap-2" aria-labelledby="song-share-title">
      <h2 id="song-share-title" className="text-lg">
        {t.title}
      </h2>
      <TextField
        label={t.linkLabel}
        value={link}
        readOnly
        onFocus={(event) => event.currentTarget.select()}
      />
      <p className="text-sm text-muted-foreground">{t.note}</p>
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
    </section>
  );
}
