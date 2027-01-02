'use client';

import { useMessages, useSetlistReuseOptions, type SetlistEditorController } from '@missa/app-core';
import type { EventType } from '@missa/domain';
import { useState } from 'react';
import { ErrorState, LoadingState } from '../../components/states';
import { Button } from '../../components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '../../components/ui/dialog';

interface Props {
  readonly ministryId: string;
  readonly setlistId: string;
  readonly eventType: EventType;
  readonly editor: SetlistEditorController;
}

export function SetlistReuse({ ministryId, setlistId, eventType, editor }: Props) {
  const t = useMessages();
  const [open, setOpen] = useState(false);
  const { online, options, query } = useSetlistReuseOptions(
    open ? ministryId : undefined,
    setlistId,
    eventType,
  );
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!editor.pending) setOpen(next);
      }}
    >
      <DialogTrigger asChild>
        <Button variant="outline" className="justify-self-start" disabled={editor.pending}>
          {t.setlist.reuse}
        </Button>
      </DialogTrigger>
      <DialogContent className="dialog-content dialog-scroll">
        <DialogTitle className="text-xl">{t.setlist.reuse}</DialogTitle>
        <DialogDescription>{t.setlist.reuseHint}</DialogDescription>
        {!online && <p role="status">{t.errors.offline.message}</p>}
        {online && query.isPending && <LoadingState label={t.setlist.reuseLoading} />}
        {online && query.isError && (
          <ErrorState error={query.error} onRetry={() => void query.refetch()} />
        )}
        {online && query.isSuccess && options.length === 0 && <p>{t.setlist.reuseNoEvents}</p>}
        {editor.failure !== null && <ErrorState error={editor.failure} />}
        {editor.pending && <LoadingState label={t.setlist.reuseCopying} />}
        {online &&
          query.isSuccess &&
          options.map(({ id, label }) => (
            <Button
              key={id}
              variant="outline"
              className="h-auto min-h-11 justify-start whitespace-normal text-left"
              disabled={editor.pending}
              onClick={() => void editor.reuseFrom(id, eventType)}
            >
              {label}
            </Button>
          ))}
        <DialogClose asChild>
          <Button variant="outline" disabled={editor.pending}>
            {t.common.cancel}
          </Button>
        </DialogClose>
      </DialogContent>
    </Dialog>
  );
}
