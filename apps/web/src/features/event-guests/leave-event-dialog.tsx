'use client';

import { useLeaveEvent, useMessages } from '@missa/app-core';
import { LogOut } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { ErrorState } from '../../components/states';
import { Button } from '../../components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '../../components/ui/dialog';

/** O convidado sai do evento por conta própria (BR62). */
export function LeaveEventButton({ eventId }: { eventId: string }) {
  const t = useMessages();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const leaving = useLeaveEvent(eventId, () => router.push('/'));
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline">
          <LogOut aria-hidden />
          {t.eventInvite.leave}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogTitle className="text-xl">{t.eventInvite.leave}</DialogTitle>
        <DialogDescription>{t.eventInvite.leaveQuestion}</DialogDescription>
        {leaving.isError && <ErrorState error={leaving.error} />}
        <div className="flex flex-wrap gap-2">
          <Button
            variant="destructive"
            disabled={leaving.isPending}
            onClick={() => leaving.mutate()}
          >
            {t.eventInvite.confirmLeave}
          </Button>
          <DialogClose asChild>
            <Button variant="outline">{t.common.back}</Button>
          </DialogClose>
        </div>
      </DialogContent>
    </Dialog>
  );
}
