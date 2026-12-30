'use client';

import { useMessages, type MomentsEditor } from '@missa/app-core';
import { hasMoment, MOMENT_NAME_MAX_LENGTH, momentKey, normalizeMomentName } from '@missa/domain';
import { ArrowDown, ArrowUp, Pencil, Trash2 } from 'lucide-react';
import { useState, type KeyboardEvent, type ReactNode } from 'react';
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

interface MomentHeadingProps {
  /** `null` para as músicas sem momento, que não se renomeiam nem mudam de lugar juntas. */
  readonly momentName: string | null;
  readonly titleId: string;
  readonly songs: number;
  readonly isFirst: boolean;
  readonly isLast: boolean;
  readonly editor: MomentsEditor;
  /** Antes dos botões de editar, como tocar o momento. */
  readonly action?: ReactNode;
}

/** O nome do momento e o que se faz com ele, no repertório e no template. */
export function MomentHeading(props: MomentHeadingProps) {
  const { momentName, titleId, songs, isFirst, isLast, editor, action } = props;
  const t = useMessages();
  const [renaming, setRenaming] = useState(false);
  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <h3 id={titleId} className="rubric me-auto">
          {momentName ?? t.setlist.noMoment}
        </h3>
        {/* No celular, numa linha própria: junto dos botões de editar, não caberia. */}
        <div className="empty:hidden max-sm:order-last max-sm:basis-full">{action}</div>
        {momentName !== null && (
          <div className="flex gap-1">
            <Button
              variant="ghost"
              size="icon"
              aria-label={t.setlist.renameMoment(momentName)}
              onClick={() => setRenaming(true)}
            >
              <Pencil aria-hidden size={18} />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              aria-label={t.setlist.moveMomentUp(momentName)}
              disabled={isFirst}
              onClick={() => editor.dispatch({ type: 'move-moment', momentName, offset: -1 })}
            >
              <ArrowUp aria-hidden size={18} />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              aria-label={t.setlist.moveMomentDown(momentName)}
              disabled={isLast}
              onClick={() => editor.dispatch({ type: 'move-moment', momentName, offset: 1 })}
            >
              <ArrowDown aria-hidden size={18} />
            </Button>
            <RemoveMoment
              name={momentName}
              songs={songs}
              onRemove={(keepSongs) =>
                editor.dispatch({ type: 'remove-moment', momentName, keepSongs })
              }
            />
          </div>
        )}
      </div>
      {renaming && momentName !== null && (
        <RenameMoment momentName={momentName} editor={editor} onClose={() => setRenaming(false)} />
      )}
    </>
  );
}

/** Com músicas, pergunta antes se elas ficam sem momento ou saem junto (BR74). */
export function RemoveMoment({
  name,
  songs,
  onRemove,
}: {
  /** Como aparece na tela. */
  name: string;
  songs: number;
  onRemove: (keepSongs: boolean) => void;
}) {
  const t = useMessages();
  const label = t.setlist.removeMoment(name);
  const icon = <Trash2 aria-hidden size={18} />;
  if (songs === 0) {
    return (
      <Button variant="ghost" size="icon" aria-label={label} onClick={() => onRemove(false)}>
        {icon}
      </Button>
    );
  }
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="ghost" size="icon" aria-label={label}>
          {icon}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogTitle className="text-xl">{label}</DialogTitle>
        <DialogDescription>{t.setlist.removeMomentSongs(songs)}</DialogDescription>
        <div className="flex flex-wrap gap-2">
          <DialogClose asChild>
            <Button onClick={() => onRemove(true)}>{t.setlist.keepSongs}</Button>
          </DialogClose>
          <DialogClose asChild>
            <Button variant="destructive" onClick={() => onRemove(false)}>
              {t.setlist.removeSongsToo(songs)}
            </Button>
          </DialogClose>
          <DialogClose asChild>
            <Button variant="outline">{t.common.cancel}</Button>
          </DialogClose>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function RenameMoment({
  momentName,
  editor,
  onClose,
}: {
  momentName: string;
  editor: MomentsEditor;
  onClose: () => void;
}) {
  const t = useMessages();
  const [name, setName] = useState(momentName);
  const [error, setError] = useState<string | null>(null);

  const save = () => {
    const key = momentKey(normalizeMomentName(name));
    if (!key) return setError(t.setlist.missingMomentName);
    const taken = key !== momentKey(momentName) && hasMoment(editor.draft, name);
    if (taken) return setError(t.setlist.momentNameTaken);
    editor.dispatch({ type: 'rename-moment', from: momentName, to: name });
    onClose();
  };
  const saveOnEnter = (event: KeyboardEvent) => {
    if (event.key !== 'Enter') return;
    event.preventDefault();
    save();
  };

  // Sem <form>: no template, este trecho já fica dentro do formulário da tela.
  return (
    <div className="flex flex-wrap items-end gap-2">
      <TextField
        label={t.setlist.newNameOf(momentName)}
        maxLength={MOMENT_NAME_MAX_LENGTH}
        value={name}
        error={error}
        onChange={(e) => setName(e.currentTarget.value)}
        onKeyDown={saveOnEnter}
      />
      <Button size="sm" onClick={save}>
        {t.setlist.saveName}
      </Button>
      <Button type="button" variant="ghost" size="sm" onClick={onClose}>
        {t.common.cancel}
      </Button>
    </div>
  );
}
