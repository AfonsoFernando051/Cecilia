'use client';

import {
  eventInvitationLink,
  useCanInviteTo,
  useEventShareMessages,
  useEventSharing,
  useMessages,
} from '@missa/app-core';
import type { MinistryEvent } from '@missa/domain';
import { Share2 } from 'lucide-react';
import { useState } from 'react';
import { Button } from '../../components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '../../components/ui/dialog';
import { TextField } from '../../components/ui/field';
import { ShareDestinations } from '../shared-setlists/share-destinations';

/**
 * O ícone de compartilhar no cartão do evento (BR62). Quem o mostra já conferiu que a pessoa
 * gerencia eventos; ele some do evento cancelado ou finalizado.
 */
export function ShareEventButton({ event }: { event: MinistryEvent }) {
  const t = useMessages();
  const sharing = useEventSharing(event);
  const canInvite = useCanInviteTo(event);
  const [open, setOpen] = useState(false);
  if (!canInvite) return null;
  return (
    <>
      <Button
        variant="ghost"
        size="icon"
        aria-label={t.eventInvite.shareNamed(event.title)}
        title={t.eventInvite.share}
        onClick={() => {
          setOpen(true);
          sharing.open();
        }}
      >
        <Share2 aria-hidden />
      </Button>
      <ShareEventDialog event={event} sharing={sharing} open={open} onOpenChange={setOpen} />
    </>
  );
}

/** O link do convite, os destinos dele e quem já aceitou. */
export function ShareEventDialog({
  event,
  sharing,
  open,
  onOpenChange,
}: {
  event: MinistryEvent;
  sharing: ReturnType<typeof useEventSharing>;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const t = useMessages();
  const words = t.eventInvite;
  const shareMessages = useEventShareMessages();
  const link = sharing.code && eventInvitationLink(window.location.origin, sharing.code);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="dialog-content dialog-scroll">
        <DialogTitle className="text-xl">{words.share}</DialogTitle>
        <DialogDescription>{words.intro}</DialogDescription>
        {link ? (
          <div className="grid gap-2">
            <TextField
              label={words.linkLabel}
              value={link}
              readOnly
              onFocus={(field) => field.currentTarget.select()}
            />
            <p className="text-sm text-muted-foreground">{words.note}</p>
            <ShareDestinations
              link={link}
              message={shareMessages.invitation(event)}
              copyLabel={words.copyLink}
            />
          </div>
        ) : sharing.pending ? (
          <p role="status">{words.creating}</p>
        ) : (
          <Button className="justify-self-start" onClick={() => void sharing.createLink()}>
            {words.newLink}
          </Button>
        )}
        {sharing.failure && (
          <p role="alert" className="notice notice-danger">
            {sharing.failure}
          </p>
        )}
        <section className="grid gap-2" aria-labelledby={`guests-of-${event.id}`}>
          <h3 id={`guests-of-${event.id}`} className="text-base font-semibold">
            {words.guests}
          </h3>
          {sharing.guests.length === 0 ? (
            <p className="text-sm text-muted-foreground">{words.noGuests}</p>
          ) : (
            <ul className="divided panel">
              {sharing.guests.map(({ userId, displayName }) => (
                <li key={userId} className="flex items-center justify-between gap-3 px-4 py-2">
                  <span className="min-w-0 wrap-anywhere">{displayName}</span>
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={sharing.pending}
                    aria-label={words.removeNamed(displayName)}
                    onClick={() => void sharing.remove(userId)}
                  >
                    {words.remove}
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </section>
        {sharing.activeLinks > 0 && (
          <div className="grid justify-items-start gap-1">
            <Button
              variant="outline"
              disabled={sharing.pending}
              onClick={() => void sharing.stopLinks()}
            >
              {words.stop}
            </Button>
            <p className="text-sm text-muted-foreground">{words.stopNote}</p>
          </div>
        )}
        <div className="flex justify-end">
          <DialogClose asChild>
            <Button variant="outline">{t.common.close}</Button>
          </DialogClose>
        </div>
      </DialogContent>
    </Dialog>
  );
}
