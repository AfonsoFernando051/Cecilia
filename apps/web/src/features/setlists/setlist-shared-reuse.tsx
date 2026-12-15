'use client';

import {
  sharedSetlistCodeFromText,
  useMessages,
  type SetlistEditorController,
} from '@missa/app-core';
import type { EventType } from '@missa/domain';
import { useState, type FormEvent } from 'react';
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
import { TextField } from '../../components/ui/field';

/** Copia para um repertório vazio o que um link recebido abre, do mesmo tipo de evento (BR39). */
export function SetlistSharedReuse({
  editor,
  eventType,
}: {
  editor: SetlistEditorController;
  eventType: EventType;
}) {
  const t = useMessages().sharedSetlist.useInEvent;
  const common = useMessages().common;
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [invalid, setInvalid] = useState(false);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const code = sharedSetlistCodeFromText(text);
    setInvalid(!code);
    if (code) void editor.reuseFromShared(code, eventType);
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!editor.pending) setOpen(next);
      }}
    >
      <DialogTrigger asChild>
        <Button variant="outline" className="justify-self-start" disabled={editor.pending}>
          {t.action}
        </Button>
      </DialogTrigger>
      <DialogContent className="dialog-content dialog-scroll">
        <DialogTitle className="text-xl">{t.action}</DialogTitle>
        <DialogDescription>{t.hint}</DialogDescription>
        <form className="grid gap-3" onSubmit={submit}>
          <TextField
            label={t.linkLabel}
            value={text}
            onChange={(event) => setText(event.currentTarget.value)}
            autoComplete="off"
            {...(invalid ? { error: t.invalidLink } : {})}
          />
          {editor.failure !== null && <ErrorState error={editor.failure} />}
          {editor.pending && <LoadingState label={t.copying} />}
          <div className="flex flex-wrap gap-2">
            <Button type="submit" disabled={editor.pending}>
              {t.copy}
            </Button>
            <DialogClose asChild>
              <Button variant="outline" disabled={editor.pending}>
                {common.cancel}
              </Button>
            </DialogClose>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
