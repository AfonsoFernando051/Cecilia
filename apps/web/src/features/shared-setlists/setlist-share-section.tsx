'use client';

import {
  formatInstant,
  messageShareLinks,
  sharedSetlistLink,
  useMessages,
  useSetlistShare,
} from '@missa/app-core';
import { Link2 } from 'lucide-react';
import { useState } from 'react';
import { ErrorState } from '../../components/states';
import { Button, buttonVariants } from '../../components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '../../components/ui/dialog';
import { TextField } from '../../components/ui/field';

const LOCAL_TIMEZONE = Intl.DateTimeFormat().resolvedOptions().timeZone;

/**
 * Links do repertório publicado para outro ministério ver, tocar ou usar (BR39). Só aparece
 * para quem publica; o código de um link novo é mostrado uma vez.
 */
export function SetlistShareSection({ eventId, title }: { eventId: string; title?: string }) {
  const t = useMessages();
  const share = useSetlistShare(eventId);
  const [stopping, setStopping] = useState(false);
  const [stopped, setStopped] = useState(false);
  const status = share.status;
  if (!status?.canShare) return null;

  const stop = async () => {
    setStopping(false);
    await share.stop();
    setStopped(true);
  };

  return (
    <section className="grid gap-3" aria-labelledby="setlist-share-title">
      <h2 id="setlist-share-title" className="text-lg">
        {t.setlistShare.title}
      </h2>
      <p className="text-sm text-muted-foreground">{t.setlistShare.intro}</p>
      {status.activeLinks > 0 && (
        <p className="text-sm">
          {t.setlistShare.activeLinks(status.activeLinks)}{' '}
          {status.sharedSince &&
            t.setlistShare.sharedSince(formatInstant(status.sharedSince, LOCAL_TIMEZONE, t))}
        </p>
      )}
      {share.code && <NewLink code={share.code} title={title ?? t.setlistShare.title} />}
      {share.failure !== null && <ErrorState error={share.failure} />}
      {stopped && !share.pending && status.activeLinks === 0 && (
        <p role="status">{t.setlistShare.stopped}</p>
      )}
      <div className="flex flex-wrap gap-3">
        <Button
          variant="outline"
          disabled={share.pending}
          onClick={() => {
            setStopped(false);
            void share.create();
          }}
        >
          <Link2 aria-hidden />
          {share.pending
            ? t.setlistShare.creating
            : status.activeLinks > 0 || share.code
              ? t.setlistShare.createAnother
              : t.setlistShare.create}
        </Button>
        {status.activeLinks > 0 && (
          <Button variant="outline" disabled={share.pending} onClick={() => setStopping(true)}>
            {t.setlistShare.stop}
          </Button>
        )}
      </div>
      <Dialog open={stopping} onOpenChange={setStopping}>
        <DialogContent>
          <DialogTitle className="text-xl">{t.setlistShare.stop}</DialogTitle>
          <DialogDescription>{t.setlistShare.stopQuestion}</DialogDescription>
          <div className="flex flex-wrap gap-2">
            <Button variant="destructive" onClick={() => void stop()}>
              {t.setlistShare.confirmStop}
            </Button>
            <DialogClose asChild>
              <Button variant="outline">{t.common.back}</Button>
            </DialogClose>
          </div>
        </DialogContent>
      </Dialog>
    </section>
  );
}

/** O link recém-gerado, com os mesmos destinos do convite e da música. */
function NewLink({ code, title }: { code: string; title: string }) {
  const t = useMessages().setlistShare;
  const [feedback, setFeedback] = useState('');
  const link = sharedSetlistLink(window.location.origin, code);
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
    <div className="grid gap-2">
      <TextField
        label={t.linkLabel}
        value={link}
        readOnly
        onFocus={(event) => event.currentTarget.select()}
      />
      <p className="text-sm text-muted-foreground">
        {t.linkOnce} {t.note}
      </p>
      <div className="flex flex-wrap gap-3">
        <Button variant="outline" onClick={() => void copy(t.copiedLink)}>
          {t.copyLink}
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
    </div>
  );
}
