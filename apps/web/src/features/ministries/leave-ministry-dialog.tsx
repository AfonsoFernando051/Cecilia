'use client';

import { useLeaveMinistry, useMessages } from '@missa/app-core';
import { LogOut } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { Button } from '../../components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '../../components/ui/dialog';

/** Qualquer membro sai por conta própria, sem depender da coordenação (BR87). */
export function LeaveMinistryButton({ ministryId }: { readonly ministryId: string }) {
  const t = useMessages();
  const router = useRouter();
  const { leave, pending, error } = useLeaveMinistry(ministryId, () => router.push('/ministries'));
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="outline" className="justify-self-start">
          <LogOut aria-hidden />
          {t.ministries.leave}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogTitle className="text-xl">{t.ministries.leave}</DialogTitle>
        <DialogDescription>{t.ministries.leaveQuestion}</DialogDescription>
        {error && (
          <p role="alert" className="notice notice-danger">
            {error}
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          <Button variant="destructive" disabled={pending} onClick={leave}>
            {t.ministries.confirmLeave}
          </Button>
          <DialogClose asChild>
            <Button variant="outline">{t.common.back}</Button>
          </DialogClose>
        </div>
      </DialogContent>
    </Dialog>
  );
}
